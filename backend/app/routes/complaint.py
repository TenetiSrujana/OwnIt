from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from .auth import get_current_user
from ..models import Product, User
from ..config import settings

router = APIRouter(prefix="/api/complaint", tags=["complaint"])


class ComplaintRequest(BaseModel):
    product_id: str
    issue: str
    tone: str = "formal"


def draft_with_llm(product, issue, tone, user_name):
    product_info = f"Product: {product.name}\nBrand: {product.brand}\nModel: {product.model}\nSerial: {product.serial_number}\nPurchased: {product.purchase_date}\nPrice: ₹{product.purchase_price}\nSeller: {product.seller}"

    warranties = ""
    for w in product.warranties:
        warranties += f"\n- {w.warranty_type} warranty by {w.provider}, valid till {w.end_date}"

    prompt = f"""Draft a {tone} consumer complaint letter for the following situation.

{product_info}
Warranties: {warranties if warranties else "None on record"}

Issue: {issue}

Write a professional complaint letter that:
1. Clearly states the issue and product details
2. References warranty coverage if applicable
3. States consumer rights under the Consumer Protection Act, 2019
4. Requests specific resolution (repair, replacement, or refund)
5. Sets a reasonable deadline (15 days)

Format as a proper letter with:
- Subject line
- Body paragraphs
- Consumer's name: {user_name}

Do NOT include recipient address - the user will add it. Keep it concise but thorough."""

    try:
        from langchain_openai import ChatOpenAI
        llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.3, api_key=settings.OPENAI_API_KEY)
        response = llm.invoke(prompt)
        return response.content
    except Exception:
        pass

    try:
        from langchain_anthropic import ChatAnthropic
        llm = ChatAnthropic(model="claude-sonnet-4-20250514", temperature=0.3, api_key=settings.ANTHROPIC_API_KEY)
        response = llm.invoke(prompt)
        return response.content
    except Exception:
        pass

    return fallback_draft(product, issue, user_name)


def fallback_draft(product, issue, user_name):
    from datetime import date, timedelta
    deadline = (date.today() + timedelta(days=15)).strftime("%d %B %Y")

    warranty_line = ""
    for w in product.warranties:
        if w.end_date:
            warranty_line = f"\nThis product is under {w.warranty_type} warranty (valid until {w.end_date}), and I expect the issue to be resolved under warranty coverage."
            break

    return f"""Subject: Complaint Regarding {product.name} — Request for Immediate Resolution

Dear Sir/Madam,

I am writing to formally report an issue with my {product.brand} {product.name} (Model: {product.model}, Serial: {product.serial_number}), purchased on {product.purchase_date} from {product.seller} for ₹{product.purchase_price:.0f}.

Issue: {issue}
{warranty_line}

As a consumer, I am entitled to a product that functions as promised under Section 2(6) of the Consumer Protection Act, 2019. I request that this matter be resolved through repair, replacement, or a full refund within 15 working days (by {deadline}).

Failure to address this complaint within the stipulated timeframe will compel me to escalate this matter to the Consumer Disputes Redressal Commission and file a formal complaint on the National Consumer Helpline (NCH) portal.

I request acknowledgment of this complaint and a resolution timeline at the earliest.

Sincerely,
{user_name}"""


@router.post("/draft")
def draft_complaint(req: ComplaintRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    product = db.query(Product).filter(Product.id == req.product_id, Product.user_id == user.id).first()
    if not product:
        raise HTTPException(404, "Product not found")

    letter = draft_with_llm(product, req.issue, req.tone, user.name)

    return {
        "letter": letter,
        "product_name": product.name,
        "tone": req.tone,
        "tip": "You can send this to the brand's customer support email, or file it on the National Consumer Helpline at consumerhelpline.gov.in",
    }
