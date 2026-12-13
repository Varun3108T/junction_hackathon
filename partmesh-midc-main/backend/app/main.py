from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import check_db_connection
from app.routers import factories, inventory, requisitions

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Hyperlocal industrial spare-part discovery, OCR/spreadsheet ingestion, "
        "semantic + fuzzy matching, and emergency P2P escrow voucher backend for MIDC/MIHAN."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api/v1"
app.include_router(factories.router, prefix=API_PREFIX)
app.include_router(inventory.router, prefix=API_PREFIX)
app.include_router(requisitions.router, prefix=API_PREFIX)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, object]:
    db_ok = check_db_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "database_connected": db_ok,
    }
