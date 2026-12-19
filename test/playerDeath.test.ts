import { describe, expect, it, vi } from "vitest"

vi.mock("../main/HPImage", () => ({
    default: class {
        x: number
        y: number
        visible = true
        depth = 0
        shadow = null
        texture = { key: "player" }
        frame = { cutWidth: 16, cutHeight: 16 }
        scene: any
        private hp = 100
        constructor(scene: unknown, x: number, y: number) {
            this.scene = scene
            this.x = x
            this.y = y
        }
        takeDamage(damage: number) {
            if (this.hp - damage <= 0) this.onDeath()
            else this.hp -= damage
        }
        protected onDeath() {
            this.respawn()
            this.randomTeleport()
        }
        respawn() {
            this.hp = 100
            this.visible = true
        }
        randomTeleport() {}
        setVisible(visible: boolean) { this.visible = visible; return this }
        setDepth(depth: number) { this.depth = depth; return this }
        setScale() { return this }
        setSize() { return this }
        setDrag() { return this }
        setPosition(x: number, y: number) { this.x = x; this.y = y; return this }
    }
}))

import Player from "../player/Player"
import { ImageAssets } from "../main/AssetManifest"

describe("player death", () => {
    it("drops half of each supply and respawns at the base", () => {
        const scene: any = {
            isSandbox: false,
            mainStats: {
                getGas: () => 10,
                getStone: () => 6,
                incGas: vi.fn(),
                incStone: vi.fn()
            },
            addResourceDrop: vi.fn(),
            playerBase: { x: 30, y: 40 },
            playSpatialSound: vi.fn(),
            textures: { exists: () => true },
            robotVisualLayer: { add: vi.fn() },
            cameras: { main: { centerOn: vi.fn(), startFollow: vi.fn() } }
        }
        const player = new Player(scene, 100, 200, "player")

        player.takeDamage(100)

        expect(scene.addResourceDrop.mock.calls).toEqual([
            [100, 200, ImageAssets.icons.cosmorite.key, 5],
            [100, 200, ImageAssets.icons.lunestone.key, 3]
        ])
        expect(scene.mainStats.incGas).toHaveBeenCalledWith(-5)
        expect(scene.mainStats.incStone).toHaveBeenCalledWith(-3)
        expect([player.x, player.y]).toEqual([30, 40])
        expect(player.visible).toBe(true)
    })

    it("does not drop supplies when damage is nonfatal", () => {
        const scene: any = {
            isSandbox: false,
            mainStats: { getGas: () => 10, getStone: () => 6 },
            addResourceDrop: vi.fn(),
            playSpatialSound: vi.fn(),
            textures: { exists: () => true },
            robotVisualLayer: { add: vi.fn() },
            cameras: { main: { centerOn: vi.fn(), startFollow: vi.fn() } }
        }
        const player = new Player(scene, 100, 200, "player")

        player.takeDamage(50)

        expect(scene.addResourceDrop).not.toHaveBeenCalled()
    })
})
