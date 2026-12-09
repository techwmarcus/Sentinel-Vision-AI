import numpy as np

from app.face_detector import FaceDetector


class PrivacyProcessor:
    def __init__(self, enabled: bool = True) -> None:
        self._face_detector = FaceDetector() if enabled else None

    def prepare(self, image: np.ndarray) -> tuple[np.ndarray, int]:
        if self._face_detector is None:
            return image, 0
        return self._face_detector.blur(image)
