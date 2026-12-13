from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import FactoryCreate, FactoryOut

router = APIRouter(prefix="/factories", tags=["Factories"])


@router.post("", response_model=FactoryOut, status_code=status.HTTP_201_CREATED)
def create_factory(payload: FactoryCreate, db: Session = Depends(get_db)) -> FactoryOut:
    sql = text(
        """
        INSERT INTO factories (company_name, zone_name, contact_email, contact_phone, location)
        VALUES (
            :company_name,
            :zone_name,
            :contact_email,
            :contact_phone,
            ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography
        )
        RETURNING
            id,
            company_name,
            zone_name,
            contact_email,
            contact_phone,
            ST_Y(location::geometry) AS latitude,
            ST_X(location::geometry) AS longitude,
            is_verified,
            created_at
        """
    )
    row = db.execute(
        sql,
        {
            "company_name": payload.company_name,
            "zone_name": payload.zone_name,
            "contact_email": str(payload.contact_email),
            "contact_phone": payload.contact_phone,
            "lat": payload.latitude,
            "lng": payload.longitude,
        },
    ).mappings().one()
    db.commit()
    return FactoryOut(**row)


@router.get("", response_model=list[FactoryOut])
def list_factories(
    zone: str | None = Query(default=None, description="Filter by industrial zone (e.g. MIDC Hingna)"),
    db: Session = Depends(get_db),
) -> list[FactoryOut]:
    if zone:
        sql = text(
            """
            SELECT
                id, company_name, zone_name, contact_email, contact_phone,
                ST_Y(location::geometry) AS latitude,
                ST_X(location::geometry) AS longitude,
                is_verified, created_at
            FROM factories
            WHERE zone_name ILIKE :zone
            ORDER BY created_at DESC
            """
        )
        rows = db.execute(sql, {"zone": f"%{zone}%"}).mappings().all()
    else:
        sql = text(
            """
            SELECT
                id, company_name, zone_name, contact_email, contact_phone,
                ST_Y(location::geometry) AS latitude,
                ST_X(location::geometry) AS longitude,
                is_verified, created_at
            FROM factories
            ORDER BY created_at DESC
            """
        )
        rows = db.execute(sql).mappings().all()

    return [FactoryOut(**r) for r in rows]


@router.get("/{factory_id}", response_model=FactoryOut)
def get_factory(factory_id: UUID, db: Session = Depends(get_db)) -> FactoryOut:
    sql = text(
        """
        SELECT
            id, company_name, zone_name, contact_email, contact_phone,
            ST_Y(location::geometry) AS latitude,
            ST_X(location::geometry) AS longitude,
            is_verified, created_at
        FROM factories
        WHERE id = :factory_id
        """
    )
    row = db.execute(sql, {"factory_id": factory_id}).mappings().first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Factory not found.",
        )
    return FactoryOut(**row)
