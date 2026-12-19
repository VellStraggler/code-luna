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
        constructor(scene: any, x: number, y: number) {
            this.scene = scene
            this.x = x
            this.y = y
            scene.addWorldObject(this)
        }
        setScale() { return this }
        setSize() { return this }
        setDrag() { return this }
        setDepth(depth: number) { this.depth = depth; return this }
        setPosition(x: number, y: number) { this.x = x; this.y = y; return this }
    }
}))

import Player from "../player/Player"
import { CAMERA_FOLLOW_LERP } from "../main/constants"

describe("player depth", () => {
    it("sorts with robot block layers at its current world y", () => {
        const scene: any = {
            textures: { exists: () => true },
            addWorldObject: vi.fn(),
            robotVisualLayer: { add: vi.fn(), queueDepthSort: vi.fn() },
            cameras: { main: { centerOn: vi.fn(), startFollow: vi.fn() } }
        }
        const player = new Player(scene, 10, 200, "player")
        expect(scene.robotVisualLayer.add).toHaveBeenCalledWith(player)
        expect(scene.cameras.main.centerOn).toHaveBeenCalledWith(10, 200)
        expect(scene.cameras.main.startFollow).toHaveBeenCalledWith(
            player, false, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP
        )
        expect(player.depth).toBe(200)
        player.y = -30
        player.updateDepth()
        expect(player.depth).toBe(-30)
        player.setPosition(20, 350)
        expect(player.depth).toBe(350)
    })

    it("sorts by y-level within the robot visual layer", () => {
        const scene: any = {
            textures: { exists: () => true },
            addWorldObject: vi.fn(),
            robotVisualLayer: { add: vi.fn(), queueDepthSort: vi.fn() },
            cameras: { main: { centerOn: vi.fn(), startFollow: vi.fn() } }
        }
        const player = new Player(scene, 10, 200, "player")

        expect(player.depth).toBe(200)

        player.setPosition(10, 400)

        expect(player.depth).toBe(400)
        expect(scene.robotVisualLayer.queueDepthSort).toHaveBeenCalled()
    })
})
