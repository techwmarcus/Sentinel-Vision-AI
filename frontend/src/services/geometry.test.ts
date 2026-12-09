import { describe, expect, it } from "vitest";
import { transformBoundingBox } from "./geometry";

describe("transformBoundingBox", () => {
  it("scales boxes and centers them when the displayed video is letterboxed", () => {
    expect(transformBoundingBox(
      { x1: 100, y1: 50, x2: 300, y2: 150 },
      640, 480, 640, 360,
    )).toEqual({ x: 155, y: 37.5, width: 150, height: 75 });
  });

  it("maps the full image edges without offset when aspect ratios match", () => {
    expect(transformBoundingBox(
      { x1: 0, y1: 0, x2: 640, y2: 360 },
      640, 360, 320, 180,
    )).toEqual({ x: 0, y: 0, width: 320, height: 180 });
  });
});
