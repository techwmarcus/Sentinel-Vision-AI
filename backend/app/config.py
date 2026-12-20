import math
import os
from dataclasses import dataclass
from urllib.parse import urlsplit


def _required(name: str) -> str:
    value = os.getenv(name)
    if value is None or not value.strip():
        raise RuntimeError(f"{name} is required and must be provided by Kubernetes ConfigMap")
    return value.strip()


def normalize_origin(origin: str) -> str:
    origin = origin.strip()
    parsed = urlsplit(origin)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
        raise ValueError(f"Invalid origin: {origin}")
    return f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"


def _integer(name: str, minimum: int, maximum: int) -> int:
    try:
        value = int(_required(name))
    except ValueError as error:
        raise ValueError(f"{name} must be an integer.") from error
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _floating(name: str, minimum: float, maximum: float) -> float:
    try:
        value = float(_required(name))
    except ValueError as error:
        raise ValueError(f"{name} must be a number.") from error
    if not math.isfinite(value) or not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}.")
    return value


@dataclass(frozen=True)
class Settings:
    host: str
    port: int
    model_path: str
    confidence_threshold: float
    frame_rate: float
    max_frame_rate: float
    max_frame_size: int
    max_image_dimension: int
    auth_token: str
    allowed_origins: tuple[str, ...]
    inference_device: str
    face_blur_enabled: bool

    @classmethod
    def from_env(cls) -> "Settings":
        origins = tuple(
            normalize_origin(origin)
            for origin in _required("ALLOWED_ORIGINS").split(",")
            if origin.strip()
        )
        if not origins:
            raise RuntimeError("ALLOWED_ORIGINS must contain at least one origin")

        return cls(
            host=_required("BACKEND_HOST"),
            port=_integer("BACKEND_PORT", 1, 65535),
            model_path=_required("MODEL_PATH"),
            confidence_threshold=_floating("CONFIDENCE_THRESHOLD", 0.01, 0.99),
            frame_rate=_floating("FRAME_RATE", 0.1, 30.0),
            max_frame_rate=_floating("MAX_FRAME_RATE", 0.1, 60.0),
            max_frame_size=_integer("MAX_FRAME_SIZE", 1024, 20_000_000),
            max_image_dimension=_integer("MAX_IMAGE_DIMENSION", 160, 8192),
            auth_token=_required("AUTH_TOKEN"),
            allowed_origins=origins,
            inference_device=_required("INFERENCE_DEVICE"),
            face_blur_enabled=_required("FACE_BLUR_ENABLED").lower() in {"1", "true", "yes"},
        )


settings = Settings.from_env()
