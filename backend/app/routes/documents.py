import os
import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Product, Document, Warranty
from ..schemas import DocumentOut, WarrantyCreate, WarrantyOut
from ..services.extraction import extract_text_from_file, extract_warranty_fields
from ..config import settings
from .auth import get_current_user

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.post("/upload", response_model=DocumentOut)
async def upload_document(
    product_id: str = Form(...),
    doc_type: str = Form("invoice"),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in (".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt"):
        raise HTTPException(400, "Unsupported file type. Use PDF, PNG, JPG, or TXT.")

    file_id = str(uuid.uuid4())[:8]
    filename = f"{product_id}_{file_id}{ext}"
    filepath = os.path.join(settings.UPLOAD_DIR, filename)

    content = await file.read()
    with open(filepath, "wb") as f:
        f.write(content)

    extracted_text = extract_text_from_file(filepath, ext)
    extracted_fields = extract_warranty_fields(extracted_text, doc_type)

    freshness = 100.0
    if len(extracted_text.strip()) < 50:
        freshness = 30.0
    elif len(extracted_text.strip()) < 200:
        freshness = 60.0

    doc = Document(
        product_id=product_id,
        doc_type=doc_type,
        file_path=filepath,
        file_name=file.filename or filename,
        extracted_text=extracted_text,
        extracted_fields=json.dumps(extracted_fields),
        freshness_score=freshness,
    )
    db.add(doc)

    if extracted_fields.get("warranty_end_date") and doc_type in ("warranty_card", "invoice"):
        from datetime import date
        from dateutil.parser import parse as parse_date

        try:
            end_str = extracted_fields["warranty_end_date"]
            end_date = parse_date(end_str).date() if isinstance(end_str, str) else end_str
            start_str = extracted_fields.get("purchase_date") or extracted_fields.get("warranty_start_date")
            start_date = parse_date(start_str).date() if start_str and isinstance(start_str, str) else product.purchase_date

            existing = db.query(Warranty).filter(Warranty.product_id == product_id).first()
            if not existing:
                warranty = Warranty(
                    product_id=product_id,
                    warranty_type="manufacturer",
                    provider=extracted_fields.get("brand", product.brand),
                    start_date=start_date,
                    end_date=end_date,
                    coverage_summary=extracted_fields.get("coverage", ""),
                    exclusions=extracted_fields.get("exclusions", ""),
                    terms_text=extracted_text[:2000],
                )
                db.add(warranty)
        except Exception:
            pass

    if doc_type == "invoice" and extracted_fields:
        if extracted_fields.get("brand") and not product.brand:
            product.brand = extracted_fields["brand"]
        if extracted_fields.get("model") and not product.model:
            product.model = extracted_fields["model"]
        if extracted_fields.get("serial_number") and not product.serial_number:
            product.serial_number = extracted_fields["serial_number"]
        if extracted_fields.get("purchase_price") and not product.purchase_price:
            try:
                product.purchase_price = float(extracted_fields["purchase_price"])
            except (ValueError, TypeError):
                pass

    db.commit()
    db.refresh(doc)

    # Index document in RAG vector store
    try:
        from ..services.rag_service import index_document
        if extracted_text.strip():
            index_document(doc.id, extracted_text, {
                "product_id": product_id,
                "doc_type": doc_type,
                "file_name": doc.file_name,
            })
    except Exception:
        pass

    return DocumentOut.model_validate(doc)


@router.get("/product/{product_id}", response_model=list[DocumentOut])
def list_documents(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    docs = db.query(Document).filter(Document.product_id == product_id).all()
    return [DocumentOut.model_validate(d) for d in docs]


@router.post("/warranty", response_model=WarrantyOut)
def add_warranty(
    data: WarrantyCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == data.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    warranty = Warranty(**data.model_dump())
    db.add(warranty)
    db.commit()
    db.refresh(warranty)

    from datetime import date as d
    days = (warranty.end_date - d.today()).days if warranty.end_date else None
    st = "unknown"
    if days is not None:
        st = "expired" if days < 0 else ("expiring" if days <= 30 else "active")

    return WarrantyOut(
        id=warranty.id, product_id=warranty.product_id,
        warranty_type=warranty.warranty_type, provider=warranty.provider,
        start_date=warranty.start_date, end_date=warranty.end_date,
        coverage_summary=warranty.coverage_summary, exclusions=warranty.exclusions,
        days_left=days, status=st,
    )


@router.post("/smart-scan")
async def smart_scan_pdf(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext != ".pdf":
        raise HTTPException(400, "Smart scan only supports PDF files")

    file_id = str(uuid.uuid4())[:8]
    filename = f"scan_{file_id}{ext}"
    filepath = os.path.join(settings.UPLOAD_DIR, filename)

    content = await file.read()
    with open(filepath, "wb") as f:
        f.write(content)

    extracted_text = extract_text_from_file(filepath, ext)

    try:
        from PyPDF2 import PdfReader
        reader = PdfReader(filepath)
        page_count = len(reader.pages)
    except Exception:
        page_count = 0

    fields = extract_warranty_fields(extracted_text, "warranty_card")

    os.remove(filepath)

    return {
        "page_count": page_count,
        "text_length": len(extracted_text),
        "extracted_fields": fields,
        "preview": extracted_text[:500],
        "has_warranty_dates": bool(fields.get("warranty_end_date")),
        "has_serial": bool(fields.get("serial_number")),
        "has_coverage": bool(fields.get("coverage")),
        "has_exclusions": bool(fields.get("exclusions")),
        "has_brand": bool(fields.get("brand")),
    }


@router.post("/smart-extract")
async def smart_extract_multiple(
    files: list[UploadFile] = File(...),
    user: User = Depends(get_current_user),
):
    merged_fields = {}
    file_results = []

    for file in files:
        ext = os.path.splitext(file.filename or "")[1].lower()
        if ext not in (".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt"):
            file_results.append({"name": file.filename, "status": "skipped", "reason": "Unsupported type"})
            continue

        file_id = str(uuid.uuid4())[:8]
        filename = f"extract_{file_id}{ext}"
        filepath = os.path.join(settings.UPLOAD_DIR, filename)

        content = await file.read()
        with open(filepath, "wb") as f:
            f.write(content)

        extracted_text = extract_text_from_file(filepath, ext)
        fields = extract_warranty_fields(extracted_text, "warranty_card")

        page_count = 0
        if ext == ".pdf":
            try:
                from PyPDF2 import PdfReader
                page_count = len(PdfReader(filepath).pages)
            except Exception:
                pass

        doc_type = "unknown"
        text_lower = extracted_text.lower()
        if any(w in text_lower for w in ["warranty", "guarantee", "coverage", "exclusion"]):
            doc_type = "warranty_card"
        elif any(w in text_lower for w in ["invoice", "receipt", "bill", "total", "amount paid", "payment"]):
            doc_type = "invoice"
        elif any(w in text_lower for w in ["instruction", "manual", "guide", "safety", "installation"]):
            doc_type = "manual"

        for k, v in fields.items():
            if v and not merged_fields.get(k):
                merged_fields[k] = v

        file_results.append({
            "name": file.filename,
            "status": "processed",
            "type_detected": doc_type,
            "page_count": page_count,
            "text_length": len(extracted_text),
            "fields_found": list(fields.keys()),
        })

        os.remove(filepath)

    return {
        "files_processed": len(file_results),
        "file_results": file_results,
        "extracted": {
            "name": merged_fields.get("model", ""),
            "brand": merged_fields.get("brand", ""),
            "model": merged_fields.get("model", ""),
            "serial_number": merged_fields.get("serial_number", ""),
            "purchase_price": merged_fields.get("purchase_price", ""),
            "purchase_date": merged_fields.get("purchase_date", ""),
            "warranty_end_date": merged_fields.get("warranty_end_date", ""),
            "coverage": merged_fields.get("coverage", ""),
            "exclusions": merged_fields.get("exclusions", ""),
            "category": merged_fields.get("category", ""),
        },
    }


@router.delete("/{doc_id}")
def delete_document(
    doc_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    product = db.query(Product).filter(
        Product.id == doc.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(403, "Access denied")

    if os.path.exists(doc.file_path):
        os.remove(doc.file_path)

    db.delete(doc)
    db.commit()
    return {"ok": True}
