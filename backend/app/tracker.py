import numpy as np


class Tracker:
    """A session-scoped ByteTrack wrapper."""

    def __init__(self) -> None:
        import supervision as sv

        self._supervision = sv
        self._tracker = sv.ByteTrack()

    def update(
        self,
        boxes: np.ndarray,
        confidences: np.ndarray,
        class_ids: np.ndarray,
    ) -> list[int | None]:
        sv = self._supervision
        detections = sv.Detections(
            xyxy=boxes.astype(np.float32, copy=False).reshape((-1, 4)),
            confidence=confidences.astype(np.float32, copy=False),
            class_id=class_ids.astype(np.int32, copy=False),
        )
        tracked = self._tracker.update_with_detections(detections)
        if tracked.tracker_id is None:
            return [None] * len(boxes)
        aligned_ids: list[int | None] = [None] * len(boxes)
        matched: set[int] = set()
        for tracked_box, tracked_class, track_id in zip(
            tracked.xyxy,
            tracked.class_id if tracked.class_id is not None else [None] * len(tracked.xyxy),
            tracked.tracker_id,
        ):
            if track_id is None or int(track_id) < 0:
                continue
            best_index = -1
            best_overlap = 0.0
            for index, (candidate, class_id) in enumerate(zip(boxes, class_ids)):
                if index in matched or (tracked_class is not None and int(class_id) != int(tracked_class)):
                    continue
                left = max(float(candidate[0]), float(tracked_box[0]))
                top = max(float(candidate[1]), float(tracked_box[1]))
                right = min(float(candidate[2]), float(tracked_box[2]))
                bottom = min(float(candidate[3]), float(tracked_box[3]))
                intersection = max(0.0, right - left) * max(0.0, bottom - top)
                area_candidate = max(0.0, candidate[2] - candidate[0]) * max(0.0, candidate[3] - candidate[1])
                area_tracked = max(0.0, tracked_box[2] - tracked_box[0]) * max(0.0, tracked_box[3] - tracked_box[1])
                union = area_candidate + area_tracked - intersection
                overlap = intersection / union if union else 0.0
                if overlap > best_overlap:
                    best_overlap = overlap
                    best_index = index
            if best_index >= 0 and best_overlap >= 0.5:
                aligned_ids[best_index] = int(track_id)
                matched.add(best_index)
        return aligned_ids
