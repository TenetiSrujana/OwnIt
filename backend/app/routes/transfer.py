import secrets
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from .auth import get_current_user
from ..models import Product, User, Warranty, Document, gen_id

router = APIRouter(prefix="/api/transfer", tags=["transfer"])

transfer_codes = {}


class TransferRequest(BaseModel):
    product_id: str


class ClaimRequest(BaseModel):
    code: str


@router.post("/generate")
def generate_transfer_code(req: TransferRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    product = db.query(Product).filter(Product.id == req.product_id, Product.user_id == user.id).first()
    if not product:
        raise HTTPException(404, "Product not found")

    code = secrets.token_hex(4).upper()
    transfer_codes[code] = {
        "product_id": product.id,
        "sender_id": user.id,
        "sender_name": user.name,
        "product_name": product.name,
        "brand": product.brand,
        "model": product.model,
        "category": product.category,
        "created_at": datetime.utcnow().isoformat(),
        "expires_at": (datetime.utcnow() + timedelta(hours=24)).isoformat(),
    }

    return {
        "code": code,
        "expires_in_hours": 24,
        "product_name": product.name,
        "message": f"Share this code with the new owner. It expires in 24 hours.",
    }


@router.get("/preview/{code}")
def preview_transfer(code: str, user: User = Depends(get_current_user)):
    info = transfer_codes.get(code.upper())
    if not info:
        raise HTTPException(404, "Invalid or expired transfer code")

    if datetime.fromisoformat(info["expires_at"]) < datetime.utcnow():
        del transfer_codes[code.upper()]
        raise HTTPException(410, "Transfer code has expired")

    if info["sender_id"] == user.id:
        raise HTTPException(400, "You cannot claim your own product")

    return {
        "product_name": info["product_name"],
        "brand": info["brand"],
        "model": info["model"],
        "category": info["category"],
        "sender_name": info["sender_name"],
        "created_at": info["created_at"],
        "expires_at": info["expires_at"],
    }


@router.post("/claim")
def claim_product(req: ClaimRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    code = req.code.upper()
    info = transfer_codes.get(code)
    if not info:
        raise HTTPException(404, "Invalid or expired transfer code")

    if datetime.fromisoformat(info["expires_at"]) < datetime.utcnow():
        del transfer_codes[code]
        raise HTTPException(410, "Transfer code has expired")

    if info["sender_id"] == user.id:
        raise HTTPException(400, "You cannot claim your own product")

    product = db.query(Product).filter(Product.id == info["product_id"]).first()
    if not product:
        raise HTTPException(404, "Product no longer exists")

    product.user_id = user.id
    product.notes = (product.notes or "") + f"\n[Transferred from {info['sender_name']} on {datetime.utcnow().strftime('%Y-%m-%d')}]"
    db.commit()

    del transfer_codes[code]

    return {
        "message": f"'{product.name}' has been transferred to your vault!",
        "product_id": product.id,
    }


@router.get("/active")
def list_active_transfers(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.utcnow()
    active = []
    expired_keys = []
    for code, info in transfer_codes.items():
        if datetime.fromisoformat(info["expires_at"]) < now:
            expired_keys.append(code)
            continue
        if info["sender_id"] == user.id:
            active.append({
                "code": code,
                "product_name": info["product_name"],
                "created_at": info["created_at"],
                "expires_at": info["expires_at"],
            })
    for k in expired_keys:
        del transfer_codes[k]
    return active
