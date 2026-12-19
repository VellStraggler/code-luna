import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({
    default: class {
        scene: unknown
        constructor(scene: unknown) { this.scene = scene }
        setImmovable() { return this }
        setDepth() { return this }
        setPosition() { return this }
        destroy() {}
    }
}))

import PlayerBase from "../player/PlayerBase"

describe("base zone visual", () => {
    it("follows the base and is destroyed without changing the collision zone", () => {
        const visual = {
            setDepth: vi.fn().mockReturnThis(),
            setPosition: vi.fn(),
            destroy: vi.fn()
        }
        const body = { setCircle: vi.fn(), updateFromGameObject: vi.fn() }
        const zone = {
            body,
            setVisible: vi.fn().mockReturnThis(),
            setPosition: vi.fn(),
            destroy: vi.fn()
        }
        const scene: any = {
            add: { ellipse: vi.fn(() => visual), circle: vi.fn(() => zone) },
            addWorldObject: vi.fn(),
            robotVisualLayer: { add: vi.fn(), queueDepthSort: vi.fn() },
            uiCamera: { ignore: vi.fn() },
            physics: { add: { existing: vi.fn(), overlap: vi.fn() } }
        }
        const base = new PlayerBase(scene, 10, 20)
        expect(scene.add.ellipse).toHaveBeenCalledWith(10, 30, expect.any(Number), expect.any(Number), expect.any(Number), 0.15)
        expect(scene.physics.add.existing).toHaveBeenCalledWith(zone, true)
        expect(zone.setVisible).toHaveBeenCalledWith(false)
        base.setPosition(30, 40)
        expect(visual.setPosition).toHaveBeenCalledWith(30, 50)
        expect(zone.setPosition).toHaveBeenCalledWith(30, 40)
        expect(body.updateFromGameObject).toHaveBeenCalled()
        base.destroy()
        expect(visual.destroy).toHaveBeenCalled()
        expect(zone.destroy).toHaveBeenCalled()
    })
})
