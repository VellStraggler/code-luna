import { describe, expect, it, vi } from "vitest"
import MainStats from "../player/MainStats"

describe("main stats", () => {
    it("exposes unlimited resources without draining or spending them", () => {
        const onFailure = vi.fn()
        const stats = new MainStats(10, 10, onFailure, true)

        stats.drainGas(100)
        stats.incGas(-100)
        stats.incLunestone(-100)

        expect(stats.getGas()).toBe(Infinity)
        expect(stats.getLunestone()).toBe(Infinity)
        expect(onFailure).not.toHaveBeenCalled()
        expect(stats.snapshot()).toEqual({ lunestone: 10, cosmoriteGas: 10, gasToShip: 0 })
    })

    it("keeps normal resource accounting finite", () => {
        const stats = new MainStats(10, 10)
        stats.incGas(-3)
        stats.incLunestone(-4)

        expect(stats.getGas()).toBe(7)
        expect(stats.getLunestone()).toBe(6)
    })
})
