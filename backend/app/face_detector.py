import cv2
import numpy as np


class FaceDetector:
    def __init__(self) -> None:
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        self._cascade = cv2.CascadeClassifier(cascade_path)
        if self._cascade.empty():
            raise RuntimeError(f"Unable to load OpenCV face cascade: {cascade_path}")

    def blur(self, image: np.ndarray) -> tuple[np.ndarray, int]:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        faces = self._cascade.detectMultiScale(
            gray,
            scaleFactor=1.1,
            minNeighbors=5,
            minSize=(24, 24),
        )
        if len(faces) == 0:
            return image, 0

        blurred = image.copy()
        for x, y, width, height in faces:
            face = blurred[y : y + height, x : x + width]
            kernel_width = max(15, (width // 7) | 1)
            kernel_height = max(15, (height // 7) | 1)
            blurred[y : y + height, x : x + width] = cv2.GaussianBlur(
                face,
                (kernel_width, kernel_height),
                0,
            )
        return blurred, len(faces)
