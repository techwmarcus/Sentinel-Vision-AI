import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function loadConfig() {
  vi.resetModules();
  return (await import("./config")).config;
}

describe("backend URL configuration", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_URL", "");
    vi.stubEnv("VITE_WS_URL", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("prefers runtime URLs over build-time URLs", async () => {
    vi.stubEnv("VITE_API_URL", "https://build-api.example.com");
    vi.stubEnv("VITE_WS_URL", "wss://build-api.example.com/ws/live");
    vi.stubGlobal("window", {
      __ENV__: {
        API_URL: "https://runtime-api.example.com/",
        WS_URL: "wss://runtime-api.example.com/ws/live",
      },
      location: { hostname: "app.example.com", protocol: "https:" },
    });

    const config = await loadConfig();

    expect(config.backendUrl).toBe("https://runtime-api.example.com");
    expect(config.websocketUrl).toBe("wss://runtime-api.example.com/ws/live");
  });

  it("uses build-time URLs when runtime values are missing", async () => {
    vi.stubEnv("VITE_API_URL", "https://build-api.example.com/");
    vi.stubEnv("VITE_WS_URL", "wss://build-api.example.com/ws/live");
    vi.stubGlobal("window", {
      __ENV__: {},
      location: { hostname: "app.example.com", protocol: "https:" },
    });

    const config = await loadConfig();

    expect(config.backendUrl).toBe("https://build-api.example.com");
    expect(config.websocketUrl).toBe("wss://build-api.example.com/ws/live");
  });

  it("defaults to HTTP for the API and WSS for HTTPS production hosts", async () => {
    vi.stubGlobal("window", {
      __ENV__: {},
      location: { hostname: "app.example.com", protocol: "https:" },
    });

    const config = await loadConfig();

    expect(config.backendUrl).toBe("http://backend:8000");
    expect(config.websocketUrl).toBe("wss://backend:8000/ws/live");
  });

  it.each(["localhost", "127.0.0.1"])("keeps loopback defaults on %s", async (hostname) => {
    vi.stubGlobal("window", {
      __ENV__: {},
      location: { hostname, protocol: "http:" },
    });

    const config = await loadConfig();

    expect(config.backendUrl).toBe("http://127.0.0.1:8000");
    expect(config.websocketUrl).toBe("ws://127.0.0.1:8000/ws/live");
  });
});
