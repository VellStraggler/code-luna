import { describe, expect, it, vi } from "vitest"

vi.mock("../main/HPImage", () => ({
    default: class {
        x: number
        y: number
        depth = 0
        shadow = null
        texture = { key: "player" }
        frame = { cutWidth: 16, cutHeight: 16 }
        scene: unknown
        constructor(scene: unknown, x: number, y: number) { this.scene = scene; this.x = x; this.y = y }
        setScale() { return this }
        setSize() { return this }
        setDrag() { return this }
        setDepth(depth: number) { this.depth = depth; return this }
        setPosition(x: number, y: number) { this.x = x; this.y = y; return this }
    }
}))

import Player from "../player/Player"

describe("player depth", () => {
    it("sorts with robot block layers at its current world y", () => {
        const scene: any = {
            textures: { exists: () => true },
            robotVisualLayer: { add: vi.fn() },
            cameras: { main: { startFollow: vi.fn() } }
        }
        const player = new Player(scene, 10, 200, "player")
        expect(scene.robotVisualLayer.add).toHaveBeenCalledWith(player)
        expect(player.depth).toBe(200)
        player.y = -30
        player.updateDepth()
        expect(player.depth).toBe(-30)
        player.setPosition(20, 350)
        expect(player.depth).toBe(350)
    })
})
