from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import EmergencyRequisition
from app.schemas import RequisitionCreate, RequisitionOut, RequisitionStatusUpdate
from app.services.voucher_service import (
    create_emergency_requisition,
    update_requisition_status,
)

router = APIRouter(prefix="/requisitions", tags=["Emergency Requisitions & Vouchers"])


@router.post("", response_model=RequisitionOut, status_code=status.HTTP_201_CREATED)
def raise_emergency_requisition(
    payload: RequisitionCreate,
    db: Session = Depends(get_db),
) -> RequisitionOut:
    """Create a CRITICAL_LINE_STOP requisition, reserve stock, and issue a digital escrow voucher."""
    req = create_emergency_requisition(db, payload)
    return RequisitionOut.model_validate(req)


@router.get("", response_model=list[RequisitionOut])
def list_requisitions(
    factory_id: UUID | None = Query(
        default=None, description="Filter where factory is requester or supplier"
    ),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> list[RequisitionOut]:
    stmt = select(EmergencyRequisition).order_by(EmergencyRequisition.created_at.desc())
    if factory_id is not None:
        stmt = stmt.where(
            (EmergencyRequisition.requester_factory_id == factory_id)
            | (EmergencyRequisition.supplier_factory_id == factory_id)
        )
    if status_filter is not None:
        stmt = stmt.where(EmergencyRequisition.status == status_filter.upper())
    rows = db.execute(stmt).scalars().all()
    return [RequisitionOut.model_validate(r) for r in rows]


@router.get("/{requisition_id}", response_model=RequisitionOut)
def get_requisition(
    requisition_id: UUID,
    db: Session = Depends(get_db),
) -> RequisitionOut:
    req = db.get(EmergencyRequisition, requisition_id)
    if req is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emergency requisition not found.",
        )
    return RequisitionOut.model_validate(req)


@router.patch("/{requisition_id}/status", response_model=RequisitionOut)
def transition_requisition_status(
    requisition_id: UUID,
    payload: RequisitionStatusUpdate,
    db: Session = Depends(get_db),
) -> RequisitionOut:
    """Transition voucher status: REQUESTED -> APPROVED -> DISPATCHED -> FULFILLED (or CANCELLED)."""
    req = update_requisition_status(db, requisition_id, payload)
    return RequisitionOut.model_validate(req)
