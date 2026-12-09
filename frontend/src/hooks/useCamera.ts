import { useCallback, useEffect, useRef, useState } from "react";

export interface CameraDevice {
  deviceId: string;
  label: string;
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [isCameraOn, setIsCameraOn] = useState(false);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setCameraError("Camera access is not available in this browser or page context.");
      return;
    }
    try {
      const cameras = (await navigator.mediaDevices.enumerateDevices())
        .filter((device) => device.kind === "videoinput")
        .map((device, index) => ({
          deviceId: device.deviceId,
          label: device.label || `Camera ${index + 1}`,
        }));
      setDevices(cameras);
      setSelectedDeviceId((current) =>
        cameras.some((camera) => camera.deviceId === current)
          ? current
          : (cameras[0]?.deviceId ?? ""),
      );
    } catch (error) {
      setCameraError(error instanceof Error ? error.message : "Unable to enumerate cameras.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("This browser does not support camera access.");
      return false;
    }
    setCameraError("");
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : {}),
          width: { ideal: 1280 },
          height: { ideal: 720 },
          ...(!selectedDeviceId ? { facingMode: { ideal: "environment" as const } } : {}),
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsCameraOn(true);
      await refreshDevices();
      return true;
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      const message =
        name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in your browser settings."
          : name === "NotFoundError"
            ? "No camera was found on this device."
            : error instanceof Error
              ? error.message
              : "Unable to start the camera.";
      setCameraError(message);
      stopCamera();
      return false;
    }
  }, [refreshDevices, selectedDeviceId, stopCamera]);

  useEffect(() => {
    void refreshDevices();
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [refreshDevices]);

  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (!track) return;
    const handleEnded = () => {
      setIsCameraOn(false);
      setCameraError("The camera disconnected.");
    };
    track.addEventListener("ended", handleEnded);
    return () => track.removeEventListener("ended", handleEnded);
  }, [isCameraOn]);

  return {
    videoRef,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    cameraError,
    isCameraOn,
    startCamera,
    stopCamera,
    refreshDevices,
  };
}
