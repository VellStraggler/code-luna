import { describe, expect, it } from "vitest"
import { moonOverlayAlpha } from "../main/MoonOverlay"

describe("moon overlay", () => {
    it("begins fading after two zoom-out steps and covers the map at minimum zoom", () => {
        expect(moonOverlayAlpha(1.5, 0.6, 1)).toBe(0)
        expect(moonOverlayAlpha(1, 0.6, 1)).toBe(0)
        expect(moonOverlayAlpha(0.8, 0.6, 1)).toBeCloseTo(0.5)
        expect(moonOverlayAlpha(0.6, 0.6, 1)).toBe(1)
        expect(moonOverlayAlpha(0.5, 0.6, 1)).toBe(1)
    })
})
