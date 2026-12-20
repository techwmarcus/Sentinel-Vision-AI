const runtimeEnv = typeof window === "undefined" ? undefined : window.__ENV__;

function requiredRuntimeValue(name: keyof NonNullable<Window["__ENV__"]>): string {
  const value = runtimeEnv?.[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required and must be provided by the Kubernetes frontend-runtime ConfigMap`);
  }
  return value;
}

function requiredNumber(name: keyof NonNullable<Window["__ENV__"]>): number {
  const value = Number(requiredRuntimeValue(name));
  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be a number`);
  }
  return value;
}

const apiUrl = requiredRuntimeValue("API_URL");
const websocketUrl = requiredRuntimeValue("WS_URL");

export const config = {
  backendUrl: apiUrl.replace(/\/+$/, ""),
  websocketUrl,
  authToken: requiredRuntimeValue("AUTH_TOKEN"),
  frameWidth: Math.max(160, requiredNumber("FRAME_WIDTH")),
  frameRate: Math.max(1, requiredNumber("FRAME_RATE")),
  jpegQuality: Math.min(1, Math.max(0.1, requiredNumber("JPEG_QUALITY"))),
};
