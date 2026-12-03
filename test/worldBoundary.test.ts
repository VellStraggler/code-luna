import { describe, expect, it } from "vitest"
import { clampPointToCircle, isRectangleInsideCircle } from "../main/WorldBoundary"

describe("circular world boundary", () => {
    it("clamps positions to an inset radius", () => {
        expect(clampPointToCircle({ x: 12, y: 0 }, { x: 0, y: 0, radius: 10 }, 2))
            .toEqual({ x: 8, y: 0 })
        expect(clampPointToCircle({ x: 2, y: 0 }, { x: 0, y: 0, radius: 10 }, 2))
            .toEqual({ x: 2, y: 0 })
    })

    it("accepts only tiles fully inside the circle", () => {
        const circle = { x: 0, y: 0, radius: 10 }
        expect(isRectangleInsideCircle(-2, -2, 4, 4, circle)).toBe(true)
        expect(isRectangleInsideCircle(7, -2, 4, 4, circle)).toBe(false)
    })
})
