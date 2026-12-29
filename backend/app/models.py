import uuid
from datetime import datetime, date
from sqlalchemy import (
    Column, String, Integer, Float, Text, Date, DateTime,
    Boolean, ForeignKey, Enum as SAEnum
)
from sqlalchemy.orm import relationship
from .database import Base


def gen_id():
    return str(uuid.uuid4())[:12]


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=gen_id)
    email = Column(String, unique=True, nullable=False, index=True)
    name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    family_name = Column(String, default="My Family")
    created_at = Column(DateTime, default=datetime.utcnow)

    products = relationship("Product", back_populates="owner", cascade="all, delete-orphan")
    expenses = relationship("Expense", back_populates="owner", cascade="all, delete-orphan")
    family_members = relationship("FamilyMember", back_populates="owner", cascade="all, delete-orphan")


class Product(Base):
    __tablename__ = "products"

    id = Column(String, primary_key=True, default=gen_id)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    brand = Column(String, default="")
    model = Column(String, default="")
    category = Column(String, default="Electronics")
    serial_number = Column(String, default="")
    purchase_date = Column(Date, nullable=True)
    purchase_price = Column(Float, default=0.0)
    seller = Column(String, default="")
    location = Column(String, default="Home")
    assigned_to = Column(String, default="")
    image_url = Column(String, default="")
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="products")
    warranties = relationship("Warranty", back_populates="product", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="product", cascade="all, delete-orphan")
    claims = relationship("Claim", back_populates="product", cascade="all, delete-orphan")
    service_events = relationship("ServiceEvent", back_populates="product", cascade="all, delete-orphan")
    expenses = relationship("Expense", back_populates="product")
    maintenance_schedules = relationship("MaintenanceSchedule", back_populates="product", cascade="all, delete-orphan")
    price_history = relationship("PriceHistory", back_populates="product", cascade="all, delete-orphan")


class Warranty(Base):
    __tablename__ = "warranties"

    id = Column(String, primary_key=True, default=gen_id)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    warranty_type = Column(String, default="manufacturer")
    provider = Column(String, default="")
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    coverage_summary = Column(Text, default="")
    exclusions = Column(Text, default="")
    terms_text = Column(Text, default="")
    max_claims = Column(Integer, default=-1)
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", back_populates="warranties")


class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=gen_id)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    doc_type = Column(String, default="invoice")
    file_path = Column(String, nullable=False)
    file_name = Column(String, default="")
    extracted_text = Column(Text, default="")
    extracted_fields = Column(Text, default="{}")
    freshness_score = Column(Float, default=100.0)
    uploaded_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", back_populates="documents")


class Claim(Base):
    __tablename__ = "claims"

    id = Column(String, primary_key=True, default=gen_id)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    issue_description = Column(Text, nullable=False)
    issue_category = Column(String, default="general")
    status = Column(String, default="draft")
    readiness_score = Column(Float, default=0.0)
    coverage_result = Column(String, default="unknown")
    coverage_details = Column(Text, default="")
    missing_documents = Column(Text, default="[]")
    agent_analysis = Column(Text, default="{}")
    repair_estimate = Column(Float, default=0.0)
    service_draft = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    product = relationship("Product", back_populates="claims")


class ServiceEvent(Base):
    __tablename__ = "service_events"

    id = Column(String, primary_key=True, default=gen_id)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    event_type = Column(String, default="repair")
    description = Column(Text, default="")
    service_centre = Column(String, default="")
    cost = Column(Float, default=0.0)
    event_date = Column(Date, nullable=True)
    receipt_path = Column(String, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", back_populates="service_events")


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String, primary_key=True, default=gen_id)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    product_id = Column(String, ForeignKey("products.id"), nullable=True)
    amount = Column(Float, nullable=False)
    category = Column(String, default="Other")
    description = Column(String, default="")
    expense_date = Column(Date, default=date.today)
    payment_method = Column(String, default="")
    receipt_path = Column(String, default="")
    is_recurring = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="expenses")
    product = relationship("Product", back_populates="expenses")


class FamilyMember(Base):
    __tablename__ = "family_members"

    id = Column(String, primary_key=True, default=gen_id)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    relationship_type = Column(String, default="")
    avatar_color = Column(String, default="#3b82f6")
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="family_members")


class MaintenanceSchedule(Base):
    __tablename__ = "maintenance_schedules"

    id = Column(String, primary_key=True, default=gen_id)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    task_name = Column(String, nullable=False)
    frequency_days = Column(Integer, default=90)
    next_due = Column(Date, nullable=True)
    last_done = Column(Date, nullable=True)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", back_populates="maintenance_schedules")


class PriceHistory(Base):
    __tablename__ = "price_history"

    id = Column(String, primary_key=True, default=gen_id)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    price = Column(Float, nullable=False)
    source = Column(String, default="manual")
    recorded_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", back_populates="price_history")
