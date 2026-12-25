import { describe, expect, it } from "vitest";
import { BELT_SPACING, nextBeltPosition } from "../components/landing-motion";
describe("Промежутки на ленте", () => {
  it("новая коробка появляется за крайней с промежутком", () => {
    expect(nextBeltPosition([4, 6, 9], 8)).toBe(9 + BELT_SPACING);
  });
  it("без коробок появляется за краем видимой ленты", () => {
    expect(nextBeltPosition([], 8)).toBe(9.2);
  });
});
