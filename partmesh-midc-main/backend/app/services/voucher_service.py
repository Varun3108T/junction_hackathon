import secrets
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import EmergencyRequisition, Factory, InventoryItem
from app.schemas import RequisitionCreate, RequisitionStatusUpdate

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "REQUESTED": {"APPROVED", "CANCELLED"},
    "APPROVED": {"DISPATCHED", "CANCELLED"},
    "DISPATCHED": {"FULFILLED"},
    "FULFILLED": set(),
    "CANCELLED": set(),
}


def generate_voucher_code() -> str:
    """Generate a human-readable digital escrow voucher code, e.g. PM-MIDC-20261213-A9F2C1."""
    date_tag = datetime.now(timezone.utc).strftime("%Y%m%d")
    token = secrets.token_hex(3).upper()
    return f"PM-MIDC-{date_tag}-{token}"


def create_emergency_requisition(
    db: Session,
    payload: RequisitionCreate,
) -> EmergencyRequisition:
    """
    Atomically lock inventory row, verify available stock, reserve requested quantity,
    and issue an instant P2P digital escrow voucher.
    """
    requester = db.get(Factory, payload.requester_factory_id)
    if requester is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Requester factory not found.",
        )

    item = db.execute(
        select(InventoryItem)
        .where(InventoryItem.id == payload.item_id)
        .with_for_update()
    ).scalar_one_or_none()

    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory item not found.",
        )

    if item.factory_id == payload.requester_factory_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Requester factory cannot raise a P2P requisition against its own inventory.",
        )

    if item.quantity_available < payload.quantity_requested:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Insufficient stock. Requested {payload.quantity_requested}, "
                f"available {item.quantity_available}."
            ),
        )

    # Reserve stock immediately to prevent double-allocation during line-stop emergencies
    item.quantity_available -= payload.quantity_requested

    requisition = EmergencyRequisition(
        requester_factory_id=payload.requester_factory_id,
        supplier_factory_id=item.factory_id,
        item_id=item.id,
        quantity_requested=payload.quantity_requested,
        priority=payload.priority,
        status="REQUESTED",
        settlement_terms=payload.settlement_terms,
        voucher_code=generate_voucher_code(),
        courier_dispatch_note=payload.courier_dispatch_note,
    )
    db.add(requisition)
    db.commit()
    db.refresh(requisition)
    return requisition


def update_requisition_status(
    db: Session,
    requisition_id: UUID,
    payload: RequisitionStatusUpdate,
) -> EmergencyRequisition:
    """Advance an emergency requisition through its lifecycle; restore stock on cancellation."""
    requisition = db.execute(
        select(EmergencyRequisition)
        .where(EmergencyRequisition.id == requisition_id)
        .with_for_update()
    ).scalar_one_or_none()

    if requisition is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emergency requisition not found.",
        )

    allowed = ALLOWED_TRANSITIONS.get(requisition.status, set())
    if payload.status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Invalid transition from {requisition.status} to {payload.status}.",
        )

    if payload.status == "CANCELLED":
        item = db.execute(
            select(InventoryItem)
            .where(InventoryItem.id == requisition.item_id)
            .with_for_update()
        ).scalar_one_or_none()
        if item is not None:
            item.quantity_available += requisition.quantity_requested

    requisition.status = payload.status
    if payload.courier_dispatch_note is not None:
        requisition.courier_dispatch_note = payload.courier_dispatch_note

    db.commit()
    db.refresh(requisition)
    return requisition
