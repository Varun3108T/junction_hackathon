from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PartMesh MIDC API"
    app_version: str = "0.1.0"
    database_url: str = (
        "postgresql+psycopg2://partmesh:partmesh_dev@localhost:5432/partmesh_midc"
    )
    embedding_model: str = "all-MiniLM-L6-v2"
    embedding_dim: int = 384
    default_search_radius_km: float = 15.0
    match_threshold: float = 60.0
    cors_origins: str = "http://localhost:3000,http://localhost:5173"
    tesseract_cmd: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg2://", 1)
        if url.startswith("postgresql://"):
            return url.replace("postgresql://", "postgresql+psycopg2://", 1)
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
