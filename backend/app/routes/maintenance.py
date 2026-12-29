from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from ..database import get_db
from ..models import User, Product, MaintenanceSchedule
from .auth import get_current_user

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])


class ScheduleCreate(BaseModel):
    product_id: str
    task_name: str
    frequency_days: int = 90
    notes: str = ""


class ScheduleDone(BaseModel):
    done_date: str | None = None


@router.get("/")
def list_schedules(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    products = db.query(Product).filter(Product.user_id == user.id).all()
    pids = [p.id for p in products]
    schedules = db.query(MaintenanceSchedule).filter(MaintenanceSchedule.product_id.in_(pids)).all()

    product_map = {p.id: p for p in products}
    result = []
    for s in schedules:
        p = product_map.get(s.product_id)
        overdue = s.next_due and s.next_due < date.today()
        due_soon = s.next_due and not overdue and (s.next_due - date.today()).days <= 7
        result.append({
            "id": s.id,
            "product_id": s.product_id,
            "product_name": p.name if p else "",
            "product_brand": p.brand if p else "",
            "task_name": s.task_name,
            "frequency_days": s.frequency_days,
            "next_due": str(s.next_due) if s.next_due else None,
            "last_done": str(s.last_done) if s.last_done else None,
            "notes": s.notes,
            "overdue": overdue,
            "due_soon": due_soon,
        })

    result.sort(key=lambda x: (not x["overdue"], not x["due_soon"], x["next_due"] or "9999"))
    return result


@router.get("/product/{product_id}")
def product_schedules(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    schedules = db.query(MaintenanceSchedule).filter(MaintenanceSchedule.product_id == product_id).all()
    result = []
    for s in schedules:
        overdue = s.next_due and s.next_due < date.today()
        result.append({
            "id": s.id,
            "product_id": s.product_id,
            "task_name": s.task_name,
            "frequency_days": s.frequency_days,
            "next_due": str(s.next_due) if s.next_due else None,
            "last_done": str(s.last_done) if s.last_done else None,
            "notes": s.notes,
            "overdue": overdue,
        })
    return result


@router.post("/")
def create_schedule(
    data: ScheduleCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == data.product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    schedule = MaintenanceSchedule(
        product_id=data.product_id,
        task_name=data.task_name,
        frequency_days=data.frequency_days,
        next_due=date.today() + timedelta(days=data.frequency_days),
        notes=data.notes,
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)
    return {"id": schedule.id, "ok": True}


@router.post("/{schedule_id}/done")
def mark_done(
    schedule_id: str,
    body: ScheduleDone = ScheduleDone(),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(MaintenanceSchedule).filter(MaintenanceSchedule.id == schedule_id).first()
    if not s:
        raise HTTPException(404, "Schedule not found")

    p = db.query(Product).filter(Product.id == s.product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Not your product")

    done_date = date.today()
    if body.done_date:
        try:
            done_date = date.fromisoformat(body.done_date)
        except ValueError:
            pass

    s.last_done = done_date
    s.next_due = done_date + timedelta(days=s.frequency_days)
    db.commit()
    return {"ok": True, "next_due": str(s.next_due)}


@router.delete("/{schedule_id}")
def delete_schedule(
    schedule_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    s = db.query(MaintenanceSchedule).filter(MaintenanceSchedule.id == schedule_id).first()
    if not s:
        raise HTTPException(404, "Schedule not found")

    p = db.query(Product).filter(Product.id == s.product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Not your product")

    db.delete(s)
    db.commit()
    return {"ok": True}


@router.get("/suggestions/{category}")
def suggest_maintenance(category: str):
    suggestions = {
        "AC": [
            {"task": "Filter cleaning", "frequency_days": 30, "notes": "Clean or replace AC filters monthly for efficiency"},
            {"task": "Professional servicing", "frequency_days": 180, "notes": "Get coils, gas levels, drainage checked"},
            {"task": "Thermostat calibration", "frequency_days": 365, "notes": "Ensure accurate temperature readings"},
        ],
        "Refrigerator": [
            {"task": "Coil cleaning", "frequency_days": 180, "notes": "Vacuum condenser coils at the back"},
            {"task": "Door seal check", "frequency_days": 90, "notes": "Check rubber gasket for cracks or gaps"},
            {"task": "Defrost", "frequency_days": 120, "notes": "Manual defrost if ice builds up"},
        ],
        "Washing Machine": [
            {"task": "Drum cleaning", "frequency_days": 30, "notes": "Run empty hot cycle with vinegar or cleaner"},
            {"task": "Filter cleaning", "frequency_days": 60, "notes": "Clean lint and debris filters"},
            {"task": "Hose inspection", "frequency_days": 180, "notes": "Check for leaks, cracks or bulges"},
        ],
        "Laptop": [
            {"task": "Fan and vent cleaning", "frequency_days": 90, "notes": "Blow compressed air through vents"},
            {"task": "Battery calibration", "frequency_days": 90, "notes": "Full discharge then full charge cycle"},
            {"task": "Software updates", "frequency_days": 30, "notes": "OS, drivers, and security patches"},
        ],
        "Mobile": [
            {"task": "Storage cleanup", "frequency_days": 30, "notes": "Clear cache, delete unused apps"},
            {"task": "Battery health check", "frequency_days": 90, "notes": "Check battery health in settings"},
            {"task": "Screen protector check", "frequency_days": 180, "notes": "Replace if scratched or lifting"},
        ],
        "TV": [
            {"task": "Screen cleaning", "frequency_days": 30, "notes": "Microfiber cloth, no chemicals"},
            {"task": "Firmware update", "frequency_days": 90, "notes": "Check for software updates"},
            {"task": "Ventilation check", "frequency_days": 180, "notes": "Ensure no dust blocking vents"},
        ],
    }

    return suggestions.get(category, [
        {"task": "General inspection", "frequency_days": 90, "notes": "Visual check for wear and damage"},
        {"task": "Cleaning", "frequency_days": 30, "notes": "Clean exterior and accessible parts"},
    ])
