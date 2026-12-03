import { describe, expect, it } from "vitest"
import { moonOverlayAlpha } from "../main/MoonOverlay"

describe("moon overlay", () => {
    it("phases out over the extended zoom range while staying opaque at minimum zoom", () => {
        expect(moonOverlayAlpha(0.166, 0.12, 0.165)).toBe(0)
        expect(moonOverlayAlpha(0.165, 0.12, 0.165)).toBe(0)
        expect(moonOverlayAlpha(0.1425, 0.12, 0.165)).toBeCloseTo(0.5)
        expect(moonOverlayAlpha(0.12, 0.12, 0.165)).toBe(1)
        expect(moonOverlayAlpha(0.1, 0.12, 0.165)).toBe(1)
        expect(moonOverlayAlpha(0.05, 0.12, 0.165)).toBe(1)
    })
})
