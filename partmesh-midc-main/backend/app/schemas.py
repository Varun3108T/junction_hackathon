from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


# ---------- Factories ----------


class FactoryCreate(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=150)
    zone_name: str = Field(..., examples=["MIDC Hingna", "Butibori MIDC", "MIHAN"])
    contact_email: EmailStr
    contact_phone: str = Field(..., min_length=7, max_length=20)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)


class FactoryOut(BaseModel):
    id: UUID
    company_name: str
    zone_name: str
    contact_email: str
    contact_phone: str
    latitude: float
    longitude: float
    is_verified: bool
    created_at: datetime


# ---------- Inventory ----------


class NormalizedPart(BaseModel):
    raw_part_name: str
    normalized_name: str
    normalized_category: str | None = None
    manufacturer: str | None = None
    part_number: str | None = None
    quantity_available: int = 1


class InventoryItemCreate(BaseModel):
    factory_id: UUID
    raw_part_name: str = Field(..., min_length=2)
    quantity_available: int | None = Field(default=None, ge=0)
    unit_price_inr: Decimal | None = Field(default=None, ge=0)
    source_type: Literal["PAPER_OCR", "EXCEL", "DOCX", "MANUAL"] = "MANUAL"


class InventoryItemOut(BaseModel):
    id: UUID
    factory_id: UUID
    raw_part_name: str
    normalized_name: str
    normalized_category: str | None
    manufacturer: str | None
    part_number: str | None
    quantity_available: int
    unit_price_inr: Decimal | None
    source_type: str
    last_updated: datetime

    model_config = {"from_attributes": True}


class IngestResponse(BaseModel):
    ingested_count: int
    items: list[InventoryItemOut]
    raw_extracted_lines: list[str] = Field(default_factory=list)


# ---------- Hybrid Search ----------


class PartSearchRequest(BaseModel):
    query: str = Field(..., min_length=2, examples=["6205 bearing SKF"])
    latitude: float = Field(..., ge=-90.0, le=90.0, examples=[21.1146])
    longitude: float = Field(..., ge=-180.0, le=180.0, examples=[78.9964])
    radius_km: float = Field(default=15.0, gt=0.0, le=200.0)
    min_quantity: int = Field(default=1, ge=1)
    threshold: float = Field(default=55.0, ge=0.0, le=100.0)
    limit: int = Field(default=20, ge=1, le=100)


class PartSearchMatch(BaseModel):
    item_id: UUID
    factory_id: UUID
    company_name: str
    zone_name: str
    contact_phone: str
    raw_part_name: str
    normalized_name: str
    normalized_category: str | None
    manufacturer: str | None
    part_number: str | None
    quantity_available: int
    unit_price_inr: Decimal | None
    distance_km: float
    fuzzy_score: float
    semantic_score: float
    match_score: float


class PartSearchResponse(BaseModel):
    query: str
    radius_km: float
    total_matches: int
    results: list[PartSearchMatch]


# ---------- Emergency Requisitions & Vouchers ----------


class RequisitionCreate(BaseModel):
    requester_factory_id: UUID
    item_id: UUID
    quantity_requested: int = Field(default=1, ge=1)
    priority: Literal["CRITICAL_LINE_STOP", "URGENT", "STANDARD"] = "CRITICAL_LINE_STOP"
    settlement_terms: Literal["ESCROW_PAYMENT", "PART_FOR_PART_REPLACEMENT"] = (
        "ESCROW_PAYMENT"
    )
    courier_dispatch_note: str | None = None


class RequisitionStatusUpdate(BaseModel):
    status: Literal["APPROVED", "DISPATCHED", "FULFILLED", "CANCELLED"]
    courier_dispatch_note: str | None = None


class RequisitionOut(BaseModel):
    id: UUID
    requester_factory_id: UUID
    supplier_factory_id: UUID
    item_id: UUID
    quantity_requested: int
    priority: str
    status: str
    settlement_terms: str
    voucher_code: str
    courier_dispatch_note: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
