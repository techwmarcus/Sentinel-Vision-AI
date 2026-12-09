const configuredBackend = import.meta.env.VITE_BACKEND_URL?.trim();
const backendUrl = configuredBackend || "http://127.0.0.1:8000";

export const config = {
  backendUrl: backendUrl.replace(/\/+$/, ""),
  websocketUrl: backendUrl.replace(/^http/, "ws").replace(/\/+$/, "") + "/ws/live",
  authToken: import.meta.env.VITE_AUTH_TOKEN ?? "dev-token-change-me",
  frameWidth: Math.max(160, Number(import.meta.env.VITE_FRAME_WIDTH) || 640),
  frameRate: Math.max(1, Number(import.meta.env.VITE_FRAME_RATE) || 3),
  jpegQuality: Math.min(1, Math.max(0.1, Number(import.meta.env.VITE_JPEG_QUALITY) || 0.72)),
};
