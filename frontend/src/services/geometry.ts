import type { BoundingBox } from "../types/detection";

export interface DrawnBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function transformBoundingBox(
  box: BoundingBox,
  imageWidth: number,
  imageHeight: number,
  displayWidth: number,
  displayHeight: number,
  mirrored = false,
  cover = false,
): DrawnBox {
  const scale = cover
    ? Math.max(displayWidth / imageWidth, displayHeight / imageHeight)
    : Math.min(displayWidth / imageWidth, displayHeight / imageHeight);
  const offsetX = (displayWidth - imageWidth * scale) / 2;
  const offsetY = (displayHeight - imageHeight * scale) / 2;
  const x = mirrored
    ? offsetX + (imageWidth - box.x2) * scale
    : offsetX + box.x1 * scale;
  return {
    x,
    y: offsetY + box.y1 * scale,
    width: (box.x2 - box.x1) * scale,
    height: (box.y2 - box.y1) * scale,
  };
}
