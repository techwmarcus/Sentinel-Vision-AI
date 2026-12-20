import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, RefreshCw, SwitchCamera } from "lucide-react";
import { useCamera } from "../hooks/useCamera";
import { useLiveStream } from "../hooks/useLiveStream";
import { transformBoundingBox } from "../services/geometry";
import type { ConnectionState, Detection, FrameResult } from "../types/detection";

interface LiveCameraProps {
  onDetections?: (detections: Detection[]) => void;
  onConnectionChange?: (connection: ConnectionState) => void;
  onCameraChange?: (active: boolean) => void;
}

const categoryColors = ["#75e6da", "#c6dd71", "#82aaff", "#f2a65a", "#d79bf2"];

export default function LiveCamera({ onDetections, onConnectionChange, onCameraChange }: LiveCameraProps) {
  const camera = useCamera();
  const [streamRequested, setStreamRequested] = useState(false);
  const [latestResult, setLatestResult] = useState<FrameResult | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [streamError, setStreamError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const autoStartAttempted = useRef(false);
  const video = camera.videoRef.current;

  const handleResult = useCallback((result: FrameResult) => {
    if (result.type !== "result") return;
    setLatestResult(result);
    onDetections?.(result.detections ?? []);
  }, [onDetections]);

  const { connectionState, stop: stopSocket } = useLiveStream({
    video,
    active: streamRequested && camera.isCameraOn,
    onResult: handleResult,
    onError: setStreamError,
  });

  useEffect(() => onConnectionChange?.(connectionState), [connectionState, onConnectionChange]);
  useEffect(() => onCameraChange?.(camera.isCameraOn), [camera.isCameraOn, onCameraChange]);

  const start = useCallback(async () => {
    setIsStarting(true);
    setStreamError("");
    const started = await camera.startCamera();
    setStreamRequested(started);
    setIsStarting(false);
  }, [camera.startCamera]);

  useEffect(() => {
    if (autoStartAttempted.current) return;
    autoStartAttempted.current = true;
    void start();
  }, [start]);

  useEffect(() => () => {
    stopSocket();
    camera.stopCamera();
  }, [camera.stopCamera, stopSocket]);

  const switchCamera = useCallback(async () => {
    setIsStarting(true);
    setStreamError("");
    await camera.switchCamera();
    setIsStarting(false);
  }, [camera.switchCamera]);

  const selected = camera.devices.find((device) => device.deviceId === camera.selectedDeviceId);
  const selectedLabel = (selected?.label ?? "").toLowerCase();
  const mirrored = camera.facingMode === "user" || /front|user|facetime|selfie/.test(selectedLabel);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pixelRatio = window.devicePixelRatio || 1;
      const width = Math.round(rect.width * pixelRatio);
      const height = Math.round(rect.height * pixelRatio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);
      const imageWidth = latestResult?.image_width ?? 0;
      const imageHeight = latestResult?.image_height ?? 0;
      if (!imageWidth || !imageHeight) return;

      for (const [index, detection] of (latestResult?.detections ?? []).entries()) {
        const box = transformBoundingBox(
          detection.bounding_box,
          imageWidth,
          imageHeight,
          rect.width,
          rect.height,
          mirrored,
          true,
        );
        const color = categoryColors[index % categoryColors.length];
        context.strokeStyle = color;
        context.lineWidth = 1.5;
        context.strokeRect(box.x, box.y, box.width, box.height);

        const caption = `${detection.category} ${(detection.confidence * 100).toFixed(0)}%`;
        context.font = "600 11px Inter, ui-sans-serif, system-ui, sans-serif";
        const textWidth = context.measureText(caption).width;
        const labelWidth = textWidth + 12;
        const labelHeight = 20;
        const labelX = Math.min(Math.max(box.x, 4), rect.width - labelWidth - 4);
        const labelY = Math.max(4, box.y - 23);
        context.fillStyle = "rgba(12, 14, 12, 0.72)";
        context.beginPath();
        context.roundRect(labelX, labelY, labelWidth, labelHeight, 5);
        context.fill();
        context.fillStyle = "#ffffff";
        context.textBaseline = "middle";
        context.fillText(caption, labelX + 6, labelY + labelHeight / 2 + 0.5);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [latestResult, mirrored]);

  return (
    <main className="camera-app">
      <div className="camera-stage">
        <video ref={camera.videoRef} className={mirrored ? "mirrored" : ""} autoPlay muted playsInline aria-label="Live camera preview" />
        <canvas ref={canvasRef} className="detection-overlay" aria-hidden="true" />

        {!camera.isCameraOn && (
          <button className="camera-start" onClick={start} disabled={isStarting}>
            {isStarting ? <LoaderCircle className="spin" size={24} /> : <span className="start-ring" />}
            <span>{isStarting ? "Starting" : "Start camera"}</span>
          </button>
        )}

        {(camera.cameraError || streamError) && !camera.isCameraOn && (
          <div className="camera-error" role="alert">{camera.cameraError || streamError}</div>
        )}

        {camera.isCameraOn && (
          <>
            {camera.devices.length > 1 && (
              <button
                className="camera-switch"
                onClick={switchCamera}
                disabled={isStarting}
                aria-label="Switch camera"
                title="Switch camera"
              >
                {isStarting ? <LoaderCircle className="spin" size={21} /> : <SwitchCamera size={21} />}
              </button>
            )}
            {connectionState === "connecting" && (
              <div className="camera-loading" aria-label="Connecting"><LoaderCircle className="spin" size={18} /></div>
            )}
            {camera.devices.length === 0 && (
              <button className="camera-switch" onClick={camera.refreshDevices} aria-label="Refresh cameras">
                <RefreshCw size={20} />
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
