# Application API

## Health

`GET /health` reports whether the application and detection model are ready, the
loaded model name, inference device, and whether server-side face blurring is on.
A degraded response is still a valid health response; `model_ready: false` means
live inference is unavailable.

## Live WebSocket

Connect to `/ws/live`. The first client message must be JSON:

```json
{"type":"auth","token":"<AUTH_TOKEN>"}
```

After authentication the server replies `{"type":"ready"}`. Send binary JPEG
frames (maximum size and dimensions are configured by `MAX_FRAME_SIZE` and
`MAX_IMAGE_DIMENSION`). Each accepted frame receives a JSON result containing
image dimensions, inference time, face-blur count, and detections. If a frame is
sent before the configured processing interval, the server replies
`{"type":"throttled"}`. Invalid frames receive a structured `error` response.

Detection boxes use pixel coordinates relative to the submitted JPEG, with
`x1,y1` as the top-left and `x2,y2` as the bottom-right. Categories are person,
car, motorcycle, bus, and truck. Vehicle make/model/color are not inferred.

## Processing model

The configured Ultralytics YOLO weights are loaded once at application startup.
The model instance is shared and inference is serialized; each WebSocket owns an
independent Supervision ByteTrack tracker. Face blurring is performed on the
decoded in-memory frame before inference. No frame or detection event is written
to persistent storage.
