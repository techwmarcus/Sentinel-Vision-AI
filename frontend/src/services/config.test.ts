import { afterEach, describe, expect, it, vi } from "vitest";

async function loadConfig() {
  vi.resetModules();
  return (await import("./config")).config;
}

describe("runtime configuration", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the Kubernetes runtime values", async () => {
    vi.stubGlobal("window", {
      __ENV__: {
        API_URL: "https://runtime-api.example.com/",
        WS_URL: "wss://runtime-api.example.com/ws/live",
        AUTH_TOKEN: "runtime-token",
        FRAME_WIDTH: "640",
        FRAME_RATE: "3",
        JPEG_QUALITY: "0.72",
      },
    });

    const config = await loadConfig();

    expect(config.backendUrl).toBe("https://runtime-api.example.com");
    expect(config.websocketUrl).toBe("wss://runtime-api.example.com/ws/live");
    expect(config.authToken).toBe("runtime-token");
  });

  it("fails when a required runtime value is missing", async () => {
    vi.stubGlobal("window", { __ENV__: {} });

    await expect(loadConfig()).rejects.toThrow("API_URL is required");
  });
});
