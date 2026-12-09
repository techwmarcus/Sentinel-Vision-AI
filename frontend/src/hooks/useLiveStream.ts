import { useCallback, useEffect, useRef, useState } from "react";
import { config } from "../services/config";
import type { ConnectionState, FrameResult } from "../types/detection";

interface StreamOptions {
  video: HTMLVideoElement | null;
  active: boolean;
  onResult: (result: FrameResult) => void;
  onError: (message: string) => void;
}

export function useLiveStream({ video, active, onResult, onError }: StreamOptions) {
  const socketRef = useRef<WebSocket | null>(null);
  const frameTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);
  const activeRef = useRef(active);
  const resultRef = useRef(onResult);
  const errorRef = useRef(onError);
  const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");

  useEffect(() => {
    activeRef.current = active;
    resultRef.current = onResult;
    errorRef.current = onError;
  }, [active, onError, onResult]);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (frameTimerRef.current !== null) window.clearTimeout(frameTimerRef.current);
    if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
    frameTimerRef.current = null;
    retryTimerRef.current = null;
    const socket = socketRef.current;
    socketRef.current = null;
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close(1000, "Camera stopped");
    setConnectionState("disconnected");
  }, []);

  useEffect(() => {
    if (!active || !video) {
      stop();
      return stop;
    }
    activeRef.current = true;
    let disposed = false;
    let captureCanvas: HTMLCanvasElement | null = null;

    const connect = () => {
      if (disposed || !activeRef.current) return;
      setConnectionState("connecting");
      const socket = new WebSocket(
        config.websocketUrl,
      );
      socket.binaryType = "arraybuffer";
      socketRef.current = socket;
      socket.onopen = () => {
        retryCountRef.current = 0;
        setConnectionState("connected");
        socket.send(JSON.stringify({ type: "auth", token: config.authToken }));
      };
      const startCapturing = () => {
        captureCanvas = document.createElement("canvas");
        const context = captureCanvas.getContext("2d");
        const capture = () => {
          if (!activeRef.current || socket.readyState !== WebSocket.OPEN || !context) return;
          if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
            const scale = Math.min(1, config.frameWidth / video.videoWidth);
            captureCanvas!.width = Math.round(video.videoWidth * scale);
            captureCanvas!.height = Math.round(video.videoHeight * scale);
            context.drawImage(video, 0, 0, captureCanvas!.width, captureCanvas!.height);
            captureCanvas!.toBlob(
              (blob) => {
                if (blob && socket.readyState === WebSocket.OPEN) void socket.send(blob);
              },
              "image/jpeg",
              config.jpegQuality,
            );
          }
          frameTimerRef.current = window.setTimeout(capture, 1000 / config.frameRate);
        };
        capture();
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const result = JSON.parse(event.data) as FrameResult;
          if (result.type === "ready") {
            startCapturing();
            return;
          }
          if (result.type === "error") errorRef.current(result.error ?? "Frame processing failed.");
          else if (result.type === "result") resultRef.current(result);
        } catch {
          errorRef.current("The server returned an invalid response.");
        }
      };
      socket.onerror = () => {
        setConnectionState("error");
      };
      socket.onclose = (event) => {
        if (socketRef.current === socket) socketRef.current = null;
        if (event.code === 1008 || event.code === 1013) {
          activeRef.current = false;
          setConnectionState("error");
          errorRef.current(
            event.code === 1008
              ? "WebSocket authentication failed. Check VITE_AUTH_TOKEN."
              : "The backend detection model is not ready.",
          );
          return;
        }
        if (!disposed && activeRef.current) {
          setConnectionState("connecting");
          const delay = Math.min(1000 * 2 ** retryCountRef.current, 10000);
          retryCountRef.current += 1;
          retryTimerRef.current = window.setTimeout(connect, delay);
        } else {
          setConnectionState("disconnected");
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      stop();
    };
  }, [active, video, stop]);

  return { connectionState, stop };
}
