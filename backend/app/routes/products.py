from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Product, Warranty, Document
from ..schemas import ProductCreate, ProductUpdate, ProductOut, WarrantyOut, DashboardStats
from .auth import get_current_user

router = APIRouter(prefix="/api/products", tags=["products"])


def compute_warranty_status(product: Product) -> tuple[str, int | None]:
    today = date.today()
    best_end = None

    for w in product.warranties:
        if w.end_date and (best_end is None or w.end_date > best_end):
            best_end = w.end_date

    if not best_end:
        return "unknown", None

    days_left = (best_end - today).days
    if days_left < 0:
        return "expired", days_left
    elif days_left <= 30:
        return "expiring", days_left
    else:
        return "active", days_left


def product_to_out(p: Product) -> ProductOut:
    status, days = compute_warranty_status(p)
    warranties = []
    for w in p.warranties:
        days_w = (w.end_date - date.today()).days if w.end_date else None
        st = "unknown"
        if days_w is not None:
            st = "expired" if days_w < 0 else ("expiring" if days_w <= 30 else "active")
        warranties.append(WarrantyOut(
            id=w.id, product_id=w.product_id, warranty_type=w.warranty_type,
            provider=w.provider, start_date=w.start_date, end_date=w.end_date,
            coverage_summary=w.coverage_summary, exclusions=w.exclusions,
            days_left=days_w, status=st,
        ))
    return ProductOut(
        id=p.id, name=p.name, brand=p.brand, model=p.model, category=p.category,
        serial_number=p.serial_number, purchase_date=p.purchase_date,
        purchase_price=p.purchase_price, seller=p.seller, location=p.location,
        assigned_to=p.assigned_to, image_url=p.image_url, notes=p.notes,
        created_at=p.created_at, warranty_status=status, days_left=days,
        document_count=len(p.documents), warranties=warranties,
    )


@router.get("/", response_model=list[ProductOut])
def list_products(
    search: str = "",
    category: str = "",
    status: str = "",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Product).filter(Product.user_id == user.id)
    if search:
        q = q.filter(
            (Product.name.ilike(f"%{search}%"))
            | (Product.brand.ilike(f"%{search}%"))
            | (Product.model.ilike(f"%{search}%"))
        )
    if category:
        q = q.filter(Product.category == category)

    products = q.order_by(Product.created_at.desc()).all()
    result = [product_to_out(p) for p in products]

    if status:
        result = [p for p in result if p.warranty_status == status]

    return result


@router.post("/", response_model=ProductOut)
def create_product(
    data: ProductCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = Product(user_id=user.id, **data.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product_to_out(product)


@router.get("/dashboard", response_model=DashboardStats)
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    products = db.query(Product).filter(Product.user_id == user.id).all()
    active = expiring = expired = 0
    total_value = 0.0

    for p in products:
        st, _ = compute_warranty_status(p)
        if st == "active":
            active += 1
        elif st == "expiring":
            expiring += 1
        elif st == "expired":
            expired += 1
        total_value += p.purchase_price

    return DashboardStats(
        total_products=len(products),
        active_warranties=active,
        expiring_soon=expiring,
        expired=expired,
        total_saved_value=total_value,
        claim_readiness_avg=0.0,
    )


@router.get("/{product_id}", response_model=ProductOut)
def get_product(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")
    return product_to_out(p)


@router.put("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: str,
    data: ProductUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(p, key, val)
    db.commit()
    db.refresh(p)
    return product_to_out(p)


@router.delete("/{product_id}")
def delete_product(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")
    db.delete(p)
    db.commit()
    return {"ok": True}


@router.get("/insights/analytics")
def analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    products = db.query(Product).filter(Product.user_id == user.id).all()

    category_counts = {}
    category_values = {}
    status_counts = {"active": 0, "expiring": 0, "expired": 0, "unknown": 0}
    monthly_purchases = {}
    location_counts = {}

    for p in products:
        cat = p.category or "Other"
        category_counts[cat] = category_counts.get(cat, 0) + 1
        category_values[cat] = category_values.get(cat, 0) + p.purchase_price

        st, _ = compute_warranty_status(p)
        status_counts[st] = status_counts.get(st, 0) + 1

        if p.purchase_date:
            month_key = p.purchase_date.strftime("%Y-%m")
            monthly_purchases[month_key] = monthly_purchases.get(month_key, 0) + p.purchase_price

        loc = p.location or "Unknown"
        location_counts[loc] = location_counts.get(loc, 0) + 1

    by_category = [{"name": k, "count": v, "value": category_values.get(k, 0)} for k, v in category_counts.items()]
    by_status = [{"name": k, "count": v} for k, v in status_counts.items() if v > 0]
    by_month = [{"month": k, "spent": v} for k, v in sorted(monthly_purchases.items())]
    by_location = [{"name": k, "count": v} for k, v in location_counts.items()]

    total_value = sum(p.purchase_price for p in products)
    protected_value = sum(
        p.purchase_price for p in products
        if compute_warranty_status(p)[0] in ("active", "expiring")
    )

    return {
        "by_category": by_category,
        "by_status": by_status,
        "by_month": by_month,
        "by_location": by_location,
        "total_value": total_value,
        "protected_value": protected_value,
        "protection_rate": round(protected_value / total_value * 100, 1) if total_value > 0 else 0,
    }


@router.get("/insights/expiring")
def expiring_soon(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    products = db.query(Product).filter(Product.user_id == user.id).all()
    alerts = []

    for p in products:
        st, days = compute_warranty_status(p)
        if st == "expiring" and days is not None:
            alerts.append({
                "product_id": p.id,
                "name": p.name,
                "brand": p.brand,
                "model": p.model,
                "category": p.category,
                "days_left": days,
                "purchase_price": p.purchase_price,
                "urgency": "critical" if days <= 7 else ("high" if days <= 14 else "medium"),
            })
        elif st == "active" and days is not None and days <= 90:
            alerts.append({
                "product_id": p.id,
                "name": p.name,
                "brand": p.brand,
                "model": p.model,
                "category": p.category,
                "days_left": days,
                "purchase_price": p.purchase_price,
                "urgency": "low",
            })

    alerts.sort(key=lambda x: x["days_left"])
    return alerts


@router.get("/insights/timeline/{product_id}")
def product_timeline(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from ..models import ServiceEvent, Claim
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    events = []

    if p.purchase_date:
        events.append({
            "date": str(p.purchase_date),
            "type": "purchase",
            "title": "Product Purchased",
            "detail": f"Bought from {p.seller or 'unknown seller'} for ₹{p.purchase_price:,.0f}",
            "icon": "shopping-bag",
        })

    for w in p.warranties:
        if w.start_date:
            events.append({
                "date": str(w.start_date),
                "type": "warranty_start",
                "title": f"{w.warranty_type.title()} Warranty Started",
                "detail": f"Provider: {w.provider or 'Manufacturer'}",
                "icon": "shield",
            })
        if w.end_date:
            events.append({
                "date": str(w.end_date),
                "type": "warranty_end",
                "title": f"{w.warranty_type.title()} Warranty Expires",
                "detail": w.coverage_summary[:100] if w.coverage_summary else "",
                "icon": "shield-off",
            })

    for d in p.documents:
        events.append({
            "date": str(d.uploaded_at.date()) if d.uploaded_at else "",
            "type": "document",
            "title": f"{d.doc_type.replace('_', ' ').title()} Uploaded",
            "detail": d.file_name,
            "icon": "file-text",
        })

    service_events = db.query(ServiceEvent).filter(ServiceEvent.product_id == product_id).all()
    for se in service_events:
        events.append({
            "date": str(se.event_date) if se.event_date else str(se.created_at.date()),
            "type": "service",
            "title": f"{se.event_type.title()}: {se.description[:60]}",
            "detail": f"At {se.service_centre}" if se.service_centre else "",
            "icon": "wrench",
            "cost": se.cost,
        })

    claims = db.query(Claim).filter(Claim.product_id == product_id).all()
    for c in claims:
        events.append({
            "date": str(c.created_at.date()),
            "type": "claim",
            "title": f"Claim: {c.issue_description[:60]}",
            "detail": f"Status: {c.status} | Coverage: {c.coverage_result}",
            "icon": "alert-circle",
        })

    events.sort(key=lambda x: x.get("date", ""))
    return events


@router.get("/export/{product_id}")
def export_warranty_summary(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from ..models import ServiceEvent

    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    st, days = compute_warranty_status(p)

    warranties_info = []
    for w in p.warranties:
        days_w = (w.end_date - date.today()).days if w.end_date else None
        warranties_info.append({
            "type": w.warranty_type,
            "provider": w.provider,
            "start_date": str(w.start_date) if w.start_date else None,
            "end_date": str(w.end_date) if w.end_date else None,
            "days_left": days_w,
            "coverage": w.coverage_summary,
            "exclusions": w.exclusions,
        })

    docs_info = [
        {"type": d.doc_type, "name": d.file_name, "uploaded": str(d.uploaded_at.date())}
        for d in p.documents
    ]

    service_events = db.query(ServiceEvent).filter(ServiceEvent.product_id == product_id).all()
    service_info = [
        {"type": se.event_type, "description": se.description, "date": str(se.event_date) if se.event_date else None, "cost": se.cost}
        for se in service_events
    ]

    summary_text = f"""WARRANTY SUMMARY — {p.brand} {p.model} ({p.name})
{'=' * 60}

PRODUCT DETAILS
  Brand:         {p.brand}
  Model:         {p.model}
  Serial Number: {p.serial_number or 'N/A'}
  Category:      {p.category}
  Purchase Date: {p.purchase_date or 'N/A'}
  Purchase Price: ₹{p.purchase_price:,.0f}
  Seller:        {p.seller or 'N/A'}
  Location:      {p.location}
  Assigned To:   {p.assigned_to or 'N/A'}

WARRANTY STATUS: {st.upper()}
  Days Remaining: {days if days is not None else 'N/A'}
"""

    for i, w in enumerate(warranties_info, 1):
        summary_text += f"""
WARRANTY #{i} — {w['type'].upper()}
  Provider:  {w['provider'] or 'N/A'}
  Valid:     {w['start_date'] or '?'} to {w['end_date'] or '?'}
  Days Left: {w['days_left'] if w['days_left'] is not None else 'N/A'}
  Coverage:  {w['coverage'] or 'Not specified'}
  Exclusions: {w['exclusions'] or 'Not specified'}
"""

    if docs_info:
        summary_text += f"\nDOCUMENTS ON FILE ({len(docs_info)})\n"
        for d in docs_info:
            summary_text += f"  - {d['type'].replace('_', ' ').title()}: {d['name']} (uploaded {d['uploaded']})\n"

    if service_info:
        summary_text += f"\nSERVICE HISTORY ({len(service_info)})\n"
        for s in service_info:
            summary_text += f"  - {s['date'] or '?'}: {s['type']} — {s['description']} (₹{s['cost']:,.0f})\n"

    summary_text += f"""
{'=' * 60}
Generated by OwnIt | {date.today()}
This summary is for personal record keeping and warranty claims.
"""

    return {
        "product": {"name": p.name, "brand": p.brand, "model": p.model},
        "status": st,
        "days_left": days,
        "warranties": warranties_info,
        "documents": docs_info,
        "service_history": service_info,
        "summary_text": summary_text,
    }
