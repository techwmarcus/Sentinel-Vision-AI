import sys
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

os.environ.setdefault("BACKEND_HOST", "0.0.0.0")
os.environ.setdefault("BACKEND_PORT", "8000")
os.environ.setdefault("MODEL_PATH", "yolo11n.pt")
os.environ.setdefault("CONFIDENCE_THRESHOLD", "0.35")
os.environ.setdefault("FRAME_RATE", "3.0")
os.environ.setdefault("MAX_FRAME_RATE", "5.0")
os.environ.setdefault("MAX_FRAME_SIZE", "2000000")
os.environ.setdefault("MAX_IMAGE_DIMENSION", "4096")
os.environ.setdefault("AUTH_TOKEN", "test-token")
os.environ.setdefault(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost,http://localhost:80",
)
os.environ.setdefault("INFERENCE_DEVICE", "cpu")
os.environ.setdefault("FACE_BLUR_ENABLED", "true")
