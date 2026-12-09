export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Detection {
  category: string;
  confidence: number;
  tracking_id: number | null;
  bounding_box: BoundingBox;
  timestamp: string;
}

export interface FrameResult {
  type: "ready" | "result" | "throttled" | "error";
  detections?: Detection[];
  image_width?: number;
  image_height?: number;
  inference_ms?: number;
  face_blur_count?: number;
  error?: string;
}

export type ConnectionState = "disconnected" | "connecting" | "connected" | "error";
