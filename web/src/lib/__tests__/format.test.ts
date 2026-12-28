import { describe, expect, it } from "vitest";
import { espera } from "../format";

describe("a espera por extenso", () => {
  it("nunca se confunde com um cronômetro", () => {
    expect(espera(20)).toBe("1 min");
    expect(espera(14 * 60)).toBe("14 min");
    expect(espera(60 * 60)).toBe("1h00");
    expect(espera(96 * 60)).toBe("1h36");
  });
});
