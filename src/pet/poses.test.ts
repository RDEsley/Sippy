import { describe, expect, it } from "vitest";

import type { Expression } from "./Face";
import { choosePose, poseFromFile, type Pose, type PoseState } from "./poses";

const calm: Expression = { eyes: "normal", mouth: "smile", brows: "none" };
const state = (over: Partial<PoseState> = {}): PoseState => ({
  action: null,
  expression: calm,
  look: { x: 0, y: 0 },
  clockMs: 0,
  blinking: false,
  ...over,
});
const all = (): boolean => true;
const only =
  (...poses: Pose[]) =>
  (pose: Pose): boolean =>
    poses.includes(pose);

describe("poses", () => {
  it("reads the pose from the file name", () => {
    expect(poseFromFile("03_Happy.png")).toBe("happy");
    expect(poseFromFile("walk2.png")).toBe("walk2");
    expect(poseFromFile("holiday.png")).toBeNull();
  });

  it("puts what it's doing before what it feels", () => {
    const crying: Expression = { eyes: "teary", mouth: "wavy", brows: "worried" };
    expect(choosePose(state({ action: "drag", expression: crying }), all)).toBe("drag");
    expect(choosePose(state({ expression: crying }), all)).toBe("sad");
  });

  it("walks through its steps", () => {
    const steps = [0, 150, 300, 450, 600].map((clockMs) => choosePose(state({ action: "walk", clockMs }), all));
    expect(steps).toEqual(["walk1", "walk2", "walk3", "walk4", "walk1"]);
  });

  it("looks at a cursor that's far enough", () => {
    expect(choosePose(state({ look: { x: -0.9, y: 0.2 } }), all)).toBe("left");
    expect(choosePose(state({ look: { x: 0.2, y: -0.8 } }), all)).toBe("up");
    expect(choosePose(state({ look: { x: 0.3, y: 0 } }), all)).toBe("idle");
  });

  it("falls back to what it has", () => {
    const thrilled: Expression = { eyes: "star", mouth: "grin", brows: "none" };
    expect(choosePose(state({ expression: thrilled }), only("idle", "smile"))).toBe("smile");
    expect(choosePose(state({ action: "sleep" }), only("idle"))).toBe("idle");
  });
});
