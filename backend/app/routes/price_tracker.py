from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from ..database import get_db
from ..models import User, Product, PriceHistory
from .auth import get_current_user

router = APIRouter(prefix="/api/prices", tags=["prices"])


class PriceEntry(BaseModel):
    product_id: str
    price: float
    source: str = "manual"


@router.get("/{product_id}")
def get_price_history(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    entries = (
        db.query(PriceHistory)
        .filter(PriceHistory.product_id == product_id)
        .order_by(PriceHistory.recorded_at.asc())
        .all()
    )

    history = [
        {
            "id": e.id,
            "price": e.price,
            "source": e.source,
            "recorded_at": e.recorded_at.isoformat(),
        }
        for e in entries
    ]

    purchase_price = p.purchase_price
    current_price = entries[-1].price if entries else purchase_price
    lowest = min(e.price for e in entries) if entries else purchase_price
    highest = max(e.price for e in entries) if entries else purchase_price
    depreciation = round(((purchase_price - current_price) / purchase_price) * 100, 1) if purchase_price > 0 else 0

    return {
        "product_id": product_id,
        "product_name": p.name,
        "purchase_price": purchase_price,
        "current_price": current_price,
        "lowest_price": lowest,
        "highest_price": highest,
        "depreciation_pct": max(depreciation, 0),
        "history": history,
    }


@router.post("/")
def add_price_entry(
    data: PriceEntry,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == data.product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    entry = PriceHistory(
        product_id=data.product_id,
        price=data.price,
        source=data.source,
    )
    db.add(entry)
    db.commit()
    return {"ok": True, "id": entry.id}


@router.delete("/{entry_id}")
def delete_price_entry(
    entry_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = db.query(PriceHistory).filter(PriceHistory.id == entry_id).first()
    if not entry:
        raise HTTPException(404, "Entry not found")

    p = db.query(Product).filter(Product.id == entry.product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Not your product")

    db.delete(entry)
    db.commit()
    return {"ok": True}
