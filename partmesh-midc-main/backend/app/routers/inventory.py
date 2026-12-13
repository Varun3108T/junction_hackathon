from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Factory, InventoryItem
from app.schemas import (
    IngestResponse,
    InventoryItemCreate,
    InventoryItemOut,
    PartSearchRequest,
    PartSearchResponse,
)
from app.services.matching_service import generate_embedding, search_parts_geospatial_hybrid
from app.services.normalizer import normalize_part_string
from app.services.ocr_service import (
    extract_lines_from_docx,
    extract_lines_from_image,
    parse_spreadsheet_bytes,
)

router = APIRouter(prefix="/inventory", tags=["Inventory & Matching"])


def _ensure_factory_exists(db: Session, factory_id: UUID) -> None:
    if db.get(Factory, factory_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Factory not found.",
        )


def _build_inventory_item(
    factory_id: UUID,
    raw_part_name: str,
    source_type: str,
    quantity_available: int | None = None,
    unit_price_inr: Decimal | None = None,
) -> InventoryItem:
    normalized = normalize_part_string(raw_part_name, explicit_qty=quantity_available)
    embedding = generate_embedding(
        f"{normalized.normalized_name} {normalized.raw_part_name}".strip()
    )
    return InventoryItem(
        factory_id=factory_id,
        raw_part_name=normalized.raw_part_name,
        normalized_name=normalized.normalized_name,
        normalized_category=normalized.normalized_category,
        manufacturer=normalized.manufacturer,
        part_number=normalized.part_number,
        quantity_available=normalized.quantity_available,
        unit_price_inr=unit_price_inr,
        source_type=source_type,
        embedding=embedding,
    )


@router.get("", response_model=list[InventoryItemOut])
def list_inventory(
    factory_id: UUID | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[InventoryItemOut]:
    stmt = select(InventoryItem).order_by(InventoryItem.last_updated.desc())
    if factory_id is not None:
        stmt = stmt.where(InventoryItem.factory_id == factory_id)
    if category is not None:
        stmt = stmt.where(InventoryItem.normalized_category.ilike(f"%{category}%"))
    items = db.execute(stmt).scalars().all()
    return [InventoryItemOut.model_validate(i) for i in items]


@router.post("/manual", response_model=InventoryItemOut, status_code=status.HTTP_201_CREATED)
def add_inventory_manual(
    payload: InventoryItemCreate,
    db: Session = Depends(get_db),
) -> InventoryItemOut:
    _ensure_factory_exists(db, payload.factory_id)
    item = _build_inventory_item(
        factory_id=payload.factory_id,
        raw_part_name=payload.raw_part_name,
        source_type=payload.source_type,
        quantity_available=payload.quantity_available,
        unit_price_inr=payload.unit_price_inr,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return InventoryItemOut.model_validate(item)


@router.post("/upload-ocr", response_model=IngestResponse, status_code=status.HTTP_201_CREATED)
async def upload_ledger_ocr(
    factory_id: UUID = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> IngestResponse:
    """Digitize a paper stock ledger or invoice photo via OpenCV + Tesseract OCR."""
    _ensure_factory_exists(db, factory_id)
    content = await file.read()
    try:
        lines = extract_lines_from_image(content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    created_items: list[InventoryItem] = []
    for line in lines:
        item = _build_inventory_item(
            factory_id=factory_id,
            raw_part_name=line,
            source_type="PAPER_OCR",
        )
        db.add(item)
        created_items.append(item)

    db.commit()
    for item in created_items:
        db.refresh(item)

    return IngestResponse(
        ingested_count=len(created_items),
        items=[InventoryItemOut.model_validate(i) for i in created_items],
        raw_extracted_lines=lines,
    )


@router.post(
    "/upload-spreadsheet",
    response_model=IngestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_spreadsheet(
    factory_id: UUID = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> IngestResponse:
    """Bulk ingest Excel (.xlsx/.xls), CSV, or DOCX spare-part stock lists."""
    _ensure_factory_exists(db, factory_id)
    filename = file.filename or "upload.csv"
    content = await file.read()

    created_items: list[InventoryItem] = []
    raw_lines: list[str] = []

    try:
        if filename.lower().endswith(".docx"):
            lines = extract_lines_from_docx(content)
            raw_lines = lines
            for line in lines:
                item = _build_inventory_item(
                    factory_id=factory_id,
                    raw_part_name=line,
                    source_type="DOCX",
                )
                db.add(item)
                created_items.append(item)
        else:
            records = parse_spreadsheet_bytes(content, filename)
            for rec in records:
                raw_name = str(rec["raw_part_name"])
                raw_lines.append(raw_name)
                item = _build_inventory_item(
                    factory_id=factory_id,
                    raw_part_name=raw_name,
                    source_type="EXCEL",
                    quantity_available=rec["quantity_available"],  # type: ignore[arg-type]
                    unit_price_inr=rec["unit_price_inr"],  # type: ignore[arg-type]
                )
                db.add(item)
                created_items.append(item)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db.commit()
    for item in created_items:
        db.refresh(item)

    return IngestResponse(
        ingested_count=len(created_items),
        items=[InventoryItemOut.model_validate(i) for i in created_items],
        raw_extracted_lines=raw_lines,
    )


@router.post("/search", response_model=PartSearchResponse)
def search_parts(
    payload: PartSearchRequest,
    db: Session = Depends(get_db),
) -> PartSearchResponse:
    """Hybrid geospatial (PostGIS km radius) + semantic (pgvector) + fuzzy (RapidFuzz) part search."""
    matches = search_parts_geospatial_hybrid(db, payload)
    return PartSearchResponse(
        query=payload.query,
        radius_km=payload.radius_km,
        total_matches=len(matches),
        results=matches,
    )
