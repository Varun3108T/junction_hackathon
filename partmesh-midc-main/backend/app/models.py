import uuid
from datetime import datetime
from decimal import Decimal

from geoalchemy2 import Geography
from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Factory(Base):
    __tablename__ = "factories"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    company_name: Mapped[str] = mapped_column(String(150), nullable=False)
    zone_name: Mapped[str] = mapped_column(String(100), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(100), nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    location = mapped_column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    inventory_items: Mapped[list["InventoryItem"]] = relationship(
        "InventoryItem", back_populates="factory", cascade="all, delete-orphan"
    )


class InventoryItem(Base):
    __tablename__ = "inventory_items"
    __table_args__ = (
        CheckConstraint("quantity_available >= 0", name="ck_inventory_qty_non_negative"),
        CheckConstraint(
            "source_type IN ('PAPER_OCR', 'EXCEL', 'DOCX', 'MANUAL')",
            name="ck_inventory_source_type",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    factory_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("factories.id", ondelete="CASCADE"),
        nullable=False,
    )
    raw_part_name: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_name: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_category: Mapped[str | None] = mapped_column(String(100))
    manufacturer: Mapped[str | None] = mapped_column(String(100))
    part_number: Mapped[str | None] = mapped_column(String(100))
    quantity_available: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    unit_price_inr: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    source_type: Mapped[str] = mapped_column(String(20), nullable=False, default="MANUAL")
    embedding = mapped_column(Vector(384), nullable=True)
    last_updated: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    factory: Mapped["Factory"] = relationship("Factory", back_populates="inventory_items")


class EmergencyRequisition(Base):
    __tablename__ = "emergency_requisitions"
    __table_args__ = (
        CheckConstraint("quantity_requested > 0", name="ck_req_qty_positive"),
        CheckConstraint(
            "priority IN ('CRITICAL_LINE_STOP', 'URGENT', 'STANDARD')",
            name="ck_req_priority",
        ),
        CheckConstraint(
            "status IN ('REQUESTED', 'APPROVED', 'DISPATCHED', 'FULFILLED', 'CANCELLED')",
            name="ck_req_status",
        ),
        CheckConstraint(
            "settlement_terms IN ('ESCROW_PAYMENT', 'PART_FOR_PART_REPLACEMENT')",
            name="ck_req_settlement",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    requester_factory_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("factories.id"), nullable=False
    )
    supplier_factory_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("factories.id"), nullable=False
    )
    item_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("inventory_items.id"), nullable=False
    )
    quantity_requested: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    priority: Mapped[str] = mapped_column(
        String(30), nullable=False, default="CRITICAL_LINE_STOP"
    )
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="REQUESTED")
    settlement_terms: Mapped[str] = mapped_column(
        String(50), nullable=False, default="ESCROW_PAYMENT"
    )
    voucher_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    courier_dispatch_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
