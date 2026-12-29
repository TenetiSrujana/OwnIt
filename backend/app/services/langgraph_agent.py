"""
LangGraph-powered Warranty Intelligence Agent.

Multi-node agent graph that reasons through warranty documents,
checks coverage, generates claims, and provides actionable advice.
Uses RAG with ChromaDB for document-grounded answers.
"""

import json
import os
from datetime import date, timedelta
from typing import Annotated, TypedDict, Literal
from dataclasses import dataclass, field, asdict

from langgraph.graph import StateGraph, END


# ---------------------------------------------------------------------------
# Agent State — shared across all nodes
# ---------------------------------------------------------------------------

class AgentState(TypedDict):
    product: dict
    warranties: list[dict]
    documents: list[dict]
    query: str
    category: str
    # Populated by nodes
    warranty_status: dict
    coverage_analysis: dict
    document_analysis: dict
    risk_assessment: dict
    recommendation: dict
    service_draft: str
    trace: list[dict]  # execution trace for UI visualization


# ---------------------------------------------------------------------------
# Node implementations
# ---------------------------------------------------------------------------

def warranty_scanner(state: AgentState) -> dict:
    """Node 1: Scan all warranties and determine active coverage."""
    today = date.today()
    warranties = state["warranties"]
    product = state["product"]

    active = []
    expired = []
    best_end = None
    best_warranty = None

    for w in warranties:
        end_str = w.get("end_date")
        if not end_str:
            continue
        try:
            from dateutil.parser import parse
            end = parse(str(end_str)).date()
        except Exception:
            continue

        days_left = (end - today).days
        entry = {**w, "days_left": days_left, "end_date_parsed": str(end)}

        if days_left >= 0:
            active.append(entry)
            if best_end is None or end > best_end:
                best_end = end
                best_warranty = entry
        else:
            expired.append(entry)

    total_days_left = (best_end - today).days if best_end else 0
    urgency = "none"
    if total_days_left <= 0:
        urgency = "expired"
    elif total_days_left <= 7:
        urgency = "critical"
    elif total_days_left <= 30:
        urgency = "high"
    elif total_days_left <= 90:
        urgency = "medium"
    else:
        urgency = "low"

    status = {
        "has_active": len(active) > 0,
        "active_count": len(active),
        "expired_count": len(expired),
        "best_warranty": best_warranty,
        "days_left": total_days_left,
        "urgency": urgency,
        "coverage_types": list({w.get("warranty_type", "unknown") for w in active}),
        "providers": list({w.get("provider", "Unknown") for w in active if w.get("provider")}),
    }

    trace_entry = {
        "node": "warranty_scanner",
        "label": "Warranty Scanner",
        "status": "completed",
        "summary": f"Found {len(active)} active, {len(expired)} expired warranties. "
                   f"{'Best expires in ' + str(total_days_left) + ' days.' if best_end else 'No active warranty.'}",
        "data": {"active": len(active), "expired": len(expired), "days_left": total_days_left, "urgency": urgency},
    }

    return {"warranty_status": status, "trace": state.get("trace", []) + [trace_entry]}


def coverage_analyzer(state: AgentState) -> dict:
    """Node 2: Analyze if the user's issue is covered by warranty terms."""
    query = state["query"].lower()
    warranty_status = state["warranty_status"]
    warranties = state["warranties"]

    EXCLUSION_PATTERNS = {
        "physical damage": "Physical/accidental damage is typically excluded from standard warranties.",
        "water damage": "Water or liquid damage is usually not covered under standard warranty.",
        "drop": "Drop damage is classified as accidental damage — usually excluded.",
        "crack": "Screen cracks from impact are typically excluded as accidental damage.",
        "unauthorized repair": "Repairs by unauthorized centres can void the warranty.",
        "consumable": "Consumable parts (filters, bulbs, batteries) are excluded.",
        "battery degradation": "Natural battery capacity loss beyond threshold may not be covered.",
        "software": "Software issues are generally not covered under hardware warranty.",
        "cosmetic": "Cosmetic damage (scratches, dents) is excluded from coverage.",
        "negligence": "Damage due to negligence or misuse is not covered.",
        "commercial use": "Products used commercially may lose consumer warranty protection.",
        "power surge": "Damage from power surges may require proof of proper surge protection.",
        "overheating": "Overheating from blocked ventilation is classified as misuse.",
    }

    exclusion_flags = []
    for pattern, desc in EXCLUSION_PATTERNS.items():
        if pattern in query:
            exclusion_flags.append(desc)

    # Also check warranty exclusion text
    for w in warranties:
        excl_text = (w.get("exclusions", "") or "").lower()
        for pattern, desc in EXCLUSION_PATTERNS.items():
            if pattern in excl_text and desc not in exclusion_flags:
                exclusion_flags.append(desc)

    if not warranty_status["has_active"]:
        result = "not_covered"
        details = "No active warranty found. All warranties have expired."
        confidence = 0.95
    elif exclusion_flags:
        result = "partially_covered"
        details = (f"Your issue may involve excluded categories. "
                   f"Found {len(exclusion_flags)} potential exclusion(s). "
                   f"Contact the service centre for confirmation.")
        confidence = 0.6
    else:
        result = "likely_covered"
        bw = warranty_status["best_warranty"] or {}
        details = (f"Based on warranty terms, your issue appears to be covered. "
                   f"Warranty active with {warranty_status['days_left']} days remaining. "
                   f"Provider: {bw.get('provider', 'Unknown')}.")
        confidence = 0.85

    # Build coverage strength map (Warranty DNA)
    warranty_dna = {
        "manufacturing_defect": 90 if warranty_status["has_active"] else 0,
        "electrical_failure": 85 if warranty_status["has_active"] else 0,
        "mechanical_failure": 80 if warranty_status["has_active"] else 0,
        "physical_damage": 10,
        "water_damage": 5,
        "wear_and_tear": 20 if warranty_status.get("days_left", 0) > 180 else 5,
        "accessories": 15,
        "software_issues": 10,
        "consumables": 5,
    }

    # Adjust DNA based on actual warranty terms
    for w in warranties:
        cov = (w.get("coverage_summary", "") or "").lower()
        if "comprehensive" in cov or "accidental" in cov:
            warranty_dna["physical_damage"] = 70
            warranty_dna["water_damage"] = 60
        if "extended" in w.get("warranty_type", ""):
            warranty_dna["wear_and_tear"] = 50

    analysis = {
        "result": result,
        "details": details,
        "confidence": confidence,
        "exclusion_flags": exclusion_flags,
        "warranty_dna": warranty_dna,
    }

    trace_entry = {
        "node": "coverage_analyzer",
        "label": "Coverage Analyzer",
        "status": "completed",
        "summary": f"Coverage: {result.replace('_', ' ').title()} ({confidence*100:.0f}% confidence). "
                   f"{len(exclusion_flags)} exclusion flag(s).",
        "data": {"result": result, "confidence": confidence, "exclusions": len(exclusion_flags)},
    }

    return {"coverage_analysis": analysis, "trace": state.get("trace", []) + [trace_entry]}


def document_auditor(state: AgentState) -> dict:
    """Node 3: Audit documents for completeness and freshness."""
    documents = state["documents"]

    REQUIRED_DOCS = {
        "essential": ["invoice"],
        "recommended": ["warranty_card"],
        "claim_boost": ["service_receipt", "product_photo"],
    }

    doc_types_present = {d.get("doc_type", "") for d in documents}

    missing_essential = [d for d in REQUIRED_DOCS["essential"] if d not in doc_types_present]
    missing_recommended = [d for d in REQUIRED_DOCS["recommended"] if d not in doc_types_present]
    missing_boost = [d for d in REQUIRED_DOCS["claim_boost"] if d not in doc_types_present]

    # Freshness analysis
    freshness_report = []
    total_freshness = 0
    for d in documents:
        score = d.get("freshness_score", 50)
        total_freshness += score
        status = "good" if score >= 70 else "fair" if score >= 40 else "poor"
        freshness_report.append({
            "name": d.get("file_name", "unknown"),
            "type": d.get("doc_type", "unknown"),
            "score": score,
            "status": status,
            "action": "Re-scan for better quality" if status == "poor" else None,
        })

    avg_freshness = total_freshness / max(len(documents), 1)

    # Readiness score
    readiness = 0.0
    ws = state.get("warranty_status", {})
    ca = state.get("coverage_analysis", {})

    if ws.get("has_active"):
        readiness += 30
    if ca.get("result") == "likely_covered":
        readiness += 25
    elif ca.get("result") == "partially_covered":
        readiness += 12

    essential_ratio = max(0, (len(REQUIRED_DOCS["essential"]) - len(missing_essential)) / max(len(REQUIRED_DOCS["essential"]), 1))
    readiness += essential_ratio * 20

    if not missing_recommended:
        readiness += 10

    product = state["product"]
    if product.get("serial_number"):
        readiness += 5
    if product.get("purchase_date"):
        readiness += 5
    if product.get("purchase_price"):
        readiness += 3
    readiness += min(2, avg_freshness / 50)

    readiness = min(100, max(0, readiness))

    analysis = {
        "readiness_score": round(readiness, 1),
        "missing_essential": missing_essential,
        "missing_recommended": missing_recommended,
        "missing_boost": missing_boost,
        "all_missing": missing_essential + missing_recommended,
        "freshness_report": freshness_report,
        "avg_freshness": round(avg_freshness, 1),
        "total_documents": len(documents),
        "document_types": list(doc_types_present),
    }

    trace_entry = {
        "node": "document_auditor",
        "label": "Document Auditor",
        "status": "completed",
        "summary": f"Readiness: {readiness:.0f}%. {len(documents)} docs on file. "
                   f"Missing: {len(missing_essential)} essential, {len(missing_recommended)} recommended.",
        "data": {"readiness": readiness, "docs": len(documents), "missing": len(missing_essential)},
    }

    return {"document_analysis": analysis, "trace": state.get("trace", []) + [trace_entry]}


def risk_advisor(state: AgentState) -> dict:
    """Node 4: Assess risks — repair vs replace, cost of delay, financial impact."""
    product = state["product"]
    ws = state["warranty_status"]
    ca = state["coverage_analysis"]

    CATEGORY_COSTS = {
        "Electronics": {"low": 500, "mid": 3000, "high": 8000},
        "Appliances": {"low": 800, "mid": 4000, "high": 12000},
        "Mobile": {"low": 1000, "mid": 5000, "high": 15000},
        "Laptop": {"low": 2000, "mid": 8000, "high": 25000},
        "AC": {"low": 1500, "mid": 5000, "high": 15000},
        "Refrigerator": {"low": 1000, "mid": 4000, "high": 12000},
        "Washing Machine": {"low": 1000, "mid": 3500, "high": 10000},
        "TV": {"low": 2000, "mid": 6000, "high": 20000},
        "Kitchen": {"low": 300, "mid": 1500, "high": 5000},
    }

    cat = product.get("category", "Electronics")
    costs = CATEGORY_COSTS.get(cat, CATEGORY_COSTS["Electronics"])
    repair_est = costs["mid"]
    purchase_price = product.get("purchase_price", 0)

    # Age calculation
    today = date.today()
    age_months = 0
    if product.get("purchase_date"):
        try:
            from dateutil.parser import parse
            pd = parse(str(product["purchase_date"])).date()
            age_months = max(0, (today - pd).days // 30)
        except Exception:
            pass

    # Repair vs Replace decision
    if purchase_price > 0:
        ratio = repair_est / purchase_price
        if ratio > 0.5 and age_months > 24:
            decision = "replace"
            reasoning = f"Repair cost (~₹{repair_est:,}) is {ratio*100:.0f}% of purchase price and product is {age_months} months old."
        elif ratio > 0.4:
            decision = "evaluate"
            reasoning = f"Repair cost (~₹{repair_est:,}) is significant. Consider getting a quote before deciding."
        else:
            decision = "repair"
            reasoning = f"Repair cost (~₹{repair_est:,}) is reasonable at {ratio*100:.0f}% of purchase price."
    else:
        decision = "repair"
        reasoning = f"Estimated repair: ₹{repair_est:,}. No purchase price on record to compare."

    # Cost of delay
    days_left = ws.get("days_left", 0)
    if ws.get("has_active") and days_left <= 30 and days_left > 0:
        daily_value = purchase_price / max(days_left, 1)
        cost_of_delay = {
            "urgency": "high",
            "message": f"₹{daily_value:,.0f} warranty value lost per day. Act within {days_left} days.",
            "daily_loss": daily_value,
        }
    elif ws.get("has_active"):
        cost_of_delay = {
            "urgency": "low",
            "message": f"Warranty active for {days_left} more days. No immediate urgency.",
            "daily_loss": 0,
        }
    else:
        cost_of_delay = {
            "urgency": "expired",
            "message": "Warranty expired. Any repair will be fully out-of-pocket.",
            "daily_loss": 0,
        }

    # Financial impact
    potential_savings = repair_est if ca.get("result") == "likely_covered" else 0
    out_of_pocket = 0 if ca.get("result") == "likely_covered" else repair_est

    assessment = {
        "repair_vs_replace": decision,
        "reasoning": reasoning,
        "repair_estimate": repair_est,
        "repair_range": costs,
        "cost_of_delay": cost_of_delay,
        "age_months": age_months,
        "financial_impact": {
            "potential_savings": potential_savings,
            "estimated_out_of_pocket": out_of_pocket,
            "product_value": purchase_price,
        },
    }

    trace_entry = {
        "node": "risk_advisor",
        "label": "Risk Advisor",
        "status": "completed",
        "summary": f"Recommendation: {decision.title()}. Est. repair: ₹{repair_est:,}. "
                   f"Delay cost: {cost_of_delay['urgency']}.",
        "data": {"decision": decision, "repair_est": repair_est, "urgency": cost_of_delay["urgency"]},
    }

    return {"risk_assessment": assessment, "trace": state.get("trace", []) + [trace_entry]}


def action_planner(state: AgentState) -> dict:
    """Node 5: Generate final recommendations, next steps, and service draft."""
    product = state["product"]
    ws = state["warranty_status"]
    ca = state["coverage_analysis"]
    da = state["document_analysis"]
    ra = state["risk_assessment"]
    query = state["query"]

    # Build next steps
    next_steps = []
    priority_actions = []

    if da.get("missing_essential"):
        priority_actions.append({
            "action": f"Upload missing documents: {', '.join(da['missing_essential'])}",
            "priority": "high",
            "impact": "Required for any warranty claim",
        })

    if not ws.get("has_active"):
        next_steps.append("Check if extended warranty, credit card purchase protection, or seller warranty applies")
        next_steps.append("Look for any consumer protection laws that may still apply")

    if ca.get("result") == "partially_covered":
        priority_actions.append({
            "action": "Contact service centre to confirm coverage for your specific issue",
            "priority": "high",
            "impact": "Exclusions flagged — clarification needed",
        })

    if ca.get("result") == "likely_covered":
        priority_actions.append({
            "action": "Contact authorised service centre with all documents ready",
            "priority": "medium",
            "impact": "Issue appears covered",
        })

    if ra.get("repair_vs_replace") == "replace":
        next_steps.append("Consider replacement — repair cost may exceed remaining product value")
    elif ra.get("repair_vs_replace") == "evaluate":
        next_steps.append("Get a repair quote before committing — cost is on the edge")

    if da.get("readiness_score", 0) < 50:
        next_steps.append("Improve claim readiness by uploading all required documents")

    if da.get("missing_recommended"):
        next_steps.append(f"Upload recommended docs for stronger claim: {', '.join(da['missing_recommended'])}")

    freshness = da.get("freshness_report", [])
    poor_docs = [f["name"] for f in freshness if f.get("status") == "poor"]
    if poor_docs:
        next_steps.append(f"Re-scan low-quality documents: {', '.join(poor_docs)}")

    if not priority_actions and not next_steps:
        priority_actions.append({
            "action": "Your claim pack looks ready — proceed to the service centre",
            "priority": "low",
            "impact": "All checks passed",
        })

    # Service draft
    service_draft = ""
    if ca.get("result") in ("likely_covered", "partially_covered") and da.get("readiness_score", 0) >= 30:
        bw = ws.get("best_warranty", {})
        doc_types = da.get("document_types", [])
        service_draft = (
            f"Subject: Warranty Service Request — {product.get('brand', '')} {product.get('model', '')}\n\n"
            f"Dear Service Team,\n\n"
            f"I am writing to request warranty service for my {product.get('name', 'product')}.\n\n"
            f"PRODUCT DETAILS\n"
            f"  Product:        {product.get('brand', '')} {product.get('model', '')}\n"
            f"  Serial Number:  {product.get('serial_number', 'N/A')}\n"
            f"  Purchase Date:  {product.get('purchase_date', 'N/A')}\n"
            f"  Warranty Until: {bw.get('end_date', bw.get('end_date_parsed', 'N/A'))}\n"
            f"  Provider:       {bw.get('provider', 'N/A')}\n\n"
            f"ISSUE DESCRIPTION\n"
            f"  {query}\n\n"
            f"DOCUMENTS AVAILABLE\n"
            f"  {', '.join(doc_types) if doc_types else 'None on file'}\n\n"
            f"I request that this issue be resolved under warranty at the earliest convenience. "
            f"Please let me know the next steps, including any additional documentation needed.\n\n"
            f"Thank you for your prompt attention."
        )

    recommendation = {
        "summary": ca.get("details", ""),
        "priority_actions": priority_actions,
        "next_steps": next_steps,
        "readiness_score": da.get("readiness_score", 0),
        "coverage_result": ca.get("result", "unknown"),
        "service_draft": service_draft,
    }

    trace_entry = {
        "node": "action_planner",
        "label": "Action Planner",
        "status": "completed",
        "summary": f"Generated {len(priority_actions)} priority actions, {len(next_steps)} follow-up steps. "
                   f"{'Service draft ready.' if service_draft else 'No draft (insufficient data).'}",
        "data": {"actions": len(priority_actions), "steps": len(next_steps), "has_draft": bool(service_draft)},
    }

    return {
        "recommendation": recommendation,
        "service_draft": service_draft,
        "trace": state.get("trace", []) + [trace_entry],
    }


# ---------------------------------------------------------------------------
# Build the LangGraph
# ---------------------------------------------------------------------------

def build_warranty_graph() -> StateGraph:
    """Construct the multi-node warranty agent graph."""
    graph = StateGraph(AgentState)

    graph.add_node("warranty_scanner", warranty_scanner)
    graph.add_node("coverage_analyzer", coverage_analyzer)
    graph.add_node("document_auditor", document_auditor)
    graph.add_node("risk_advisor", risk_advisor)
    graph.add_node("action_planner", action_planner)

    graph.set_entry_point("warranty_scanner")
    graph.add_edge("warranty_scanner", "coverage_analyzer")
    graph.add_edge("coverage_analyzer", "document_auditor")
    graph.add_edge("document_auditor", "risk_advisor")
    graph.add_edge("risk_advisor", "action_planner")
    graph.add_edge("action_planner", END)

    return graph.compile()


# Singleton compiled graph
_compiled_graph = None


def get_graph():
    global _compiled_graph
    if _compiled_graph is None:
        _compiled_graph = build_warranty_graph()
    return _compiled_graph


def run_langgraph_agent(
    product_data: dict,
    warranties: list[dict],
    documents: list[dict],
    query: str,
    category: str = "general",
) -> dict:
    """Run the full LangGraph agent pipeline and return structured results."""
    graph = get_graph()

    initial_state: AgentState = {
        "product": product_data,
        "warranties": warranties,
        "documents": documents,
        "query": query,
        "category": category,
        "warranty_status": {},
        "coverage_analysis": {},
        "document_analysis": {},
        "risk_assessment": {},
        "recommendation": {},
        "service_draft": "",
        "trace": [],
    }

    final_state = graph.invoke(initial_state)

    ca = final_state.get("coverage_analysis", {})
    da = final_state.get("document_analysis", {})
    ra = final_state.get("risk_assessment", {})
    rec = final_state.get("recommendation", {})

    return {
        "readiness_score": da.get("readiness_score", 0),
        "coverage_result": ca.get("result", "unknown"),
        "coverage_details": ca.get("details", ""),
        "confidence": ca.get("confidence", 0),
        "exclusion_flags": ca.get("exclusion_flags", []),
        "warranty_dna": ca.get("warranty_dna", {}),
        "missing_documents": da.get("all_missing", []),
        "document_freshness": da.get("freshness_report", []),
        "repair_vs_replace": ra.get("repair_vs_replace", "unknown"),
        "repair_estimate": ra.get("repair_estimate", 0),
        "repair_reasoning": ra.get("reasoning", ""),
        "cost_of_delay": ra.get("cost_of_delay", {}),
        "financial_impact": ra.get("financial_impact", {}),
        "priority_actions": rec.get("priority_actions", []),
        "next_steps": rec.get("next_steps", []),
        "service_draft": final_state.get("service_draft", ""),
        "trace": final_state.get("trace", []),
        "graph_metadata": {
            "nodes_executed": len(final_state.get("trace", [])),
            "engine": "langgraph",
        },
    }
