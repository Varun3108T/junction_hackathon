from functools import lru_cache
from typing import Any

from rapidfuzz import fuzz
from sentence_transformers import SentenceTransformer
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.schemas import PartSearchMatch, PartSearchRequest

settings = get_settings()


@lru_cache(maxsize=1)
def get_embedding_model() -> SentenceTransformer:
    """Lazy-load sentence-transformers model once per worker process."""
    return SentenceTransformer(settings.embedding_model)


def generate_embedding(text_value: str) -> list[float]:
    """Encode a normalized part description into a 384-dim dense vector."""
    model = get_embedding_model()
    vec = model.encode(text_value, normalize_embeddings=True)
    return vec.tolist()


def compute_hybrid_score(
    query: str,
    candidate_text: str,
    semantic_similarity_0_to_1: float,
) -> tuple[float, float, float]:
    """
    Combine RapidFuzz token-sort similarity (40%) with pgvector cosine similarity (60%).
    Returns (fuzzy_score, semantic_score, composite_score) each on a 0-100 scale.
    """
    fuzzy_score = float(fuzz.token_sort_ratio(query.lower(), candidate_text.lower()))
    semantic_score = max(0.0, min(100.0, semantic_similarity_0_to_1 * 100.0))
    composite = (0.4 * fuzzy_score) + (0.6 * semantic_score)
    return round(fuzzy_score, 2), round(semantic_score, 2), round(composite, 2)


def search_parts_geospatial_hybrid(
    db: Session,
    req: PartSearchRequest,
) -> list[PartSearchMatch]:
    """
    Two-stage industrial spare-part search:
      1. PostGIS ST_DWithin radius filter (meters) + pgvector cosine distance pre-filter in SQL.
      2. RapidFuzz + semantic weighted re-ranking in Python.
    """
    query_vec = generate_embedding(req.query)
    vec_literal = "[" + ",".join(f"{x:.6f}" for x in query_vec) + "]"
    radius_meters = req.radius_km * 1000.0
    candidate_pool = max(req.limit * 4, 50)

    sql = text(
        """
        SELECT
            i.id AS item_id,
            f.id AS factory_id,
            f.company_name,
            f.zone_name,
            f.contact_phone,
            i.raw_part_name,
            i.normalized_name,
            i.normalized_category,
            i.manufacturer,
            i.part_number,
            i.quantity_available,
            i.unit_price_inr,
            ST_Distance(
                f.location,
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography
            ) / 1000.0 AS distance_km,
            CASE
                WHEN i.embedding IS NOT NULL
                THEN 1.0 - (i.embedding <=> CAST(:query_vec AS vector))
                ELSE 0.0
            END AS semantic_sim
        FROM inventory_items i
        JOIN factories f ON f.id = i.factory_id
        WHERE i.quantity_available >= :min_qty
          AND ST_DWithin(
                f.location,
                ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography,
                :radius_meters
              )
        ORDER BY
            CASE WHEN i.embedding IS NOT NULL THEN i.embedding <=> CAST(:query_vec AS vector) ELSE 1.0 END ASC,
            distance_km ASC
        LIMIT :candidate_pool
        """
    )

    rows: list[Any] = db.execute(
        sql,
        {
            "lat": req.latitude,
            "lng": req.longitude,
            "radius_meters": radius_meters,
            "min_qty": req.min_quantity,
            "query_vec": vec_literal,
            "candidate_pool": candidate_pool,
        },
    ).mappings().all()

    matches: list[PartSearchMatch] = []
    for row in rows:
        searchable_text = f"{row['normalized_name']} {row['raw_part_name']}".strip()
        fuzzy_score, semantic_score, composite = compute_hybrid_score(
            req.query,
            searchable_text,
            float(row["semantic_sim"] or 0.0),
        )
        if composite >= req.threshold:
            matches.append(
                PartSearchMatch(
                    item_id=row["item_id"],
                    factory_id=row["factory_id"],
                    company_name=row["company_name"],
                    zone_name=row["zone_name"],
                    contact_phone=row["contact_phone"],
                    raw_part_name=row["raw_part_name"],
                    normalized_name=row["normalized_name"],
                    normalized_category=row["normalized_category"],
                    manufacturer=row["manufacturer"],
                    part_number=row["part_number"],
                    quantity_available=row["quantity_available"],
                    unit_price_inr=row["unit_price_inr"],
                    distance_km=round(float(row["distance_km"]), 2),
                    fuzzy_score=fuzzy_score,
                    semantic_score=semantic_score,
                    match_score=composite,
                )
            )

    matches.sort(key=lambda m: (-m.match_score, m.distance_km))
    return matches[: req.limit]
