from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, EmailStr


class UserCreate(BaseModel):
    email: str
    name: str
    password: str
    family_name: Optional[str] = "My Family"


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    family_name: str

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


class ProductCreate(BaseModel):
    name: str
    brand: Optional[str] = ""
    model: Optional[str] = ""
    category: Optional[str] = "Electronics"
    serial_number: Optional[str] = ""
    purchase_date: Optional[date] = None
    purchase_price: Optional[float] = 0.0
    seller: Optional[str] = ""
    location: Optional[str] = "Home"
    assigned_to: Optional[str] = ""
    notes: Optional[str] = ""


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    brand: Optional[str] = None
    model: Optional[str] = None
    category: Optional[str] = None
    serial_number: Optional[str] = None
    purchase_date: Optional[date] = None
    purchase_price: Optional[float] = None
    seller: Optional[str] = None
    location: Optional[str] = None
    assigned_to: Optional[str] = None
    notes: Optional[str] = None


class WarrantyCreate(BaseModel):
    product_id: str
    warranty_type: Optional[str] = "manufacturer"
    provider: Optional[str] = ""
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    coverage_summary: Optional[str] = ""
    exclusions: Optional[str] = ""
    terms_text: Optional[str] = ""


class WarrantyOut(BaseModel):
    id: str
    product_id: str
    warranty_type: str
    provider: str
    start_date: Optional[date]
    end_date: Optional[date]
    coverage_summary: str
    exclusions: str
    days_left: Optional[int] = None
    status: Optional[str] = None

    class Config:
        from_attributes = True


class ProductOut(BaseModel):
    id: str
    name: str
    brand: str
    model: str
    category: str
    serial_number: str
    purchase_date: Optional[date]
    purchase_price: float
    seller: str
    location: str
    assigned_to: str
    image_url: str
    notes: str
    created_at: datetime
    warranty_status: Optional[str] = None
    days_left: Optional[int] = None
    document_count: Optional[int] = 0
    warranties: list[WarrantyOut] = []

    class Config:
        from_attributes = True


class DocumentOut(BaseModel):
    id: str
    product_id: str
    doc_type: str
    file_name: str
    extracted_text: str
    freshness_score: float
    uploaded_at: datetime

    class Config:
        from_attributes = True


class ClaimCreate(BaseModel):
    product_id: str
    issue_description: str
    issue_category: Optional[str] = "general"


class ClaimOut(BaseModel):
    id: str
    product_id: str
    issue_description: str
    issue_category: str
    status: str
    readiness_score: float
    coverage_result: str
    coverage_details: str
    missing_documents: str
    agent_analysis: str
    repair_estimate: float
    service_draft: str
    created_at: datetime

    class Config:
        from_attributes = True


class CoverageQuery(BaseModel):
    product_id: str
    question: str


class SOSRequest(BaseModel):
    product_id: str
    problem: str


class ServiceEventCreate(BaseModel):
    product_id: str
    event_type: Optional[str] = "repair"
    description: str
    service_centre: Optional[str] = ""
    cost: Optional[float] = 0.0
    event_date: Optional[date] = None


class DashboardStats(BaseModel):
    total_products: int
    active_warranties: int
    expiring_soon: int
    expired: int
    total_saved_value: float
    claim_readiness_avg: float


class ExpenseCreate(BaseModel):
    amount: float
    category: Optional[str] = "Other"
    description: Optional[str] = ""
    expense_date: Optional[date] = None
    product_id: Optional[str] = None
    payment_method: Optional[str] = ""
    is_recurring: Optional[bool] = False


class ExpenseOut(BaseModel):
    id: str
    user_id: str
    product_id: Optional[str] = None
    amount: float
    category: str
    description: str
    expense_date: Optional[date]
    payment_method: str
    is_recurring: bool
    created_at: datetime

    class Config:
        from_attributes = True


class FamilyMemberCreate(BaseModel):
    name: str
    relationship_type: Optional[str] = ""
    avatar_color: Optional[str] = "#3b82f6"


class FamilyMemberOut(BaseModel):
    id: str
    name: str
    relationship_type: str
    avatar_color: str
    product_count: Optional[int] = 0

    class Config:
        from_attributes = True
