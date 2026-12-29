import re
from datetime import date, timedelta


def extract_text_from_file(filepath: str, ext: str) -> str:
    if ext == ".txt":
        with open(filepath, "r", errors="replace") as f:
            return f.read()

    if ext == ".pdf":
        try:
            from PyPDF2 import PdfReader
            reader = PdfReader(filepath)
            text = ""
            for page in reader.pages:
                text += page.extract_text() or ""
            return text
        except Exception as e:
            return f"[PDF extraction error: {e}]"

    if ext in (".png", ".jpg", ".jpeg", ".webp"):
        try:
            import pytesseract
            from PIL import Image
            img = Image.open(filepath)
            return pytesseract.image_to_string(img)
        except ImportError:
            return "[OCR not available — pytesseract not installed. Text will be added manually.]"
        except Exception as e:
            return f"[OCR error: {e}]"

    return ""


def extract_warranty_fields(text: str, doc_type: str) -> dict:
    fields = {}
    text_lower = text.lower()

    brand_patterns = [
        "samsung", "apple", "lg", "sony", "bosch", "whirlpool", "hp", "dell",
        "lenovo", "asus", "acer", "mi", "xiaomi", "oneplus", "realme", "oppo",
        "vivo", "motorola", "nokia", "philips", "panasonic", "haier", "godrej",
        "voltas", "daikin", "blue star", "kent", "aquaguard", "eureka forbes",
        "prestige", "bajaj", "havells", "crompton", "orient", "usha",
    ]
    for brand in brand_patterns:
        if brand in text_lower:
            fields["brand"] = brand.title()
            break

    date_patterns = [
        r"(\d{1,2})[/-](\d{1,2})[/-](20\d{2})",
        r"(20\d{2})[/-](\d{1,2})[/-](\d{1,2})",
        r"(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+(20\d{2})",
    ]

    dates_found = []
    for pattern in date_patterns:
        matches = re.findall(pattern, text_lower)
        for m in matches:
            try:
                datestr = "/".join(m)
                from dateutil.parser import parse
                d = parse(datestr, dayfirst=True)
                if 2015 <= d.year <= 2030:
                    dates_found.append(d.date())
            except Exception:
                continue

    if dates_found:
        dates_found.sort()
        fields["purchase_date"] = str(dates_found[0])
        if len(dates_found) > 1:
            fields["warranty_end_date"] = str(dates_found[-1])

    warranty_period_match = re.search(r"(\d+)\s*(year|yr|month|mon)\w*\s*warranty", text_lower)
    if warranty_period_match and "purchase_date" in fields:
        num = int(warranty_period_match.group(1))
        unit = warranty_period_match.group(2)
        from dateutil.parser import parse
        pdate = parse(fields["purchase_date"]).date()
        if "year" in unit or "yr" in unit:
            end = date(pdate.year + num, pdate.month, pdate.day)
        else:
            end = pdate + timedelta(days=num * 30)
        fields["warranty_end_date"] = str(end)

    serial_match = re.search(r"(?:serial\s*(?:no|number)?|s/n|imei|sr\.?\s*no)[:\s]*([A-Za-z0-9\-]{6,20})", text, re.IGNORECASE)
    if serial_match:
        val = serial_match.group(1).strip()
        if val.lower() not in ("number", "no"):
            fields["serial_number"] = val

    model_match = re.search(r"(?:model|product)\s*(?:no|number|name)?[:\s]*([A-Za-z0-9\-][A-Za-z0-9\-\s]{2,29})", text, re.IGNORECASE)
    if model_match:
        fields["model"] = model_match.group(1).strip().split('\n')[0][:30]

    price_match = re.search(r"(?:rs\.?|inr|₹|total|amount|price)[:\s]*([0-9,]+\.?\d{0,2})", text_lower)
    if price_match:
        fields["purchase_price"] = price_match.group(1).replace(",", "")

    exclusion_keywords = [
        "physical damage", "water damage", "accidental", "misuse", "unauthorized",
        "consumable", "battery", "accessories", "cosmetic", "software",
        "acts of god", "natural disaster", "commercial use", "negligence",
    ]
    found_exclusions = [kw for kw in exclusion_keywords if kw in text_lower]
    if found_exclusions:
        fields["exclusions"] = ", ".join(found_exclusions)

    coverage_keywords = [
        "manufacturing defect", "hardware failure", "compressor", "motor",
        "electrical", "mechanical", "component", "parts and labour",
    ]
    found_coverage = [kw for kw in coverage_keywords if kw in text_lower]
    if found_coverage:
        fields["coverage"] = ", ".join(found_coverage)

    category_rules = [
        ("Mobile", ["phone", "mobile", "smartphone", "iphone", "galaxy s", "galaxy a", "galaxy z", "pixel", "redmi", "poco", "nord", "oneplus", "realme", "5g", "imei"]),
        ("Laptop", ["laptop", "notebook", "macbook", "thinkpad", "ideapad", "chromebook", "ultrabook"]),
        ("TV", ["television", " tv ", "smart tv", "oled", "qled", "led tv", "android tv", "fire tv"]),
        ("AC", ["air conditioner", " ac ", "split ac", "window ac", "inverter ac", "ton ac", "cooling"]),
        ("Refrigerator", ["refrigerator", "fridge", "freezer", "double door", "single door", "side by side"]),
        ("Washing Machine", ["washing machine", "washer", "front load", "top load", "semi automatic", "fully automatic"]),
        ("Kitchen", ["mixer", "grinder", "microwave", "oven", "induction", "cooktop", "water purifier", "chimney", "juicer", "blender", "toaster", "pressure cooker"]),
        ("Appliances", ["iron", "vacuum", "fan", "heater", "geyser", "water heater", "air purifier", "humidifier"]),
        ("Furniture", ["sofa", "chair", "table", "bed", "mattress", "wardrobe", "desk", "cabinet"]),
    ]
    for cat, keywords in category_rules:
        if any(kw in text_lower for kw in keywords):
            fields["category"] = cat
            break

    return fields
