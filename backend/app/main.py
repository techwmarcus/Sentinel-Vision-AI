import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, settings as default_settings
from app.detector import VisionEngine
from app.privacy import PrivacyProcessor
from app.schemas import HealthResponse
from app.websocket import router as websocket_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def create_app(
    settings: Settings = default_settings,
    engine: VisionEngine | None = None,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        if application.state.engine is None:
            application.state.engine = VisionEngine(
                settings.model_path,
                settings.confidence_threshold,
                settings.inference_device,
            )
        try:
            if not application.state.engine.ready:
                application.state.engine.load()
        except Exception:
            logger.exception("Detection model failed to load; inference is unavailable")
        yield

    application = FastAPI(title="Sentinel Vision AI", version="0.1.0", lifespan=lifespan)
    application.state.settings = settings
    application.state.engine = engine
    application.state.privacy = PrivacyProcessor(settings.face_blur_enabled)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["*"],
    )
    application.include_router(websocket_router)

    @application.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        current_engine = application.state.engine
        model_ready = bool(current_engine is not None and current_engine.ready)
        return HealthResponse(
            status="ready" if model_ready else "degraded",
            app_ready=True,
            model_ready=model_ready,
            model_name=current_engine.model_name if current_engine is not None else settings.model_path,
            inference_device=settings.inference_device,
            face_blur_enabled=settings.face_blur_enabled,
        )

    return application


app = create_app()
