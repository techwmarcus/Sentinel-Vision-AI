const runtimeEnv = typeof window === "undefined" ? undefined : window.__ENV__;
const isLocalHost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
const isSecure = typeof window !== "undefined" && window.location.protocol === "https:";
const defaultHost = isLocalHost ? "127.0.0.1" : "backend";
const apiUrl =
  runtimeEnv?.API_URL?.trim() ||
  import.meta.env.VITE_API_URL?.trim() ||
  `http://${defaultHost}:8000`;
const websocketUrl =
  runtimeEnv?.WS_URL?.trim() ||
  import.meta.env.VITE_WS_URL?.trim() ||
  `${isSecure ? "wss" : "ws"}://${defaultHost}:8000/ws/live`;

export const config = {
  backendUrl: apiUrl.replace(/\/+$/, ""),
  websocketUrl,
  authToken: import.meta.env.VITE_AUTH_TOKEN ?? "dev-token-change-me",
  frameWidth: Math.max(160, Number(import.meta.env.VITE_FRAME_WIDTH) || 640),
  frameRate: Math.max(1, Number(import.meta.env.VITE_FRAME_RATE) || 3),
  jpegQuality: Math.min(1, Math.max(0.1, Number(import.meta.env.VITE_JPEG_QUALITY) || 0.72)),
};
