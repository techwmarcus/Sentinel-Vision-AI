import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CircleStop, LoaderCircle, Radio, RefreshCw, ShieldCheck } from "lucide-react";
import { useCamera } from "../hooks/useCamera";
import { useLiveStream } from "../hooks/useLiveStream";
import { transformBoundingBox } from "../services/geometry";
import type { ConnectionState, Detection, FrameResult } from "../types/detection";

interface LiveCameraProps {
  onDetections: (detections: Detection[]) => void;
  onConnectionChange: (connection: ConnectionState) => void;
  onCameraChange: (active: boolean) => void;
}

export default function LiveCamera({
  onDetections,
  onConnectionChange,
  onCameraChange,
}: LiveCameraProps) {
  const camera = useCamera();
  const [streamRequested, setStreamRequested] = useState(false);
  const [latestResult, setLatestResult] = useState<FrameResult | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [streamError, setStreamError] = useState("");
  const videoRef = camera.videoRef;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const video = videoRef.current;
  const cameraErrorSetter = useCallback((message: string) => setStreamError(message), []);
  const handleResult = useCallback(
    (result: FrameResult) => {
      if (result.type !== "result") return;
      setLatestResult(result);
      onDetections(result.detections ?? []);
    },
    [onDetections],
  );
  const { connectionState, stop: stopSocket } = useLiveStream({
    video,
    active: streamRequested && camera.isCameraOn,
    onResult: handleResult,
    onError: cameraErrorSetter,
  });

  useEffect(() => onConnectionChange(connectionState), [connectionState, onConnectionChange]);
  useEffect(() => onCameraChange(camera.isCameraOn), [camera.isCameraOn, onCameraChange]);

  const stop = useCallback(() => {
    setStreamRequested(false);
    stopSocket();
    camera.stopCamera();
    setLatestResult(null);
  }, [camera.stopCamera, stopSocket]);

  const start = useCallback(async () => {
    setIsStarting(true);
    setStreamError("");
    const started = await camera.startCamera();
    if (started) setStreamRequested(true);
    setIsStarting(false);
  }, [camera.startCamera]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const videoElement = videoRef.current;
    if (!canvas || !videoElement) return;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pixelRatio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(rect.width * pixelRatio) ||
          canvas.height !== Math.round(rect.height * pixelRatio)) {
        canvas.width = Math.round(rect.width * pixelRatio);
        canvas.height = Math.round(rect.height * pixelRatio);
      }
      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);
      const imageWidth = latestResult?.image_width ?? 0;
      const imageHeight = latestResult?.image_height ?? 0;
      if (!imageWidth || !imageHeight) return;
      for (const detection of latestResult?.detections ?? []) {
        const box = transformBoundingBox(
          detection.bounding_box,
          imageWidth,
          imageHeight,
          rect.width,
          rect.height,
        );
        context.strokeStyle = detection.category === "person" ? "#c8e86c" : "#71d7c2";
        context.lineWidth = 2;
        context.strokeRect(box.x, box.y, box.width, box.height);
        const caption = `${detection.category} ${(detection.confidence * 100).toFixed(0)}%`;
        context.font = "600 12px Inter, sans-serif";
        const labelWidth = context.measureText(caption).width + 12;
        context.fillStyle = detection.category === "person" ? "#c8e86c" : "#71d7c2";
        context.fillRect(box.x, Math.max(0, box.y - 22), labelWidth, 20);
        context.fillStyle = "#101510";
        context.fillText(caption, box.x + 6, Math.max(14, box.y - 8));
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [latestResult, videoRef]);

  useEffect(() => {
    const videoElement = videoRef.current;
    if (!videoElement) return;
    const onEnded = () => {
      setStreamRequested(false);
      setStreamError("The camera disconnected.");
    };
    videoElement.addEventListener("emptied", onEnded);
    return () => videoElement.removeEventListener("emptied", onEnded);
  }, [videoRef]);

  const stateLabel = {
    disconnected: "Offline",
    connecting: "Connecting",
    connected: "Live",
    error: "Connection issue",
  }[connectionState];

  return (
    <section className="card camera-card">
      <div className="card-heading">
        <div>
          <div className="eyebrow">LIVE CAMERA</div>
          <h2>Live detection</h2>
        </div>
        <span className={`connection-pill ${connectionState}`}>
          <span className="status-dot" /> {stateLabel}
        </span>
      </div>
      <div className="camera-controls">
        <label className="select-wrap">
          <Camera size={16} aria-hidden="true" />
          <select
            aria-label="Select camera"
            value={camera.selectedDeviceId}
            disabled={camera.isCameraOn}
            onChange={(event) => camera.setSelectedDeviceId(event.target.value)}
          >
            {camera.devices.length === 0 && <option value="">No camera detected</option>}
            {camera.devices.map((device) => (
              <option key={device.deviceId} value={device.deviceId}>{device.label}</option>
            ))}
          </select>
        </label>
        {!camera.isCameraOn ? (
          <button className="button button-primary" disabled={isStarting} onClick={() => void start()}>
            {isStarting ? <LoaderCircle className="spin" size={16} /> : <Radio size={16} />}
            {isStarting ? "Starting" : "Start camera"}
          </button>
        ) : (
          <button className="button button-danger" onClick={stop}>
            <CircleStop size={16} /> Stop
          </button>
        )}
        <button className="icon-button" aria-label="Refresh cameras" onClick={() => void camera.refreshDevices()}>
          <RefreshCw size={16} />
        </button>
      </div>
      <div className="video-stage">
        <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" />
        <canvas ref={canvasRef} aria-hidden="true" />
        {!camera.isCameraOn && (
          <div className="camera-empty">
            <div className="camera-empty-icon"><Camera size={27} /></div>
            <strong>Camera feed is stopped</strong>
            <span>Start a camera to begin real-time analysis</span>
          </div>
        )}
        {camera.isCameraOn && connectionState !== "connected" && (
          <div className="video-status"><LoaderCircle size={15} className="spin" /> Connecting to inference</div>
        )}
        <div className="privacy-badge"><ShieldCheck size={14} /> Live frames · No video stored</div>
        {latestResult?.face_blur_count ? (
          <span className="blur-count">{latestResult.face_blur_count} face{latestResult.face_blur_count === 1 ? "" : "s"} blurred</span>
        ) : null}
      </div>
      {(camera.cameraError || streamError) && (
        <div className="inline-error" role="alert">{camera.cameraError || streamError}</div>
      )}
      <div className="camera-footnote">
        <span>{latestResult?.image_width ?? 640} × {latestResult?.image_height ?? "—"} px</span>
        <span>JPEG · Live frames only</span>
      </div>
    </section>
  );
}
