import io
import base64
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
import qrcode

from ..database import get_db
from ..models import User, Product
from .auth import get_current_user
from .products import compute_warranty_status

router = APIRouter(prefix="/api/products", tags=["qrcode"])


@router.get("/{product_id}/qr")
def generate_qr(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    p = db.query(Product).filter(Product.id == product_id, Product.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Product not found")

    st, days = compute_warranty_status(p)
    warranty_info = []
    for w in p.warranties:
        warranty_info.append(f"{w.warranty_type}: {w.start_date} to {w.end_date}")

    qr_data = (
        f"OwnIt Warranty Card\n"
        f"Product: {p.brand} {p.model} ({p.name})\n"
        f"Category: {p.category}\n"
        f"Serial: {p.serial_number or 'N/A'}\n"
        f"Purchased: {p.purchase_date or 'N/A'}\n"
        f"Price: INR {p.purchase_price:,.0f}\n"
        f"Seller: {p.seller or 'N/A'}\n"
        f"Status: {st.upper()}\n"
        f"Days Left: {days if days is not None else 'N/A'}\n"
    )
    if warranty_info:
        qr_data += "Warranties:\n" + "\n".join(f"  - {w}" for w in warranty_info)

    qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=10, border=4)
    qr.add_data(qr_data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#0ea5e9", back_color="#0a1628")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    b64 = base64.b64encode(buf.getvalue()).decode()
    return {
        "qr_base64": f"data:image/png;base64,{b64}",
        "qr_data": qr_data,
    }
