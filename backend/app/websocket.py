import hmac
import asyncio
import json
import logging
import time
from urllib.parse import urlsplit

import cv2
import numpy as np
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.concurrency import run_in_threadpool

from app.config import Settings
from app.schemas import FrameResponse

logger = logging.getLogger(__name__)
router = APIRouter()


def _normalize_origin(origin: str) -> str | None:
    try:
        parsed = urlsplit(origin.strip())
    except ValueError:
        return None
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
        return None
    return f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"


class InvalidFrame(ValueError):
    pass


def _jpeg_dimensions(payload: bytes) -> tuple[int, int]:
    offset = 2
    sof_markers = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}
    while offset < len(payload) - 1:
        if payload[offset] != 0xFF:
            raise InvalidFrame("JPEG header contains an invalid marker.")
        while offset < len(payload) and payload[offset] == 0xFF:
            offset += 1
        if offset >= len(payload):
            break
        marker = payload[offset]
        offset += 1
        if marker in {0xD8, 0xD9, 0x01} or 0xD0 <= marker <= 0xD7:
            continue
        if offset + 2 > len(payload):
            break
        segment_length = int.from_bytes(payload[offset : offset + 2], "big")
        if segment_length < 2 or offset + segment_length > len(payload):
            raise InvalidFrame("JPEG header contains an invalid segment.")
        if marker in sof_markers:
            if segment_length < 7:
                raise InvalidFrame("JPEG frame header is incomplete.")
            height = int.from_bytes(payload[offset + 3 : offset + 5], "big")
            width = int.from_bytes(payload[offset + 5 : offset + 7], "big")
            return width, height
        if marker == 0xDA:
            break
        offset += segment_length
    raise InvalidFrame("JPEG frame dimensions could not be read.")


def decode_jpeg(payload: bytes, max_frame_size: int, max_dimension: int) -> np.ndarray:
    if not payload:
        raise InvalidFrame("Frame payload is empty.")
    if len(payload) > max_frame_size:
        raise InvalidFrame("Frame payload exceeds the configured size limit.")
    if len(payload) < 4 or payload[:2] != b"\xff\xd8" or payload[-2:] != b"\xff\xd9":
        raise InvalidFrame("Frame payload is not a complete JPEG image.")
    width, height = _jpeg_dimensions(payload)
    if width < 1 or height < 1 or width > max_dimension or height > max_dimension:
        raise InvalidFrame("Image dimensions are outside the configured limits.")
    encoded = np.frombuffer(payload, dtype=np.uint8)
    image = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
    if image is None or image.ndim != 3:
        raise InvalidFrame("JPEG image could not be decoded.")
    height, width = image.shape[:2]
    if width < 1 or height < 1 or width > max_dimension or height > max_dimension:
        raise InvalidFrame("Image dimensions are outside the configured limits.")
    return image


@router.websocket("/ws/live")
async def live_socket(websocket: WebSocket) -> None:
    settings: Settings = websocket.app.state.settings
    request_origin = websocket.headers.get("origin")
    normalized_origin = _normalize_origin(request_origin) if request_origin else None
    allowed_origins = {_normalize_origin(origin) for origin in settings.allowed_origins}
    if request_origin and (normalized_origin is None or normalized_origin not in allowed_origins):
        logger.warning("Rejected WebSocket origin %r", request_origin)
        await websocket.close(code=1008, reason="Origin is not allowed")
        return
    await websocket.accept()
    try:
        auth_message = json.loads(await asyncio.wait_for(websocket.receive_text(), timeout=5))
    except WebSocketDisconnect:
        return
    except (asyncio.TimeoutError, json.JSONDecodeError, RuntimeError, KeyError):
        await websocket.close(code=1008, reason="Authentication required")
        return

    token = auth_message.get("token", "") if isinstance(auth_message, dict) else ""
    if (
        not isinstance(auth_message, dict)
        or auth_message.get("type") != "auth"
        or not settings.auth_token
        or not isinstance(token, str)
        or not hmac.compare_digest(token, settings.auth_token)
    ):
        await websocket.close(code=1008, reason="Authentication required")
        return

    engine = websocket.app.state.engine
    if engine is None or not engine.ready:
        await websocket.close(code=1013, reason="Detection model is not ready")
        return

    await websocket.send_json({"type": "ready"})
    tracker = engine.new_tracker()
    privacy = websocket.app.state.privacy
    min_interval = 1.0 / min(settings.frame_rate, settings.max_frame_rate)
    last_received = 0.0
    try:
        while True:
            payload = await websocket.receive_bytes()
            now = time.monotonic()
            if now - last_received < min_interval:
                await websocket.send_json({"type": "throttled"})
                continue
            last_received = now
            try:
                image = await run_in_threadpool(
                    decode_jpeg,
                    payload,
                    settings.max_frame_size,
                    settings.max_image_dimension,
                )
            except InvalidFrame as error:
                await websocket.send_json({"type": "error", "error": str(error)})
                continue

            try:
                safe_image, face_count = await run_in_threadpool(privacy.prepare, image)
                detections, inference_ms = await run_in_threadpool(engine.infer, safe_image, tracker)
                response = FrameResponse(
                    detections=detections,
                    image_width=int(image.shape[1]),
                    image_height=int(image.shape[0]),
                    inference_ms=inference_ms,
                    face_blur_count=face_count,
                )
                await websocket.send_json(response.model_dump(mode="json"))
            except Exception:
                logger.exception("Frame inference failed")
                await websocket.send_json(
                    {"type": "error", "error": "Frame inference failed; see backend logs."}
                )
    except WebSocketDisconnect:
        logger.info("Live camera session disconnected")
