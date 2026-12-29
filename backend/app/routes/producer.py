from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Product, Warranty, Document, Claim
from .auth import get_current_user

router = APIRouter(prefix="/api/producer", tags=["producer"])


class ProducerProductCreate(BaseModel):
    name: str
    brand: str
    model: str
    category: Optional[str] = "Electronics"
    serial_number: Optional[str] = ""
    warranty_years: Optional[int] = 1
    coverage_summary: Optional[str] = ""
    exclusions: Optional[str] = ""


class ProducerWarrantyUpdate(BaseModel):
    product_id: str
    end_date: Optional[date] = None
    coverage_summary: Optional[str] = None
    exclusions: Optional[str] = None


@router.get("/dashboard")
def producer_dashboard(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    products = db.query(Product).filter(Product.user_id == user.id).all()
    product_ids = [p.id for p in products]

    total_warranties = db.query(Warranty).filter(Warranty.product_id.in_(product_ids)).count() if product_ids else 0
    total_claims = db.query(Claim).filter(Claim.product_id.in_(product_ids)).count() if product_ids else 0
    total_documents = db.query(Document).filter(Document.product_id.in_(product_ids)).count() if product_ids else 0

    active = expiring = expired = 0
    total_value = 0.0
    categories = {}

    for p in products:
        today = date.today()
        best_end = None
        for w in p.warranties:
            if w.end_date and (best_end is None or w.end_date > best_end):
                best_end = w.end_date
        if best_end:
            days = (best_end - today).days
            if days < 0:
                expired += 1
            elif days <= 30:
                expiring += 1
            else:
                active += 1
        total_value += p.purchase_price
        cat = p.category or "Other"
        categories[cat] = categories.get(cat, 0) + 1

    pending_claims = db.query(Claim).filter(
        Claim.product_id.in_(product_ids),
        Claim.status.in_(["draft", "submitted"])
    ).count() if product_ids else 0

    return {
        "total_products": len(products),
        "total_warranties": total_warranties,
        "total_claims": total_claims,
        "total_documents": total_documents,
        "active_warranties": active,
        "expiring_warranties": expiring,
        "expired_warranties": expired,
        "total_value": total_value,
        "pending_claims": pending_claims,
        "categories": [{"name": k, "count": v} for k, v in categories.items()],
    }


@router.get("/products")
def producer_products(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    products = db.query(Product).filter(Product.user_id == user.id).order_by(Product.created_at.desc()).all()
    result = []
    for p in products:
        today = date.today()
        best_end = None
        for w in p.warranties:
            if w.end_date and (best_end is None or w.end_date > best_end):
                best_end = w.end_date

        status = "unknown"
        days_left = None
        if best_end:
            days_left = (best_end - today).days
            status = "expired" if days_left < 0 else ("expiring" if days_left <= 30 else "active")

        claim_count = db.query(Claim).filter(Claim.product_id == p.id).count()
        doc_count = len(p.documents)

        result.append({
            "id": p.id,
            "name": p.name,
            "brand": p.brand,
            "model": p.model,
            "category": p.category,
            "serial_number": p.serial_number,
            "purchase_date": str(p.purchase_date) if p.purchase_date else None,
            "purchase_price": p.purchase_price,
            "warranty_status": status,
            "days_left": days_left,
            "claim_count": claim_count,
            "document_count": doc_count,
            "created_at": str(p.created_at),
        })

    return result


@router.get("/claims")
def producer_claims(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    products = db.query(Product).filter(Product.user_id == user.id).all()
    product_ids = [p.id for p in products]
    product_map = {p.id: p for p in products}

    if not product_ids:
        return []

    claims = db.query(Claim).filter(Claim.product_id.in_(product_ids)).order_by(Claim.created_at.desc()).all()

    return [
        {
            "id": c.id,
            "product_id": c.product_id,
            "product_name": product_map[c.product_id].name if c.product_id in product_map else "Unknown",
            "product_brand": product_map[c.product_id].brand if c.product_id in product_map else "",
            "issue_description": c.issue_description,
            "issue_category": c.issue_category,
            "status": c.status,
            "readiness_score": c.readiness_score,
            "coverage_result": c.coverage_result,
            "created_at": str(c.created_at),
        }
        for c in claims
    ]


@router.post("/register-product")
def register_product(
    data: ProducerProductCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from ..models import gen_id
    product = Product(
        user_id=user.id,
        name=data.name,
        brand=data.brand,
        model=data.model,
        category=data.category,
        serial_number=data.serial_number,
        purchase_date=date.today(),
        purchase_price=0.0,
    )
    db.add(product)
    db.flush()

    if data.warranty_years:
        from dateutil.relativedelta import relativedelta
        end = date.today() + relativedelta(years=data.warranty_years)
        warranty = Warranty(
            product_id=product.id,
            warranty_type="manufacturer",
            provider=data.brand,
            start_date=date.today(),
            end_date=end,
            coverage_summary=data.coverage_summary or f"Standard {data.warranty_years}-year manufacturer warranty",
            exclusions=data.exclusions or "Physical damage, water damage, unauthorized repairs",
        )
        db.add(warranty)

    db.commit()
    db.refresh(product)

    return {
        "id": product.id,
        "name": product.name,
        "brand": product.brand,
        "model": product.model,
        "message": "Product registered with warranty",
    }
