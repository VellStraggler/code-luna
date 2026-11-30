import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({
    Math: {
        RandomDataGenerator: class {
            private state: number
            constructor(seed: string[]) { this.state = Number(seed[0]) }
            frac() {
                this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
                return this.state / 0x100000000
            }
        }
    }
}))

import { createGroundRocks, damagePlayerOnGroundRocks } from "../main/GroundRocks"
import { randomizeGroundTiles } from "../main/GroundTiles"
import GameConstants, { BASE_POS } from "../main/constants"

afterEach(() => vi.restoreAllMocks())

function createGround() {
    const rocks: { x: number, y: number, key: string, depth: number }[] = []
    const group = {
        create(x: number, y: number, key: string) {
            const rock = { x, y, key, depth: 0, setDepth(depth: number) { this.depth = depth; return this } }
            rocks.push(rock)
            return rock
        }
    }
    const player = { takeDamage: vi.fn() }
    const scene: any = {
        player,
        robots: {},
        addWorldObject: vi.fn(),
        physics: { add: { staticGroup: vi.fn(() => group), collider: vi.fn() }, overlap: vi.fn(() => false) }
    }
    const ground: any = {
        depth: -100,
        frame: { width: 64, height: 64 },
        getBounds: () => ({ left: -1000, top: -1000, right: 1000, bottom: 1000 })
    }
    const result = createGroundRocks(scene, ground)
    return { rocks, group, result, scene, player, ground }
}

describe("ground rocks", () => {
    it("places the same selection of full ground tiles for the same seed", () => {
        const first = createGround()
        const second = createGround()
        expect(first.rocks.length).toBeGreaterThan(0)
        expect(first.rocks.map(({ x, y }) => ({ x, y })))
            .toEqual(second.rocks.map(({ x, y }) => ({ x, y })))
        for (const rock of first.rocks) {
            expect((rock.x + 1000 - 32) % 64).toBe(0)
            expect((rock.y + 1000 - 32) % 64).toBe(0)
            expect(rock.x - 32).toBeGreaterThanOrEqual(-1000)
            expect(rock.x + 32).toBeLessThanOrEqual(1000)
            expect(rock.y - 32).toBeGreaterThanOrEqual(-1000)
            expect(rock.y + 32).toBeLessThanOrEqual(1000)
            expect(rock.key).toBe("rocks-tile-overlay")
            expect(rock.depth).toBe(-99)
        }
    })

    describe("ground tiles", () => {
        it("randomizes each tile in bounded chunks and removes generated textures on shutdown", () => {
            const rotations: number[] = []
            const context = {
                imageSmoothingEnabled: true,
                save: vi.fn(), restore: vi.fn(), translate: vi.fn(), drawImage: vi.fn(),
                rotate: vi.fn((rotation: number) => rotations.push(rotation))
            }
            const refresh = vi.fn()
            const chunk = { setOrigin: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis() }
            const createCanvas = vi.fn(() => ({ getContext: () => context, refresh }))
            const remove = vi.fn()
            let shutdown = () => {}
            const scene: any = {
                textures: { createCanvas, remove },
                add: { image: vi.fn(() => chunk) },
                addWorldObject: vi.fn(),
                events: { once: (_event: string, callback: () => void) => { shutdown = callback } }
            }
            const ground: any = {
                depth: -100,
                frame: { width: 64, height: 64, cutX: 0, cutY: 0, source: { image: {} } },
                getBounds: () => ({ left: -1000, top: -1000, right: 100, bottom: 100 })
            }
            vi.spyOn(Math, "random")
                .mockReturnValueOnce(0).mockReturnValueOnce(0.25)
                .mockReturnValueOnce(0.5).mockReturnValueOnce(0.75)
                .mockReturnValue(0)
            randomizeGroundTiles(scene, ground)
            expect(createCanvas.mock.calls).toEqual([
                ["ground-tiles-0", 1024, 1024], ["ground-tiles-1", 76, 1024],
                ["ground-tiles-2", 1024, 76], ["ground-tiles-3", 76, 76]
            ])
            expect(rotations).toHaveLength(18 * 18)
            expect(rotations.slice(0, 4)).toEqual([0, Math.PI / 2, Math.PI, 3 * Math.PI / 2])
            expect(context.imageSmoothingEnabled).toBe(false)
            expect(refresh).toHaveBeenCalledTimes(4)
            expect(scene.add.image).toHaveBeenCalledWith(24, 24, "ground-tiles-3")
            expect(scene.addWorldObject).toHaveBeenCalledTimes(4)
            shutdown()
            expect(remove.mock.calls.map(([key]) => key))
                .toEqual(["ground-tiles-0", "ground-tiles-1", "ground-tiles-2", "ground-tiles-3"])
        })
    })

    it("keeps starting areas clear without registering blocking collisions", () => {
        const { rocks, scene, group, result } = createGround()
        const clearAreas = [
            BASE_POS,
            { x: GameConstants.game.initialPlayerX, y: GameConstants.game.initialPlayerY },
            { x: GameConstants.game.initialOreX, y: GameConstants.game.initialOreY }
        ]
        for (const rock of rocks) {
            for (const point of clearAreas) {
                const dx = Math.max(Math.abs(rock.x - point.x) - 32, 0)
                const dy = Math.max(Math.abs(rock.y - point.y) - 32, 0)
                expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(GameConstants.ground.rockSpawnClearance)
            }
        }
        expect(scene.physics.add.staticGroup).toHaveBeenCalledOnce()
        expect(result).toBe(group)
        expect(scene.physics.add.collider).not.toHaveBeenCalled()
        expect(scene.addWorldObject).toHaveBeenCalledTimes(rocks.length)
    })

    it("rolls once per walking frame on rocks and scales hits to the requested average rate", () => {
        const { scene, group, player } = createGround()
        const random = vi.spyOn(Math, "random").mockReturnValue(0.05)
        scene.physics.overlap.mockReturnValue(true)

        damagePlayerOnGroundRocks(scene, group as any, true, 20)
        expect(scene.physics.overlap).toHaveBeenCalledExactlyOnceWith(player, group)
        expect(random).toHaveBeenCalledOnce()
        expect(player.takeDamage).toHaveBeenCalledExactlyOnceWith(2)

        random.mockReturnValue(0.1)
        damagePlayerOnGroundRocks(scene, group as any, true, 20)
        expect(player.takeDamage).toHaveBeenCalledTimes(1)
    })

    it("does not roll or damage the player while idle, off rocks, or on a zero-duration frame", () => {
        const { scene, group, player } = createGround()
        const random = vi.spyOn(Math, "random").mockReturnValue(0)
        damagePlayerOnGroundRocks(scene, group as any, false, 16)
        damagePlayerOnGroundRocks(scene, group as any, true, 0)
        damagePlayerOnGroundRocks(scene, group as any, true, 16)
        expect(scene.physics.overlap).toHaveBeenCalledOnce()
        expect(random).not.toHaveBeenCalled()
        expect(player.takeDamage).not.toHaveBeenCalled()
    })

    it("changes the layout when the seed changes", () => {
        const initial = createGround().rocks.map(({ x, y }) => ({ x, y }))
        const seed = GameConstants.ground.rockSeed
        try {
            GameConstants.ground.rockSeed = seed + 1
            const changed = createGround().rocks.map(({ x, y }) => ({ x, y }))
            expect(changed).not.toEqual(initial)
        } finally {
            GameConstants.ground.rockSeed = seed
        }
    })
})
