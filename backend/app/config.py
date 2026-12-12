import os
import math
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))


def _integer(name: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError as error:
        raise ValueError(f"{name} must be an integer.") from error
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _floating(name: str, default: float, minimum: float, maximum: float) -> float:
    try:
        value = float(os.getenv(name, str(default)))
    except ValueError as error:
        raise ValueError(f"{name} must be a number.") from error
    if not math.isfinite(value) or not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}.")
    return value


@dataclass(frozen=True)
class Settings:
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8000"))
    model_path: str = os.getenv("MODEL_PATH", "yolo11n.pt")
    confidence_threshold: float = float(os.getenv("CONFIDENCE_THRESHOLD", "0.35"))
    frame_rate: float = float(os.getenv("FRAME_RATE", "3.0"))
    max_frame_rate: float = float(os.getenv("MAX_FRAME_RATE", "5.0"))
    max_frame_size: int = int(os.getenv("MAX_FRAME_SIZE", "2000000"))
    max_image_dimension: int = int(os.getenv("MAX_IMAGE_DIMENSION", "4096"))
    auth_token: str = os.getenv("AUTH_TOKEN", "dev-token-change-me")
    allowed_origins: tuple[str, ...] = tuple(
        os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost,http://localhost:80",
        ).split(",")
    )
    inference_device: str = os.getenv("INFERENCE_DEVICE", "cpu")
    face_blur_enabled: bool = os.getenv("FACE_BLUR_ENABLED", "true").lower() in ("true", "1", "yes")

    @classmethod
    def from_env(cls) -> "Settings":
        origins = tuple(
            origin.strip()
            for origin in os.getenv(
                "ALLOWED_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173,http://localhost,http://localhost:80",
            ).split(",")
            if origin.strip()
        )
        return cls(
            host=os.getenv("BACKEND_HOST", "0.0.0.0"),
            port=_integer("BACKEND_PORT", 8000, 1, 65535),
            model_path=os.getenv("MODEL_PATH", "yolo11n.pt"),
            confidence_threshold=_floating("CONFIDENCE_THRESHOLD", 0.35, 0.01, 0.99),
            frame_rate=_floating("FRAME_RATE", 3.0, 0.1, 30.0),
            max_frame_rate=_floating("MAX_FRAME_RATE", 5.0, 0.1, 60.0),
            max_frame_size=_integer("MAX_FRAME_SIZE", 2_000_000, 1024, 20_000_000),
            max_image_dimension=_integer("MAX_IMAGE_DIMENSION", 4096, 160, 8192),
            auth_token=os.getenv("AUTH_TOKEN", "dev-token-change-me"),
            allowed_origins=origins,
            inference_device=os.getenv("INFERENCE_DEVICE", "cpu"),
            face_blur_enabled=os.getenv("FACE_BLUR_ENABLED", "true").lower() in {"1", "true", "yes"},
        )


settings = Settings.from_env()
