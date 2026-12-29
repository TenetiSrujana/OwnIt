from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import date, timedelta

from ..database import get_db
from .auth import get_current_user
from ..models import Product, User, MaintenanceSchedule

router = APIRouter(prefix="/api/reminders", tags=["reminders"])


@router.get("/")
def get_reminders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    today = date.today()
    soon = today + timedelta(days=30)

    products = db.query(Product).filter(Product.user_id == user.id).all()

    warranty_alerts = []
    maintenance_alerts = []
    action_items = []

    for p in products:
        for w in p.warranties:
            if not w.end_date:
                continue
            days_left = (w.end_date - today).days
            if days_left < 0:
                warranty_alerts.append({
                    "type": "expired",
                    "severity": "high",
                    "product_id": p.id,
                    "product_name": p.name,
                    "message": f"{w.warranty_type.title()} warranty expired {abs(days_left)} days ago",
                    "action": "Consider renewing or purchasing extended warranty",
                })
            elif days_left <= 30:
                warranty_alerts.append({
                    "type": "expiring",
                    "severity": "critical" if days_left <= 7 else "warning",
                    "product_id": p.id,
                    "product_name": p.name,
                    "message": f"{w.warranty_type.title()} warranty expires in {days_left} day{'s' if days_left != 1 else ''}",
                    "action": "Renew warranty or file pending claims before expiry",
                    "days_left": days_left,
                })

        for m in p.maintenance_schedules:
            if not m.next_due:
                continue
            days_until = (m.next_due - today).days
            if days_until < 0:
                maintenance_alerts.append({
                    "type": "overdue",
                    "severity": "high",
                    "product_id": p.id,
                    "product_name": p.name,
                    "task": m.task_name,
                    "message": f"'{m.task_name}' is {abs(days_until)} days overdue",
                    "action": "Complete this maintenance task to keep your product healthy",
                })
            elif days_until <= 7:
                maintenance_alerts.append({
                    "type": "due_soon",
                    "severity": "warning",
                    "product_id": p.id,
                    "product_name": p.name,
                    "task": m.task_name,
                    "message": f"'{m.task_name}' due in {days_until} day{'s' if days_until != 1 else ''}",
                    "action": "Schedule maintenance before the due date",
                })

        if not p.documents:
            action_items.append({
                "type": "missing_docs",
                "product_id": p.id,
                "product_name": p.name,
                "message": "No documents uploaded — add invoice or warranty card",
            })
        if not p.warranties:
            action_items.append({
                "type": "no_warranty",
                "product_id": p.id,
                "product_name": p.name,
                "message": "No warranty recorded — add warranty details",
            })

    warranty_alerts.sort(key=lambda a: a.get("days_left", 999))
    maintenance_alerts.sort(key=lambda a: a["severity"] == "high", reverse=True)

    return {
        "warranty_alerts": warranty_alerts,
        "maintenance_alerts": maintenance_alerts,
        "action_items": action_items,
        "summary": {
            "critical": sum(1 for a in warranty_alerts if a["severity"] == "critical"),
            "warnings": sum(1 for a in warranty_alerts + maintenance_alerts if a["severity"] == "warning"),
            "overdue": sum(1 for a in maintenance_alerts if a["type"] == "overdue"),
            "total_alerts": len(warranty_alerts) + len(maintenance_alerts),
        },
    }
