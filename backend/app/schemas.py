from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, model_validator


class BoundingBox(BaseModel):
    x1: float = Field(ge=0)
    y1: float = Field(ge=0)
    x2: float = Field(ge=0)
    y2: float = Field(ge=0)

    @model_validator(mode="after")
    def validate_order(self) -> "BoundingBox":
        if self.x2 < self.x1 or self.y2 < self.y1:
            raise ValueError("Bounding box end coordinates must not precede start coordinates.")
        return self


class Detection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str
    confidence: float = Field(ge=0, le=1)
    tracking_id: int | None
    bounding_box: BoundingBox
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class FrameResponse(BaseModel):
    type: str = "result"
    detections: list[Detection] = Field(default_factory=list)
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)
    inference_ms: float = Field(ge=0)
    face_blur_count: int = Field(ge=0)


class HealthResponse(BaseModel):
    status: str
    app_ready: bool
    model_ready: bool
    model_name: str
    inference_device: str
    face_blur_enabled: bool


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
