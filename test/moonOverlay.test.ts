import { describe, expect, it } from "vitest"
import { moonOverlayAlpha } from "../main/MoonOverlay"

describe("moon overlay", () => {
    it("fades in before full opacity and reaches it above minimum zoom", () => {
        expect(moonOverlayAlpha(0.16, 0.12, 0.15)).toBe(0)
        expect(moonOverlayAlpha(0.15, 0.12, 0.15)).toBe(0)
        expect(moonOverlayAlpha(0.135, 0.12, 0.15)).toBeCloseTo(0.5)
        expect(moonOverlayAlpha(0.12, 0.12, 0.15)).toBe(1)
        expect(moonOverlayAlpha(0.1, 0.12, 0.15)).toBe(1)
        expect(moonOverlayAlpha(0.05, 0.12, 0.15)).toBe(1)
    })
})
