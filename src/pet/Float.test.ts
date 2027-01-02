import { describe, expect, it } from "vitest";

import { Float } from "./Float";

describe("Float", () => {
  it("hangs right where it was let go, for good", () => {
    const float = new Float();
    float.hang(600);
    expect(float.altitude).toBe(600);
    expect(float.isUp).toBe(true);
  });

  it("just lands when let go by the floor", () => {
    const float = new Float();
    float.hang(25);
    expect(float.isUp).toBe(false);
    float.hang(-5);
    expect(float.altitude).toBe(0);
  });

  it("comes down when it's picked up again", () => {
    const float = new Float();
    float.hang(200);
    float.reset();
    expect(float.altitude).toBe(0);
  });
});
