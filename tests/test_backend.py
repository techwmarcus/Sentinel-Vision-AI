import cv2
import numpy as np
import pytest
import sys
from types import ModuleType, SimpleNamespace
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.main import create_app
from app.config import Settings
from app.detector import VisionEngine
from app.schemas import BoundingBox, Detection
from app.websocket import InvalidFrame, decode_jpeg


class FakeEngine:
    ready = True
    model_name = "test-model"

    def __init__(self) -> None:
        self.tracker_count = 0

    def new_tracker(self):
        self.tracker_count += 1
        return object()

    def infer(self, image, tracker):
        height, width = image.shape[:2]
        detection = Detection(
            category="person",
            confidence=0.91,
            tracking_id=7,
            bounding_box=BoundingBox(x1=1, y1=2, x2=width - 1, y2=height - 2),
        )
        return [detection], 4.2


def jpeg_frame(width: int = 64, height: int = 48) -> bytes:
    image = np.zeros((height, width, 3), dtype=np.uint8)
    success, encoded = cv2.imencode(".jpg", image)
    assert success
    return encoded.tobytes()


def make_client(frame_rate: float = 30) -> tuple[TestClient, FakeEngine]:
    engine = FakeEngine()
    settings = Settings(
        host="0.0.0.0",
        port=8000,
        model_path="yolo11n.pt",
        confidence_threshold=0.35,
        auth_token="test-token",
        frame_rate=frame_rate,
        max_frame_rate=frame_rate,
        max_frame_size=100_000,
        max_image_dimension=1000,
        allowed_origins=("http://localhost:80",),
        inference_device="cpu",
        face_blur_enabled=False,
    )
    return TestClient(create_app(settings, engine)), engine


def test_image_decode_and_size_validation() -> None:
    image = decode_jpeg(jpeg_frame(), max_frame_size=100_000, max_dimension=100)
    assert image.shape == (48, 64, 3)

    with pytest.raises(InvalidFrame, match="complete JPEG"):
        decode_jpeg(b"not-a-jpeg", max_frame_size=100_000, max_dimension=100)
    with pytest.raises(InvalidFrame, match="size limit"):
        decode_jpeg(jpeg_frame(), max_frame_size=10, max_dimension=100)
    with pytest.raises(InvalidFrame, match="dimensions"):
        decode_jpeg(jpeg_frame(), max_frame_size=100_000, max_dimension=32)


def test_jpeg_dimension_limit_is_checked_before_decode() -> None:
    oversized_header = (
        b"\xff\xd8\xff\xc0\x00\x11\x08"
        + (2000).to_bytes(2, "big")
        + (2000).to_bytes(2, "big")
        + b"\x03\x01\x11\x00\x02\x11\x00\x03\x11\x00\xff\xd9"
    )
    with pytest.raises(InvalidFrame, match="dimensions"):
        decode_jpeg(oversized_header, max_frame_size=100_000, max_dimension=1000)


def test_detection_response_schema_rejects_invalid_values() -> None:
    detection = Detection(
        category="car",
        confidence=0.8,
        tracking_id=None,
        bounding_box=BoundingBox(x1=0, y1=0, x2=20, y2=10),
    )
    assert detection.category == "car"
    with pytest.raises(ValueError):
        Detection(
            category="car",
            confidence=1.5,
            tracking_id=None,
            bounding_box=BoundingBox(x1=0, y1=0, x2=20, y2=10),
        )
    with pytest.raises(ValueError, match="coordinates"):
        BoundingBox(x1=20, y1=0, x2=10, y2=10)


def test_vision_engine_uses_supported_classes_and_tracker_ids(monkeypatch) -> None:
    class Tensor:
        def __init__(self, value):
            self.value = np.asarray(value)

        def cpu(self):
            return self

        def numpy(self):
            return self.value

    class Model:
        names = {0: "truck", 1: "person", 2: "bus", 3: "car", 4: "motorcycle", 5: "cat"}

        def predict(self, **kwargs):
            self.classes = kwargs["classes"]
            class Boxes:
                xyxy = Tensor([[0, 0, 20, 15], [2, 3, 25, 30]])
                conf = Tensor([0.88, 0.94])
                cls = Tensor([0, 1])

                def __len__(self):
                    return 2

            boxes = Boxes()
            return [SimpleNamespace(boxes=boxes)]

    model = Model()
    fake_ultralytics = ModuleType("ultralytics")
    fake_ultralytics.YOLO = lambda _path: model
    monkeypatch.setitem(sys.modules, "ultralytics", fake_ultralytics)
    engine = VisionEngine("fixture.pt")
    engine.load()

    class TrackerStub:
        def update(self, boxes, confidences, class_ids):
            assert len(boxes) == len(confidences) == len(class_ids) == 2
            return [21, 22]

    detections, _ = engine.infer(np.zeros((40, 50, 3), dtype=np.uint8), TrackerStub())
    assert model.classes == [0, 1, 2, 3, 4, 5]
    assert [detection.category for detection in detections] == ["truck", "person"]
    assert [detection.tracking_id for detection in detections] == [21, 22]


def test_health_reports_application_model_and_privacy_readiness() -> None:
    client, _ = make_client()
    with client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ready",
        "app_ready": True,
        "model_ready": True,
        "model_name": "test-model",
        "inference_device": "cpu",
        "face_blur_enabled": False,
    }


def test_configured_allowed_origins_include_localhost_port_80(monkeypatch) -> None:
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:80")
    settings = Settings.from_env()
    client = TestClient(create_app(settings, FakeEngine()))

    with client:
        response = client.get("/health", headers={"Origin": "http://localhost:80"})

    assert response.headers["access-control-allow-origin"] == "http://localhost:80"


def test_websocket_requires_authentication() -> None:
    client, _ = make_client()
    with client:
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/ws/live") as websocket:
                websocket.receive_json()


def test_websocket_streams_live_jpeg_and_returns_detection() -> None:
    client, engine = make_client()
    with client:
        with client.websocket_connect("/ws/live") as websocket:
            websocket.send_json({"type": "auth", "token": "test-token"})
            assert websocket.receive_json() == {"type": "ready"}
            websocket.send_bytes(jpeg_frame())
            result = websocket.receive_json()
    assert result["type"] == "result"
    assert result["image_width"] == 64
    assert result["image_height"] == 48
    assert result["detections"][0]["category"] == "person"
    assert result["detections"][0]["tracking_id"] == 7
    assert engine.tracker_count == 1


def test_websocket_reports_invalid_frames_and_disconnects_cleanly() -> None:
    client, engine = make_client()
    with client:
        with client.websocket_connect("/ws/live") as websocket:
            websocket.send_json({"type": "auth", "token": "test-token"})
            assert websocket.receive_json()["type"] == "ready"
            websocket.send_bytes(b"bad")
            assert websocket.receive_json()["type"] == "error"
    assert engine.tracker_count == 1


def test_websocket_throttles_frames() -> None:
    client, _ = make_client(frame_rate=0.1)
    with client:
        with client.websocket_connect("/ws/live") as websocket:
            websocket.send_json({"type": "auth", "token": "test-token"})
            assert websocket.receive_json()["type"] == "ready"
            websocket.send_bytes(jpeg_frame())
            assert websocket.receive_json()["type"] == "result"
            websocket.send_bytes(jpeg_frame())
            assert websocket.receive_json() == {"type": "throttled"}
