from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://clearflow:clearflow_dev@localhost:5432/clearflow"
    cors_origins: str = "http://localhost:5173"
    upload_dir: str = "/tmp/clearflow_uploads"
    transfer_date_tolerance_days: int = 3
    transfer_min_amount: float = 10.0

    model_config = {"env_prefix": "", "case_sensitive": False}

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]


settings = Settings()
