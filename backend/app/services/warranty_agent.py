import json
from datetime import date, timedelta
from dataclasses import dataclass


@dataclass
class AgentResult:
    readiness_score: float
    coverage_result: str
    coverage_details: str
    missing_documents: list[str]
    exclusion_flags: list[str]
    repair_vs_replace: str
    repair_estimate: float
    cost_of_delay: str
    service_draft: str
    document_freshness: dict
    warranty_dna: dict
    next_steps: list[str]


REQUIRED_DOCS = {
    "claim": ["invoice", "warranty_card"],
    "extended": ["invoice", "warranty_card", "extended_warranty"],
    "service": ["invoice", "warranty_card", "service_receipt"],
}

CATEGORY_REPAIR_COSTS = {
    "Electronics": {"low": 500, "mid": 3000, "high": 8000},
    "Appliances": {"low": 800, "mid": 4000, "high": 12000},
    "Mobile": {"low": 1000, "mid": 5000, "high": 15000},
    "Laptop": {"low": 2000, "mid": 8000, "high": 25000},
    "AC": {"low": 1500, "mid": 5000, "high": 15000},
    "Refrigerator": {"low": 1000, "mid": 4000, "high": 12000},
    "Washing Machine": {"low": 1000, "mid": 3500, "high": 10000},
    "TV": {"low": 2000, "mid": 6000, "high": 20000},
}

EXCLUSION_PATTERNS = {
    "physical damage": "Physical/accidental damage is typically excluded.",
    "water damage": "Water or liquid damage is usually not covered.",
    "unauthorized": "Repairs by unauthorized centres void warranty.",
    "consumable": "Consumable parts (filters, bulbs, batteries) are excluded.",
    "battery": "Battery degradation beyond a threshold may not be covered.",
    "accessories": "Accessories and add-ons are often excluded.",
    "commercial use": "Products used commercially may lose consumer warranty.",
    "software": "Software issues are generally not covered under hardware warranty.",
    "cosmetic": "Cosmetic damage (scratches, dents) is excluded.",
    "negligence": "Damage due to negligence or misuse is not covered.",
}


def run_warranty_agent(
    product_data: dict,
    warranties: list[dict],
    documents: list[dict],
    issue: str,
    category: str = "general",
) -> AgentResult:

    # --- Node 1: Check warranty status ---
    today = date.today()
    active_warranty = None
    best_end = None

    for w in warranties:
        end = w.get("end_date")
        if isinstance(end, str):
            from dateutil.parser import parse
            end = parse(end).date()
        if end and end >= today:
            if best_end is None or end > best_end:
                best_end = end
                active_warranty = w

    warranty_active = active_warranty is not None
    days_left = (best_end - today).days if best_end else 0

    # --- Node 2: Check coverage & exclusions ---
    issue_lower = issue.lower()
    exclusion_flags = []
    coverage_result = "unknown"
    coverage_details = ""

    if not warranty_active:
        coverage_result = "not_covered"
        coverage_details = "Warranty has expired. No active warranty found for this product."
    else:
        terms = (active_warranty.get("terms_text", "") + " " + active_warranty.get("coverage_summary", "")).lower()
        exclusions_text = (active_warranty.get("exclusions", "")).lower()

        for pattern, desc in EXCLUSION_PATTERNS.items():
            if pattern in issue_lower or pattern in exclusions_text:
                exclusion_flags.append(desc)

        if exclusion_flags:
            coverage_result = "unclear"
            coverage_details = (
                f"Your issue may involve excluded categories. "
                f"Flags: {'; '.join(exclusion_flags)}. "
                f"Review your warranty terms carefully or contact the service centre for confirmation."
            )
        else:
            coverage_result = "likely_covered"
            coverage_details = (
                f"Based on the warranty terms, your issue appears to be covered. "
                f"Warranty is active with {days_left} days remaining. "
                f"Provider: {active_warranty.get('provider', 'Unknown')}."
            )

    # --- Node 3: Check documents completeness ---
    doc_types_present = {d.get("doc_type", "") for d in documents}
    required = REQUIRED_DOCS.get("claim", ["invoice", "warranty_card"])
    missing = [r for r in required if r not in doc_types_present]

    service_history = [d for d in documents if d.get("doc_type") == "service_receipt"]
    if len(service_history) > 0 and "service_receipt" not in doc_types_present:
        pass

    # --- Node 4: Document freshness ---
    doc_freshness = {}
    for d in documents:
        score = d.get("freshness_score", 100)
        name = d.get("file_name", d.get("doc_type", "unknown"))
        if score < 50:
            doc_freshness[name] = {"score": score, "note": "Poor quality — consider re-scanning"}
        elif score < 70:
            doc_freshness[name] = {"score": score, "note": "Acceptable but could be clearer"}
        else:
            doc_freshness[name] = {"score": score, "note": "Good quality"}

    # --- Node 5: Readiness score ---
    score = 0.0

    if warranty_active:
        score += 30
    if coverage_result == "likely_covered":
        score += 25
    elif coverage_result == "unclear":
        score += 10

    doc_score = max(0, (len(required) - len(missing)) / max(len(required), 1)) * 25
    score += doc_score

    if product_data.get("serial_number"):
        score += 5
    if product_data.get("purchase_date"):
        score += 5
    if product_data.get("purchase_price"):
        score += 5

    avg_freshness = sum(d.get("freshness_score", 50) for d in documents) / max(len(documents), 1)
    score += min(5, avg_freshness / 20)

    score = min(100, max(0, score))

    # --- Node 6: Repair vs replace ---
    cat = product_data.get("category", "Electronics")
    costs = CATEGORY_REPAIR_COSTS.get(cat, CATEGORY_REPAIR_COSTS["Electronics"])
    repair_est = costs["mid"]

    purchase_price = product_data.get("purchase_price", 0)
    purchase_date = product_data.get("purchase_date")
    age_months = 0
    if purchase_date:
        if isinstance(purchase_date, str):
            from dateutil.parser import parse
            purchase_date = parse(purchase_date).date()
        age_months = max(0, (today - purchase_date).days // 30)

    repair_vs_replace = "repair"
    if purchase_price > 0:
        ratio = repair_est / purchase_price
        if ratio > 0.5 and age_months > 24:
            repair_vs_replace = "replace"
        elif ratio > 0.4:
            repair_vs_replace = "evaluate"

    # --- Node 7: Cost of delay ---
    if warranty_active and days_left <= 30:
        daily_value = purchase_price / max(days_left, 1)
        cost_of_delay = f"You lose approximately ₹{daily_value:.0f} of warranty value each day. Act within {days_left} days."
    elif warranty_active:
        cost_of_delay = f"Warranty active for {days_left} more days. No urgency but don't wait too long."
    else:
        cost_of_delay = "Warranty expired. Any repair will be out-of-pocket."

    # --- Node 8: Warranty DNA ---
    warranty_dna = {
        "manufacturing_defect": 90 if warranty_active else 0,
        "electrical_failure": 85 if warranty_active else 0,
        "physical_damage": 10,
        "water_damage": 5,
        "wear_and_tear": 20 if warranty_active and days_left > 180 else 5,
        "accessories": 15,
        "software": 10,
        "consumables": 5,
    }

    if active_warranty:
        cov = active_warranty.get("coverage_summary", "").lower()
        if "compressor" in cov:
            warranty_dna["manufacturing_defect"] = 95
        if "physical" in active_warranty.get("exclusions", "").lower():
            warranty_dna["physical_damage"] = 0

    # --- Node 9: Service draft ---
    service_draft = ""
    if coverage_result in ("likely_covered", "unclear") and score >= 40:
        service_draft = (
            f"Subject: Warranty Service Request — {product_data.get('brand', '')} {product_data.get('model', '')}\n\n"
            f"Dear Service Team,\n\n"
            f"I am writing to request warranty service for my {product_data.get('name', 'product')}.\n\n"
            f"Product: {product_data.get('brand', '')} {product_data.get('model', '')}\n"
            f"Serial Number: {product_data.get('serial_number', 'N/A')}\n"
            f"Purchase Date: {product_data.get('purchase_date', 'N/A')}\n"
            f"Warranty Valid Until: {best_end or 'N/A'}\n\n"
            f"Issue: {issue}\n\n"
            f"I have the following documents ready: {', '.join(doc_types_present) or 'None'}.\n\n"
            f"Please let me know the next steps for getting this resolved under warranty.\n\n"
            f"Thank you."
        )

    # --- Node 10: Next steps ---
    next_steps = []
    if missing:
        next_steps.append(f"Upload missing documents: {', '.join(missing)}")
    if not warranty_active:
        next_steps.append("Check if extended warranty or credit card warranty applies")
    if coverage_result == "unclear":
        next_steps.append("Contact service centre to confirm coverage for your specific issue")
    if coverage_result == "likely_covered":
        next_steps.append("Contact authorised service centre with your documents")
    if repair_vs_replace == "replace":
        next_steps.append("Consider replacement — repair cost may exceed product value")
    if score < 50:
        next_steps.append("Improve claim readiness by uploading all required documents")
    if any(f["score"] < 50 for f in doc_freshness.values()):
        next_steps.append("Re-scan low-quality documents for better readability")
    if not next_steps:
        next_steps.append("Your claim pack looks ready. Proceed to service centre.")

    return AgentResult(
        readiness_score=round(score, 1),
        coverage_result=coverage_result,
        coverage_details=coverage_details,
        missing_documents=missing,
        exclusion_flags=exclusion_flags,
        repair_vs_replace=repair_vs_replace,
        repair_estimate=repair_est,
        cost_of_delay=cost_of_delay,
        service_draft=service_draft,
        document_freshness=doc_freshness,
        warranty_dna=warranty_dna,
        next_steps=next_steps,
    )
