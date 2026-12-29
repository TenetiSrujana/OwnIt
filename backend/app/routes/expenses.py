from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Expense
from ..schemas import ExpenseCreate, ExpenseOut
from .auth import get_current_user

router = APIRouter(prefix="/api/expenses", tags=["expenses"])


@router.get("/", response_model=list[ExpenseOut])
def list_expenses(
    months: int = 6,
    category: str = "",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cutoff = date.today() - timedelta(days=months * 30)
    q = db.query(Expense).filter(Expense.user_id == user.id, Expense.expense_date >= cutoff)
    if category:
        q = q.filter(Expense.category == category)
    return q.order_by(Expense.expense_date.desc()).all()


@router.post("/", response_model=ExpenseOut)
def add_expense(
    data: ExpenseCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exp = Expense(
        user_id=user.id,
        amount=data.amount,
        category=data.category,
        description=data.description,
        expense_date=data.expense_date or date.today(),
        product_id=data.product_id,
        payment_method=data.payment_method,
        is_recurring=data.is_recurring,
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)
    return exp


@router.delete("/{expense_id}")
def delete_expense(
    expense_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exp = db.query(Expense).filter(Expense.id == expense_id, Expense.user_id == user.id).first()
    if exp:
        db.delete(exp)
        db.commit()
    return {"ok": True}


@router.get("/analytics")
def expense_analytics(
    months: int = 12,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cutoff = date.today() - timedelta(days=months * 30)
    expenses = (
        db.query(Expense)
        .filter(Expense.user_id == user.id, Expense.expense_date >= cutoff)
        .all()
    )

    total = sum(e.amount for e in expenses)
    by_category = {}
    by_month = {}
    by_payment = {}

    for e in expenses:
        cat = e.category or "Other"
        by_category[cat] = by_category.get(cat, 0) + e.amount

        if e.expense_date:
            mk = e.expense_date.strftime("%Y-%m")
            by_month[mk] = by_month.get(mk, 0) + e.amount

        pm = e.payment_method or "Unknown"
        by_payment[pm] = by_payment.get(pm, 0) + e.amount

    this_month = date.today().replace(day=1)
    last_month = (this_month - timedelta(days=1)).replace(day=1)
    this_month_total = sum(
        e.amount for e in expenses
        if e.expense_date and e.expense_date >= this_month
    )
    last_month_total = sum(
        e.amount for e in expenses
        if e.expense_date and last_month <= e.expense_date < this_month
    )

    return {
        "total": total,
        "this_month": this_month_total,
        "last_month": last_month_total,
        "month_change": round(
            ((this_month_total - last_month_total) / last_month_total * 100) if last_month_total > 0 else 0, 1
        ),
        "by_category": [{"name": k, "value": v} for k, v in sorted(by_category.items(), key=lambda x: -x[1])],
        "by_month": [{"month": k, "spent": v} for k, v in sorted(by_month.items())],
        "by_payment": [{"method": k, "value": v} for k, v in by_payment.items()],
        "count": len(expenses),
        "avg_expense": round(total / len(expenses), 2) if expenses else 0,
    }
