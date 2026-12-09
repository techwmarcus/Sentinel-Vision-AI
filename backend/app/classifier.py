from dataclasses import dataclass


@dataclass(frozen=True)
class VehicleAttributes:
    make: str | None = None
    model: str | None = None
    color: str | None = None
    body_type: str | None = None


class VehicleClassifier:
    """Interface for future vehicle attributes; generic detections are not make/model labels."""

    def classify(self, image, bounding_box) -> VehicleAttributes:
        return VehicleAttributes()


COCO_CLASS_NAMES = {
    0: "person",
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}

VEHICLE_CLASS_IDS = frozenset({2, 3, 5, 7})
