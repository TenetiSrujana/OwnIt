import json
import asyncio
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Product, Warranty, Document, Claim, ServiceEvent
from ..schemas import ClaimCreate, ClaimOut, CoverageQuery, SOSRequest, ServiceEventCreate
from ..services.langgraph_agent import run_langgraph_agent
from ..services.rag_service import search_documents
from ..services.llm_service import get_llm_response, is_llm_available
from .auth import get_current_user

router = APIRouter(prefix="/api/agent", tags=["agent"])


def _product_dict(p: Product) -> dict:
    return {
        "name": p.name, "brand": p.brand, "model": p.model,
        "category": p.category, "serial_number": p.serial_number,
        "purchase_date": str(p.purchase_date) if p.purchase_date else None,
        "purchase_price": p.purchase_price, "seller": p.seller,
    }


def _warranty_dicts(warranties) -> list[dict]:
    return [
        {
            "warranty_type": w.warranty_type, "provider": w.provider,
            "start_date": str(w.start_date) if w.start_date else None,
            "end_date": str(w.end_date) if w.end_date else None,
            "coverage_summary": w.coverage_summary, "exclusions": w.exclusions,
            "terms_text": w.terms_text,
        }
        for w in warranties
    ]


def _doc_dicts(documents) -> list[dict]:
    return [
        {
            "doc_type": d.doc_type, "file_name": d.file_name,
            "extracted_text": d.extracted_text[:500] if d.extracted_text else "",
            "freshness_score": d.freshness_score,
        }
        for d in documents
    ]


@router.post("/check-coverage")
def check_coverage(
    data: CoverageQuery,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == data.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    result = run_langgraph_agent(
        product_data=_product_dict(product),
        warranties=_warranty_dicts(product.warranties),
        documents=_doc_dicts(product.documents),
        query=data.question,
        category=product.category,
    )

    return {
        "coverage_result": result["coverage_result"],
        "coverage_details": result["coverage_details"],
        "confidence": result.get("confidence", 0),
        "exclusion_flags": result["exclusion_flags"],
        "readiness_score": result["readiness_score"],
        "missing_documents": result["missing_documents"],
        "warranty_dna": result["warranty_dna"],
        "repair_vs_replace": result.get("repair_vs_replace"),
        "repair_estimate": result.get("repair_estimate"),
        "cost_of_delay": result.get("cost_of_delay"),
        "financial_impact": result.get("financial_impact"),
        "priority_actions": result.get("priority_actions", []),
        "next_steps": result.get("next_steps", []),
        "trace": result.get("trace", []),
        "graph_metadata": result.get("graph_metadata", {}),
    }


@router.post("/chat")
def agent_chat(
    data: CoverageQuery,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """AI chat endpoint — uses LangGraph agent + RAG + LLM for intelligent responses."""
    product = db.query(Product).filter(
        Product.id == data.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    # Run the LangGraph agent
    agent_result = run_langgraph_agent(
        product_data=_product_dict(product),
        warranties=_warranty_dicts(product.warranties),
        documents=_doc_dicts(product.documents),
        query=data.question,
        category=product.category,
    )

    # RAG: search relevant document chunks (with timeout fallback)
    rag_results = []
    try:
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor() as ex:
            future = ex.submit(search_documents, data.question, data.product_id, 3)
            rag_results = future.result(timeout=5)
    except Exception:
        rag_results = []
    rag_context = "\n\n".join([r["text"] for r in rag_results]) if rag_results else ""

    # Build product info string
    product_info = (
        f"Product: {product.brand} {product.model} ({product.name})\n"
        f"Category: {product.category}\n"
        f"Serial: {product.serial_number or 'N/A'}\n"
        f"Purchased: {product.purchase_date or 'N/A'} | Price: ₹{product.purchase_price:,.0f}\n"
        f"Warranty Status: {agent_result['coverage_result']}\n"
        f"Days Left: {agent_result.get('cost_of_delay', {}).get('message', 'N/A')}"
    )

    # Build agent analysis summary
    analysis_summary = (
        f"Coverage: {agent_result['coverage_result']} (Confidence: {agent_result.get('confidence', 0)*100:.0f}%)\n"
        f"Details: {agent_result['coverage_details']}\n"
        f"Readiness Score: {agent_result['readiness_score']}%\n"
        f"Repair vs Replace: {agent_result.get('repair_vs_replace', 'N/A')}\n"
        f"Estimated Cost: ₹{agent_result.get('repair_estimate', 0):,.0f}\n"
    )
    if agent_result.get("exclusion_flags"):
        analysis_summary += f"Exclusions: {'; '.join(agent_result['exclusion_flags'])}\n"
    if agent_result.get("next_steps"):
        analysis_summary += f"Next Steps: {'; '.join(agent_result['next_steps'][:3])}"

    # Get LLM response (or fallback)
    llm_response = get_llm_response(data.question, rag_context, product_info, analysis_summary)

    return {
        "response": llm_response,
        "agent_result": agent_result,
        "rag_sources": len(rag_results),
        "llm_info": is_llm_available(),
        "trace": agent_result.get("trace", []),
    }


@router.get("/graph-info")
def graph_info():
    """Return the agent graph structure for UI visualization."""
    return {
        "nodes": [
            {"id": "warranty_scanner", "label": "Warranty Scanner", "icon": "shield", "description": "Scans all warranties and determines active coverage status"},
            {"id": "coverage_analyzer", "label": "Coverage Analyzer", "icon": "search", "description": "Analyzes if the issue is covered and flags exclusions"},
            {"id": "document_auditor", "label": "Document Auditor", "icon": "file-check", "description": "Audits documents for completeness and freshness"},
            {"id": "risk_advisor", "label": "Risk Advisor", "icon": "trending-up", "description": "Assesses repair vs replace and financial impact"},
            {"id": "action_planner", "label": "Action Planner", "icon": "clipboard", "description": "Generates recommendations and service draft"},
        ],
        "edges": [
            {"from": "warranty_scanner", "to": "coverage_analyzer"},
            {"from": "coverage_analyzer", "to": "document_auditor"},
            {"from": "document_auditor", "to": "risk_advisor"},
            {"from": "risk_advisor", "to": "action_planner"},
        ],
        "engine": "langgraph",
        "llm_status": is_llm_available(),
    }


@router.post("/claim", response_model=ClaimOut)
def create_claim(
    data: ClaimCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == data.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    result = run_langgraph_agent(
        product_data=_product_dict(product),
        warranties=_warranty_dicts(product.warranties),
        documents=_doc_dicts(product.documents),
        query=data.issue_description,
        category=data.issue_category,
    )

    claim = Claim(
        product_id=data.product_id,
        issue_description=data.issue_description,
        issue_category=data.issue_category,
        status="analyzed",
        readiness_score=result["readiness_score"],
        coverage_result=result["coverage_result"],
        coverage_details=result["coverage_details"],
        missing_documents=json.dumps(result["missing_documents"]),
        agent_analysis=json.dumps({
            "exclusion_flags": result["exclusion_flags"],
            "repair_vs_replace": result.get("repair_vs_replace"),
            "cost_of_delay": result.get("cost_of_delay"),
            "financial_impact": result.get("financial_impact"),
            "warranty_dna": result["warranty_dna"],
            "priority_actions": result.get("priority_actions", []),
            "next_steps": result.get("next_steps", []),
            "trace": result.get("trace", []),
        }),
        repair_estimate=result.get("repair_estimate", 0),
        service_draft=result.get("service_draft", ""),
    )
    db.add(claim)
    db.commit()
    db.refresh(claim)
    return ClaimOut.model_validate(claim)


@router.post("/sos")
def sos_mode(
    data: SOSRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == data.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    result = run_langgraph_agent(
        product_data=_product_dict(product),
        warranties=_warranty_dicts(product.warranties),
        documents=_doc_dicts(product.documents),
        query=data.problem,
        category=product.category,
    )

    covered_text = {
        "likely_covered": "YES — Likely covered under warranty",
        "not_covered": "NO — Warranty expired or not applicable",
        "partially_covered": "PARTIAL — Possible exclusion, verify with service centre",
        "unknown": "UNKNOWN — Not enough information",
    }

    return {
        "sos": True,
        "product": f"{product.brand} {product.model} ({product.name})",
        "covered": covered_text.get(result["coverage_result"], "UNKNOWN"),
        "documents_ready": len(result["missing_documents"]) == 0,
        "missing_documents": result["missing_documents"],
        "readiness_score": result["readiness_score"],
        "quick_steps": result.get("next_steps", [])[:3],
        "service_draft": result.get("service_draft", ""),
        "repair_estimate": f"₹{result.get('repair_estimate', 0):,.0f}",
        "trace": result.get("trace", []),
    }


@router.get("/claims/{product_id}", response_model=list[ClaimOut])
def list_claims(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    claims = db.query(Claim).filter(Claim.product_id == product_id).order_by(Claim.created_at.desc()).all()
    return [ClaimOut.model_validate(c) for c in claims]


@router.post("/service-event")
def add_service_event(
    data: ServiceEventCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == data.product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    event = ServiceEvent(**data.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return {"ok": True, "id": event.id}


@router.get("/service-history/{product_id}")
def service_history(
    product_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id, Product.user_id == user.id
    ).first()
    if not product:
        raise HTTPException(404, "Product not found")

    events = db.query(ServiceEvent).filter(
        ServiceEvent.product_id == product_id
    ).order_by(ServiceEvent.event_date.desc()).all()

    return [
        {
            "id": e.id, "event_type": e.event_type, "description": e.description,
            "service_centre": e.service_centre, "cost": e.cost,
            "event_date": str(e.event_date) if e.event_date else None,
        }
        for e in events
    ]
