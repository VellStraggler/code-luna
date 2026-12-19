import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({
    default: class {
        x: number
        y: number
        depth = 0

        constructor(scene: unknown, x: number, y: number) {
            this.x = x
            this.y = y
            this.scene = scene
        }
        scene: unknown

        setImmovable() { return this }
        setDepth(depth: number) { this.depth = depth; return this }
        setPosition(x: number, y: number) {
            this.x = x
            this.y = y
            return this
        }
        destroy() {}
    }
}))

import PlayerBase from "../player/PlayerBase"

describe("player base draw depth", () => {
    it("tracks the base y-level when constructed and moved", () => {
        const zoneVisual = {
            setDepth: vi.fn(function (this: any) { return this }),
            setPosition: vi.fn(),
            destroy: vi.fn()
        }
        const zone: any = {
            setVisible: vi.fn(function (this: any) { return this }),
            setPosition: vi.fn(),
            destroy: vi.fn()
        }
        const body = { setCircle: vi.fn(), updateFromGameObject: vi.fn() }
        const scene: any = {
            add: {
                ellipse: vi.fn(() => zoneVisual),
                circle: vi.fn(() => zone)
            },
            addWorldObject: vi.fn(),
            uiCamera: { ignore: vi.fn() },
            physics: {
                add: { existing: vi.fn(() => { zone.body = body }) }
            },
            robotVisualLayer: { add: vi.fn(), queueDepthSort: vi.fn() }
        }

        const base = new PlayerBase(scene, 100, 300)
        expect(scene.robotVisualLayer.add).toHaveBeenCalledWith(base)
        expect(scene.robotVisualLayer.queueDepthSort).toHaveBeenCalled()
        expect(base.depth).toBe(300)

        base.setPosition(120, 420)

        expect(base.depth).toBe(420)
        expect(zoneVisual.setPosition).toHaveBeenCalledWith(120, 430)
    })
})
