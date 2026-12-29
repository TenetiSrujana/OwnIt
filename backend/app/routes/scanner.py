import os
import json
import re
from datetime import date, datetime

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import User
from .auth import get_current_user

router = APIRouter(prefix="/api/scan", tags=["scanner"])

SCAN_DIR = os.path.join(settings.UPLOAD_DIR, "scans")
os.makedirs(SCAN_DIR, exist_ok=True)


def ocr_image(file_path: str) -> str:
    try:
        from PIL import Image
        import pytesseract
        img = Image.open(file_path)
        text = pytesseract.image_to_string(img)
        return text.strip()
    except Exception:
        return ""


def ocr_pdf(file_path: str) -> str:
    try:
        from PyPDF2 import PdfReader
        reader = PdfReader(file_path)
        text = ""
        for page in reader.pages[:5]:
            text += page.extract_text() or ""
        return text.strip()
    except Exception:
        return ""


def parse_with_llm(raw_text: str) -> dict:
    prompt = f"""You are a receipt/invoice parser. Extract the following fields from this receipt text.
Return ONLY valid JSON with these keys:
- product_name: the main product name
- brand: manufacturer or brand
- model: model number or name
- category: one of [Mobile, Laptop, Electronics, Appliances, AC, Refrigerator, Washing Machine, TV, Kitchen, Other]
- purchase_date: in YYYY-MM-DD format (or null)
- purchase_price: numeric price (number only, no currency symbol)
- seller: store or seller name
- serial_number: if found (or "")
- warranty_months: warranty period in months if mentioned (or null)
- payment_method: payment method if mentioned (or "")

Receipt text:
{raw_text[:3000]}

Return ONLY the JSON object, no markdown, no explanation."""

    try:
        from langchain_openai import ChatOpenAI
        llm = ChatOpenAI(
            model="gpt-4o-mini",
            temperature=0,
            api_key=settings.OPENAI_API_KEY,
        )
        response = llm.invoke(prompt)
        content = response.content.strip()
        if content.startswith("```"):
            content = re.sub(r"```(?:json)?\s*", "", content)
            content = content.rstrip("`").strip()
        return json.loads(content)
    except Exception:
        pass

    try:
        from langchain_anthropic import ChatAnthropic
        llm = ChatAnthropic(
            model="claude-sonnet-4-20250514",
            temperature=0,
            api_key=settings.ANTHROPIC_API_KEY,
        )
        response = llm.invoke(prompt)
        content = response.content.strip()
        if content.startswith("```"):
            content = re.sub(r"```(?:json)?\s*", "", content)
            content = content.rstrip("`").strip()
        return json.loads(content)
    except Exception:
        pass

    return rule_based_parse(raw_text)


def rule_based_parse(text: str) -> dict:
    result = {
        "product_name": "",
        "brand": "",
        "model": "",
        "category": "Electronics",
        "purchase_date": None,
        "purchase_price": 0,
        "seller": "",
        "serial_number": "",
        "warranty_months": None,
        "payment_method": "",
    }

    brands = [
        "Samsung", "Apple", "Sony", "LG", "HP", "Dell", "Lenovo", "Asus",
        "OnePlus", "Xiaomi", "Realme", "Vivo", "Oppo", "Bosch", "Whirlpool",
        "Daikin", "Voltas", "Godrej", "Haier", "TCL", "Mi", "Nokia",
        "Motorola", "Google", "Nothing", "iQOO", "JBL", "Bose",
    ]
    for b in brands:
        if b.lower() in text.lower():
            result["brand"] = b
            break

    price_patterns = [
        r'(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{2})?)',
        r'(?:Total|Amount|Grand Total|Net Amount)[:\s]*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{2})?)',
        r'([\d,]+(?:\.\d{2})?)\s*(?:/-|only)',
    ]
    for pat in price_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            price_str = m.group(1).replace(",", "")
            try:
                result["purchase_price"] = float(price_str)
            except ValueError:
                pass
            break

    date_patterns = [
        r'(\d{2})[/-](\d{2})[/-](\d{4})',
        r'(\d{4})[/-](\d{2})[/-](\d{2})',
        r'(\d{1,2})\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+(\d{4})',
    ]
    for pat in date_patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            try:
                groups = m.groups()
                if len(groups) == 3:
                    if len(groups[0]) == 4:
                        result["purchase_date"] = f"{groups[0]}-{groups[1]}-{groups[2]}"
                    else:
                        result["purchase_date"] = f"{groups[2]}-{groups[1]}-{groups[0]}"
            except Exception:
                pass
            break

    serial_m = re.search(r'(?:S/?N|Serial|IMEI)[:\s#]*([A-Za-z0-9]{6,20})', text, re.IGNORECASE)
    if serial_m:
        result["serial_number"] = serial_m.group(1)

    warranty_m = re.search(r'(\d+)\s*(?:year|yr|month|mon)\w*\s*warranty', text, re.IGNORECASE)
    if warranty_m:
        val = int(warranty_m.group(1))
        if "year" in warranty_m.group(0).lower() or "yr" in warranty_m.group(0).lower():
            val *= 12
        result["warranty_months"] = val

    return result


@router.post("/receipt")
async def scan_receipt(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in (".jpg", ".jpeg", ".png", ".pdf", ".webp"):
        raise HTTPException(400, "Supported formats: JPG, PNG, PDF, WebP")

    file_path = os.path.join(SCAN_DIR, f"{user.id}_{datetime.now().strftime('%Y%m%d%H%M%S')}{ext}")
    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    if ext == ".pdf":
        raw_text = ocr_pdf(file_path)
    else:
        raw_text = ocr_image(file_path)

    if not raw_text:
        return {
            "raw_text": "",
            "parsed": rule_based_parse(""),
            "confidence": "low",
            "message": "Could not extract text. Try a clearer image.",
        }

    parsed = parse_with_llm(raw_text)

    has_name = bool(parsed.get("product_name"))
    has_price = parsed.get("purchase_price", 0) > 0
    has_date = bool(parsed.get("purchase_date"))
    score = sum([has_name, has_price, has_date])
    confidence = "high" if score >= 2 else ("medium" if score >= 1 else "low")

    return {
        "raw_text": raw_text[:2000],
        "parsed": parsed,
        "confidence": confidence,
        "message": "Receipt parsed successfully" if confidence != "low" else "Low confidence — please review and edit fields",
    }
