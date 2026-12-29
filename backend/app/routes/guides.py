from fastapi import APIRouter

router = APIRouter(prefix="/api/guides", tags=["guides"])

UPLOAD_GUIDES = {
    "Mobile": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card"],
        "recommended": ["IMEI Screenshot", "Box Serial Number Photo"],
        "optional": ["Extended Warranty Certificate", "Insurance Policy"],
        "tips": [
            "The IMEI number is on the box and in Settings > About Phone",
            "Keep the original bill — photocopies are often rejected",
            "Take a photo of the box barcode before discarding it",
        ],
        "scam_questions": [
            "Does the warranty cover accidental damage or only manufacturing defects?",
            "Is there a separate warranty for the battery and display?",
            "What is the process if the authorized centre is unavailable in your city?",
            "Are software issues covered under warranty?",
            "Is there a deductible/service charge for warranty repairs?",
        ],
    },
    "Laptop": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card"],
        "recommended": ["Serial Number Photo (bottom panel)", "Software License Keys"],
        "optional": ["Extended Warranty Certificate", "Accidental Damage Protection"],
        "tips": [
            "Serial number is on the bottom panel sticker — photograph it now",
            "Save all software license keys (Office, antivirus) separately",
            "Note down the exact model number from the box",
        ],
        "scam_questions": [
            "Does the warranty cover battery degradation below a threshold?",
            "Are keyboard and trackpad considered 'wear and tear' items?",
            "What happens if the hinge breaks — is that accidental or manufacturing?",
            "Is onsite warranty available or do you need to ship the laptop?",
            "What is the turnaround time for warranty repairs?",
        ],
    },
    "Electronics": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card"],
        "recommended": ["Serial Number Photo", "Product Box Photo"],
        "optional": ["Extended Warranty", "AMC Agreement"],
        "tips": [
            "Keep the original packaging for the warranty period",
            "Register the product on the manufacturer's website for faster claims",
            "Save the seller's contact information",
        ],
        "scam_questions": [
            "Does the warranty cover electrical surge damage?",
            "Is there a difference between in-warranty and out-of-warranty repair costs?",
            "Can you get a replacement if the product has recurring issues?",
            "What documentation is needed for a warranty claim?",
            "Is there a limit on the number of warranty repairs?",
        ],
    },
    "Appliances": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card", "Installation Receipt"],
        "recommended": ["Serial/Model Number Photo", "AMC Contract"],
        "optional": ["Extended Warranty", "Stabilizer Warranty (if bundled)"],
        "tips": [
            "Get the installation done by authorized personnel — DIY may void warranty",
            "Many appliances have separate compressor/motor warranties (5-10 years)",
            "Keep the installation receipt — it proves professional installation",
        ],
        "scam_questions": [
            "Is the compressor/motor warranty separate from the product warranty?",
            "Does unauthorized installation void the warranty?",
            "Are gas refills covered under AC warranty?",
            "What constitutes 'improper use' that voids warranty?",
            "Is voltage fluctuation damage covered?",
        ],
    },
    "AC": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card", "Installation Certificate"],
        "recommended": ["Serial Number Photo", "Gas Refill Records"],
        "optional": ["AMC Contract", "Extended Warranty"],
        "tips": [
            "AC compressor usually has a longer warranty (5-10 years) — verify this",
            "Keep records of all gas refills and servicing",
            "Only use authorized installers to maintain warranty",
        ],
        "scam_questions": [
            "Is gas leakage covered under warranty?",
            "What is the compressor warranty period separately?",
            "Does using a non-authorized technician void warranty?",
            "Are PCB repairs covered or treated as external damage?",
            "Is there a mandatory annual service requirement to keep warranty valid?",
        ],
    },
    "Refrigerator": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card"],
        "recommended": ["Serial Number Photo", "Installation Receipt"],
        "optional": ["Extended Warranty", "AMC Contract"],
        "tips": [
            "Compressor warranty is usually 10 years — confirm and note it",
            "Don't discard the product box during the initial warranty period",
            "Get the stabilizer recommendation from the manual",
        ],
        "scam_questions": [
            "Is the compressor warranty 10 years? What does it specifically cover?",
            "Does the warranty cover thermostat and cooling issues?",
            "What if the fridge stops cooling after 2 years — is that covered?",
            "Is food spoilage due to malfunction compensated?",
            "What is the replacement policy for repeat failures?",
        ],
    },
    "Washing Machine": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card", "Installation Receipt"],
        "recommended": ["Serial Number Photo", "Water Quality Report (if required)"],
        "optional": ["Extended Warranty", "AMC Contract"],
        "tips": [
            "Motor warranty is often longer than product warranty — confirm",
            "Hard water can cause issues — check if water quality voids warranty",
            "Keep all service visit records",
        ],
        "scam_questions": [
            "Is the motor/drum warranty separate and longer?",
            "Does hard water damage void the warranty?",
            "Are rubber seals and gaskets considered wear-and-tear?",
            "What if the machine causes water leakage damage to the floor?",
            "Is noise/vibration covered as a warranty issue?",
        ],
    },
    "TV": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card"],
        "recommended": ["Serial Number Photo", "Panel Warranty Details"],
        "optional": ["Extended Warranty", "Wall Mount Installation Receipt"],
        "tips": [
            "LED/OLED panel warranty may be separate — verify",
            "Get wall mounting done by authorized personnel",
            "Register on the manufacturer's portal for extended coverage",
        ],
        "scam_questions": [
            "Is the panel warranty separate from the product warranty?",
            "Does burn-in on OLED qualify as a warranty issue?",
            "What if dead pixels appear after 6 months?",
            "Is wall mounting damage covered?",
            "What is the panel replacement policy?",
        ],
    },
    "Kitchen": {
        "essential": ["Purchase Invoice/Bill", "Warranty Card"],
        "recommended": ["Serial Number Photo"],
        "optional": ["Extended Warranty"],
        "tips": [
            "Small kitchen appliances often have short warranties (1-2 years)",
            "Keep the bill in a waterproof sleeve near the kitchen",
            "Register on manufacturer website for coverage tracking",
        ],
        "scam_questions": [
            "Are heating elements considered consumable/wear parts?",
            "Does the warranty cover motor burnout?",
            "What if the product stops working due to voltage fluctuation?",
            "Is the warranty valid if purchased from an unauthorized dealer?",
            "Can you get a replacement within the first 15 days if defective?",
        ],
    },
}

DEFAULT_GUIDE = {
    "essential": ["Purchase Invoice/Bill", "Warranty Card"],
    "recommended": ["Serial Number Photo", "Product Photo"],
    "optional": ["Extended Warranty Certificate"],
    "tips": [
        "Always keep the original bill — digital copies may not be accepted",
        "Register the product on the manufacturer's website",
        "Note down serial numbers before discarding packaging",
    ],
    "scam_questions": [
        "What exactly is covered and what is excluded?",
        "Is there a mandatory registration to activate warranty?",
        "What is the claim process and turnaround time?",
        "Are there any conditions that void the warranty?",
        "Is there a deductible or service charge for warranty repairs?",
    ],
}


@router.get("/{category}")
def get_upload_guide(category: str):
    guide = UPLOAD_GUIDES.get(category, DEFAULT_GUIDE)
    return {
        "category": category,
        **guide,
    }


@router.get("/")
def list_categories():
    return {
        "categories": list(UPLOAD_GUIDES.keys()),
        "default": DEFAULT_GUIDE,
    }
