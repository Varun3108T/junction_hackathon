"""Backfill 384-dim sentence-transformer embeddings for seeded or un-embedded inventory items."""

from sqlalchemy import select

from app.database import SessionLocal
from app.models import InventoryItem
from app.services.matching_service import generate_embedding


def main() -> None:
    db = SessionLocal()
    try:
        items = db.execute(
            select(InventoryItem).where(InventoryItem.embedding.is_(None))
        ).scalars().all()

        if not items:
            print("All inventory items already have embeddings.")
            return

        for item in items:
            text_value = f"{item.normalized_name} {item.raw_part_name}".strip()
            item.embedding = generate_embedding(text_value)
            print(f"Embedded [{item.id}] -> {item.normalized_name}")

        db.commit()
        print(f"Successfully backfilled embeddings for {len(items)} items.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
