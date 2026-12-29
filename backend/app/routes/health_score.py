from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import date, timedelta

from ..database import get_db
from .auth import get_current_user
from ..models import Product, User

router = APIRouter(prefix="/api/products", tags=["health-score"])


def compute_health_score(product):
    scores = {}
    today = date.today()

    # 1. Warranty coverage (0-30 points)
    active_warranties = [w for w in product.warranties if w.end_date and w.end_date >= today]
    if active_warranties:
        best = max(active_warranties, key=lambda w: w.end_date)
        days_left = (best.end_date - today).days
        if days_left > 180:
            scores["warranty"] = {"score": 30, "label": "Fully covered", "detail": f"{days_left} days remaining"}
        elif days_left > 60:
            scores["warranty"] = {"score": 22, "label": "Covered", "detail": f"{days_left} days remaining"}
        elif days_left > 0:
            scores["warranty"] = {"score": 12, "label": "Expiring soon", "detail": f"Only {days_left} days left"}
        else:
            scores["warranty"] = {"score": 5, "label": "Expired", "detail": "No active warranty"}
    else:
        scores["warranty"] = {"score": 0, "label": "No warranty", "detail": "Add a warranty to improve"}

    # 2. Documentation completeness (0-25 points)
    doc_count = len(product.documents)
    has_invoice = any(d.doc_type == "invoice" for d in product.documents)
    has_warranty_doc = any(d.doc_type == "warranty" for d in product.documents)
    doc_score = min(15, doc_count * 5)
    if has_invoice:
        doc_score += 5
    if has_warranty_doc:
        doc_score += 5
    scores["documents"] = {
        "score": min(25, doc_score),
        "label": f"{doc_count} document{'s' if doc_count != 1 else ''}",
        "detail": "Invoice: " + ("Yes" if has_invoice else "Missing") + " | Warranty doc: " + ("Yes" if has_warranty_doc else "Missing"),
    }

    # 3. Maintenance adherence (0-20 points)
    schedules = product.maintenance_schedules
    if schedules:
        overdue = sum(1 for s in schedules if s.next_due and s.next_due < today)
        total = len(schedules)
        done = total - overdue
        pct = (done / total) * 100 if total else 0
        maint_score = int((pct / 100) * 20)
        scores["maintenance"] = {
            "score": maint_score,
            "label": f"{done}/{total} on track",
            "detail": f"{overdue} overdue task{'s' if overdue != 1 else ''}" if overdue else "All maintenance on schedule",
        }
    else:
        scores["maintenance"] = {"score": 10, "label": "No schedule", "detail": "Add maintenance tasks for a better score"}

    # 4. Product age & condition (0-15 points)
    if product.purchase_date:
        age_days = (today - product.purchase_date).days
        age_years = age_days / 365
        if age_years < 1:
            scores["age"] = {"score": 15, "label": "Like new", "detail": f"{age_days} days old"}
        elif age_years < 2:
            scores["age"] = {"score": 12, "label": "Good condition", "detail": f"{age_years:.1f} years old"}
        elif age_years < 4:
            scores["age"] = {"score": 8, "label": "Aging", "detail": f"{age_years:.1f} years old"}
        else:
            scores["age"] = {"score": 4, "label": "Old", "detail": f"{age_years:.1f} years old"}
    else:
        scores["age"] = {"score": 7, "label": "Unknown age", "detail": "Add purchase date"}

    # 5. Data completeness (0-10 points)
    filled = sum(1 for v in [
        product.brand, product.model, product.serial_number,
        product.purchase_date, product.purchase_price, product.seller,
    ] if v)
    data_score = min(10, int((filled / 6) * 10))
    scores["completeness"] = {
        "score": data_score,
        "label": f"{filled}/6 fields filled",
        "detail": "Complete all product details for full score",
    }

    total = sum(s["score"] for s in scores.values())
    grade = "A+" if total >= 90 else "A" if total >= 80 else "B" if total >= 65 else "C" if total >= 50 else "D" if total >= 30 else "F"

    tips = []
    if scores["warranty"]["score"] < 20:
        tips.append("Add or renew your warranty for better protection")
    if scores["documents"]["score"] < 15:
        tips.append("Upload your invoice and warranty documents")
    if scores["maintenance"]["score"] < 15:
        tips.append("Set up and follow a maintenance schedule")
    if scores["completeness"]["score"] < 8:
        tips.append("Fill in missing product details (serial number, seller)")
    if not tips:
        tips.append("Your product is in excellent health!")

    return {
        "total_score": total,
        "grade": grade,
        "breakdown": scores,
        "tips": tips,
    }


@router.get("/{product_id}/health")
def get_health_score(product_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    product = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not product:
        from fastapi import HTTPException
        raise HTTPException(404, "Product not found")
    return compute_health_score(product)
