import logging
import threading
import time
from datetime import datetime, timezone

import numpy as np

from app.schemas import BoundingBox, Detection
from app.tracker import Tracker

logger = logging.getLogger(__name__)


COCO_DISPLAY_NAMES = {
    "cell phone": "phone",
    "tv": "monitor",
    "remote": "remote",
    "keyboard": "keyboard",
    "mouse": "mouse",
    "laptop": "laptop",
    "bottle": "bottle",
    "book": "book",
    "clock": "clock",
    "head phones": "headphones",
}


class VisionEngine:
    def __init__(
        self,
        model_path: str,
        confidence_threshold: float = 0.35,
        device: str = "cpu",
    ) -> None:
        self.model_path = model_path
        self.confidence_threshold = confidence_threshold
        self.device = device
        self.model_name = model_path
        self._class_names: dict[int, str] = {}
        self._model = None
        self._inference_lock = threading.Lock()

    @property
    def ready(self) -> bool:
        return self._model is not None

    def load(self) -> None:
        from ultralytics import YOLO

        model = YOLO(self.model_path)
        model_name = str(getattr(model, "model_name", None) or self.model_path)
        model_names = model.names
        name_by_id = model_names if isinstance(model_names, dict) else dict(enumerate(model_names))
        self._class_names = {
            int(class_id): COCO_DISPLAY_NAMES.get(str(name).lower(), str(name).lower())
            for class_id, name in name_by_id.items()
        }
        if not self._class_names:
            raise RuntimeError("The configured model has no detection classes.")
        self._model = model
        self.model_name = model_name
        logger.info("Loaded detection model %s on %s", self.model_name, self.device)

    def new_tracker(self) -> Tracker:
        return Tracker()

    def infer(self, image: np.ndarray, tracker: Tracker) -> tuple[list[Detection], float]:
        if self._model is None:
            raise RuntimeError("The detection model is not ready.")
        started = time.perf_counter()
        with self._inference_lock:
            results = self._model.predict(
                source=image,
                conf=self.confidence_threshold,
                classes=list(self._class_names),
                imgsz=960,
                iou=0.5,
                device=self.device,
                verbose=False,
            )
        result = results[0]
        if result.boxes is None or len(result.boxes) == 0:
            boxes = np.empty((0, 4), dtype=np.float32)
            confidence = np.empty((0,), dtype=np.float32)
            class_ids = np.empty((0,), dtype=np.int32)
        else:
            boxes = result.boxes.xyxy.cpu().numpy().astype(np.float32)
            confidence = result.boxes.conf.cpu().numpy().astype(np.float32)
            class_ids = result.boxes.cls.cpu().numpy().astype(np.int32)

        track_ids = tracker.update(boxes, confidence, class_ids)
        timestamp = datetime.now(timezone.utc)
        detections = [
            Detection(
                category=self._class_names[int(class_id)],
                confidence=float(score),
                tracking_id=track_ids[index] if index < len(track_ids) else None,
                bounding_box=BoundingBox(
                    x1=max(0.0, float(box[0])),
                    y1=max(0.0, float(box[1])),
                    x2=max(0.0, float(box[2])),
                    y2=max(0.0, float(box[3])),
                ),
                timestamp=timestamp,
            )
            for index, (box, score, class_id) in enumerate(zip(boxes, confidence, class_ids))
        ]
        return detections, (time.perf_counter() - started) * 1000
