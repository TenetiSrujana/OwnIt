from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from passlib.context import CryptContext

from ..database import get_db
from ..models import User, Product, Warranty, Document, Claim, MaintenanceSchedule
from ..schemas import Token, UserOut
from .auth import create_token

router = APIRouter(prefix="/api/demo", tags=["demo"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

DEMO_EMAIL = "demo@ownit.app"
DEMO_PASSWORD = "demo1234"
DEMO_NAME = "Alex Demo"

DEMO_PRODUCTS = [
    {
        "name": "MacBook Pro 16\"",
        "brand": "Apple",
        "model": "M3 Pro 2024",
        "category": "Laptop",
        "serial_number": "C02ZN1MDLVDL",
        "purchase_price": 189900.0,
        "seller": "Apple Store India",
        "location": "Home Office",
        "notes": "Primary work machine. AppleCare+ purchased.",
        "warranties": [
            {
                "warranty_type": "manufacturer",
                "provider": "Apple Inc.",
                "start_offset": -180,
                "end_offset": 185,
                "coverage_summary": "Hardware defects, battery replacement below 80% capacity, keyboard and display issues",
                "exclusions": "Accidental damage, water damage, unauthorized modifications",
            },
            {
                "warranty_type": "extended",
                "provider": "AppleCare+",
                "start_offset": -180,
                "end_offset": 915,
                "coverage_summary": "All manufacturer coverage plus accidental damage (2 incidents/year), battery service, priority support",
                "exclusions": "Cosmetic damage, theft, loss, catastrophic damage",
            },
        ],
        "maintenance": [
            {"task_name": "Clean keyboard and vents", "frequency_days": 30, "next_due_offset": 5},
            {"task_name": "Battery calibration check", "frequency_days": 90, "next_due_offset": 42},
        ],
    },
    {
        "name": "Samsung Galaxy S24 Ultra",
        "brand": "Samsung",
        "model": "SM-S928B/DS",
        "category": "Mobile",
        "serial_number": "RZ8T40KXHWJ",
        "purchase_price": 134999.0,
        "seller": "Amazon India",
        "location": "Personal",
        "notes": "256GB Titanium Gray. Samsung Care+ active.",
        "warranties": [
            {
                "warranty_type": "manufacturer",
                "provider": "Samsung India",
                "start_offset": -340,
                "end_offset": 25,
                "coverage_summary": "Manufacturing defects, software issues, display malfunction",
                "exclusions": "Physical damage, water damage beyond IP68, rooting/custom ROM",
            },
        ],
        "maintenance": [
            {"task_name": "Software update check", "frequency_days": 30, "next_due_offset": 3},
            {"task_name": "Screen protector replacement", "frequency_days": 180, "next_due_offset": 60},
        ],
    },
    {
        "name": "LG 55\" OLED TV",
        "brand": "LG",
        "model": "OLED55C3PSA",
        "category": "Electronics",
        "serial_number": "410RMZJ94821",
        "purchase_price": 109990.0,
        "seller": "Reliance Digital",
        "location": "Living Room",
        "notes": "Wall mounted. Extended warranty from retailer.",
        "warranties": [
            {
                "warranty_type": "manufacturer",
                "provider": "LG Electronics India",
                "start_offset": -400,
                "end_offset": -35,
                "coverage_summary": "Panel defects, backlight issues, motherboard failure",
                "exclusions": "Burn-in after 6 months, physical damage, power surge",
            },
        ],
        "maintenance": [],
    },
    {
        "name": "Daikin 1.5 Ton Split AC",
        "brand": "Daikin",
        "model": "FTKL50UV16",
        "category": "AC",
        "serial_number": "DAI2024HYD5589",
        "purchase_price": 48990.0,
        "seller": "Daikin Authorized Dealer",
        "location": "Bedroom",
        "notes": "Installed May 2024. Annual maintenance contract with dealer.",
        "warranties": [
            {
                "warranty_type": "manufacturer",
                "provider": "Daikin India",
                "start_offset": -240,
                "end_offset": 125,
                "coverage_summary": "Compressor (10 year), gas charging, PCB failure, fan motor",
                "exclusions": "Filters, remote, cosmetic damage, voltage issues",
            },
        ],
        "maintenance": [
            {"task_name": "Filter cleaning", "frequency_days": 15, "next_due_offset": 2},
            {"task_name": "Professional gas check", "frequency_days": 365, "next_due_offset": 120},
        ],
    },
    {
        "name": "Samsung 653L Refrigerator",
        "brand": "Samsung",
        "model": "RS76CG8003S9HL",
        "category": "Refrigerator",
        "serial_number": "SAM2023REF7721",
        "purchase_price": 74990.0,
        "seller": "Croma",
        "location": "Kitchen",
        "notes": "Side-by-side, Convertible 5-in-1. Digital inverter compressor.",
        "warranties": [
            {
                "warranty_type": "manufacturer",
                "provider": "Samsung India",
                "start_offset": -500,
                "end_offset": 230,
                "coverage_summary": "Complete product warranty 1 year, digital inverter compressor 10 years",
                "exclusions": "Plastic parts, glass shelves, cosmetic damage, gas leakage due to corrosion",
            },
        ],
        "maintenance": [
            {"task_name": "Condenser coil cleaning", "frequency_days": 180, "next_due_offset": 30},
        ],
    },
    {
        "name": "Bosch Front Load Washer",
        "brand": "Bosch",
        "model": "WAJ2846SIN",
        "category": "Washing Machine",
        "serial_number": "BSH2024WM3312",
        "purchase_price": 41990.0,
        "seller": "Flipkart",
        "location": "Utility Room",
        "notes": "8KG, 1400 RPM. EcoSilence Drive motor.",
        "warranties": [
            {
                "warranty_type": "manufacturer",
                "provider": "BSH Home Appliances",
                "start_offset": -100,
                "end_offset": 630,
                "coverage_summary": "Motor 10 years, complete machine 2 years, free service visits",
                "exclusions": "Rubber gasket wear, descaling, rat damage, voltage",
            },
        ],
        "maintenance": [
            {"task_name": "Drum cleaning cycle", "frequency_days": 30, "next_due_offset": 8},
            {"task_name": "Detergent drawer cleaning", "frequency_days": 60, "next_due_offset": 25},
        ],
    },
]


@router.post("/login", response_model=Token)
def demo_login(db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if not user:
        user = User(
            email=DEMO_EMAIL,
            name=DEMO_NAME,
            hashed_password=pwd_context.hash(DEMO_PASSWORD),
            family_name="Demo Family",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    existing = db.query(Product).filter(Product.user_id == user.id).count()
    if existing == 0:
        _seed_products(db, user.id)

    token = create_token(user.id)
    return Token(access_token=token, token_type="bearer", user=UserOut.model_validate(user))


def _seed_products(db: Session, user_id: str):
    today = date.today()

    for pdata in DEMO_PRODUCTS:
        p = Product(
            user_id=user_id,
            name=pdata["name"],
            brand=pdata["brand"],
            model=pdata["model"],
            category=pdata["category"],
            serial_number=pdata["serial_number"],
            purchase_date=today + timedelta(days=pdata["warranties"][0]["start_offset"]),
            purchase_price=pdata["purchase_price"],
            seller=pdata["seller"],
            location=pdata["location"],
            notes=pdata["notes"],
        )
        db.add(p)
        db.flush()

        for wdata in pdata["warranties"]:
            w = Warranty(
                product_id=p.id,
                warranty_type=wdata["warranty_type"],
                provider=wdata["provider"],
                start_date=today + timedelta(days=wdata["start_offset"]),
                end_date=today + timedelta(days=wdata["end_offset"]),
                coverage_summary=wdata["coverage_summary"],
                exclusions=wdata["exclusions"],
            )
            db.add(w)

        for mdata in pdata.get("maintenance", []):
            m = MaintenanceSchedule(
                product_id=p.id,
                task_name=mdata["task_name"],
                frequency_days=mdata["frequency_days"],
                next_due=today + timedelta(days=mdata["next_due_offset"]),
                last_done=today - timedelta(days=mdata["frequency_days"] - mdata["next_due_offset"]),
            )
            db.add(m)

    db.commit()
