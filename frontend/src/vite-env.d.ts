/// <reference types="vite/client" />

export {};

declare global {
  interface Window {
    __ENV__?: {
      WS_URL?: string;
      API_URL?: string;
      AUTH_TOKEN?: string;
      FRAME_WIDTH?: string;
      FRAME_RATE?: string;
      JPEG_QUALITY?: string;
    };
  }
}
