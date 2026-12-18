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
import { type CircularWorldBounds } from "../main/WorldBoundary"
import {
    meteoriteMinimumCenterDistance,
    randomMineralPosition,
    startingPositions
} from "../main/WorldLayout"
import GameConstants, { BASE_POS } from "../main/constants"
import { ImageAssets } from "../main/AssetManifest"

afterEach(() => vi.restoreAllMocks())

function createGround(debug = false, circle?: CircularWorldBounds) {
    const rocks: { x: number, y: number, key: string, depth: number }[] = []
    const group = {
        create(x: number, y: number, key: string) {
            const rock = {
                x, y, key, depth: 0,
                setDepth(depth: number) { this.depth = depth; return this }
            }
            rocks.push(rock)
            return rock
        }
    }
    const player = { takeDamage: vi.fn() }
    const scene: any = {
        player,
        cancelPlayerMovement: vi.fn(),
        robots: {},
        addWorldObject: vi.fn(),
        physics: { add: { staticGroup: vi.fn(() => group), collider: vi.fn() }, overlap: vi.fn(() => false) }
    }
    const ground: any = {
        depth: -100,
        frame: { width: 64, height: 64 },
        getBounds: () => ({ left: -1000, top: -1000, right: 1000, bottom: 1000 })
    }
    const start = startingPositions(ground.getBounds(), debug, 48)
    const clearAreas: { x: number, y: number }[] = [start.base, start.player]
    if (debug) clearAreas.push({ x: GameConstants.game.initialOreX, y: GameConstants.game.initialOreY })
    const result = createGroundRocks(scene, ground, clearAreas, circle)
    return { rocks, group, result, scene, player, ground, clearAreas }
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
            expect(rock.key).toBe(ImageAssets.misc.rocksTileOverlay.key)
            expect(rock.depth).toBe(-99)
        }
    })

    describe("ground tiles", () => {
        it("randomizes each tile in bounded chunks and removes generated textures on shutdown", () => {
            const rotations: number[] = []
            const context = {
                imageSmoothingEnabled: true,
                save: vi.fn(), restore: vi.fn(), translate: vi.fn(), drawImage: vi.fn(),
                rotate: vi.fn((rotation: number) => rotations.push(rotation)),
                beginPath: vi.fn(), arc: vi.fn(), clip: vi.fn()
            }
            const refresh = vi.fn()
            const chunk = {
                setOrigin: vi.fn().mockReturnThis(),
                setDepth: vi.fn().mockReturnThis()
            }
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
            const circle = { x: 0, y: 0, radius: 1000 }
            randomizeGroundTiles(scene, ground, circle)
            expect(createCanvas.mock.calls).toEqual([
                ["ground-tiles-0", 1028, 1028], ["ground-tiles-1", 80, 1028],
                ["ground-tiles-2", 1028, 80], ["ground-tiles-3", 80, 80]
            ])
            expect(rotations).toHaveLength(17 * 17 + 17 * 2 + 2 * 17 + 2 * 2)
            expect(rotations.slice(0, 4)).toEqual([0, Math.PI / 2, Math.PI, 3 * Math.PI / 2])
            expect(context.imageSmoothingEnabled).toBe(false)
            expect(refresh).toHaveBeenCalledTimes(4)
            expect(scene.add.image).toHaveBeenCalledWith(22, 22, "ground-tiles-3")
            expect(context.arc).toHaveBeenCalledTimes(4)
            expect(context.clip).toHaveBeenCalledTimes(4)
            expect(scene.addWorldObject).toHaveBeenCalledTimes(4)
            shutdown()
            expect(remove.mock.calls.map(([key]) => key))
                .toEqual(["ground-tiles-0", "ground-tiles-1", "ground-tiles-2", "ground-tiles-3"])
        })
    })

    it("keeps starting areas clear without registering blocking collisions", () => {
        const { rocks, scene, group, result, clearAreas } = createGround()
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

    it("keeps rock tiles entirely inside the circular world boundary", () => {
        const circle = { x: 0, y: 0, radius: 1000 }
        const { rocks } = createGround(false, circle)
        expect(rocks.length).toBeGreaterThan(0)
        expect(rocks.every(rock => Math.hypot(rock.x, rock.y) + Math.hypot(32, 32) <= circle.radius)).toBe(true)
    })

    describe("world starting layout", () => {
        const bounds = { left: -2500, right: 2500, top: -1900, bottom: 3100 }

        it("places the base at the map center and the player at its steps", () => {
            const start = startingPositions(bounds, false, 48)
            expect([start.base.x, start.base.y]).toEqual([0, 600])
            expect(start.player.x).toBe(start.base.x)
            expect(start.player.y).toBe(start.base.y + 24 + GameConstants.player.bodyHeight / 2 + 1)
            expect(start.mineralCount).toBe(5)
            expect(start.starterRobot).toBe(false)
        })

        it("uses one mineral site for sandbox mode", () => {
            const start = startingPositions(bounds, false, 48, true)
            expect(start.mineralCount).toBe(1)
            expect(start.starterRobot).toBe(false)
        })

        it("preserves the original debug spawn positions and rock clearances", () => {
            const start = startingPositions(bounds, true, 48)
            expect([start.base.x, start.base.y]).toEqual([BASE_POS.x, BASE_POS.y])
            expect([start.player.x, start.player.y]).toEqual([400, 350])
            expect(start.mineralCount).toBe(1)
            expect(start.starterRobot).toBe(true)
            const { rocks, clearAreas } = createGround(true)
            for (const rock of rocks) {
                for (const point of clearAreas) {
                    const dx = Math.max(Math.abs(rock.x - point.x) - 32, 0)
                    const dy = Math.max(Math.abs(rock.y - point.y) - 32, 0)
                    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(GameConstants.ground.rockSpawnClearance)
                }
            }
        })

        it("samples mineral positions across the whole ground while keeping sprites inside it", () => {
            const random = vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0)
                .mockReturnValueOnce(0.999999).mockReturnValueOnce(0.999999)
            const first = randomMineralPosition(bounds, 16, 16)
            const last = randomMineralPosition(bounds, 16, 16)
            expect([first.x, first.y]).toEqual([-2492, -1892])
            expect(last.x).toBeCloseTo(2492, 1)
            expect(last.y).toBeCloseTo(3092, 1)
            expect(random).toHaveBeenCalledTimes(4)
        })

        it("retries mineral positions until their full sprite is inside the circular map", () => {
            const random = vi.spyOn(Math, "random")
                .mockReturnValueOnce(0.9999).mockReturnValueOnce(0.9999)
                .mockReturnValueOnce(0.8).mockReturnValueOnce(0.5)
            const circle = { x: 0, y: 0, radius: 100 }
            const position = randomMineralPosition(
                { left: -100, right: 100, top: -100, bottom: 100 }, 20, 20, circle
            )
            expect(Math.hypot(position.x, position.y) + Math.hypot(10, 10)).toBeLessThanOrEqual(circle.radius)
            expect(random).toHaveBeenCalledTimes(4)
        })

        it("allows only the first of the first five meteorites inside the center radius", () => {
            expect([0, 1, 2, 3, 4, 5, 6].map(meteoriteMinimumCenterDistance))
                .toEqual([undefined, 1000, 1000, 1000, 1000, undefined, undefined])

            const random = vi.spyOn(Math, "random")
                .mockReturnValueOnce(0.5).mockReturnValueOnce(0.5)
                .mockReturnValueOnce(0.9).mockReturnValueOnce(0.5)
            const circle = { x: 0, y: 0, radius: 2500 }
            const position = randomMineralPosition(bounds, 16, 16, circle, 1000)

            expect(Math.hypot(position.x, position.y)).toBeGreaterThanOrEqual(1000)
            expect(random).toHaveBeenCalledTimes(4)
        })
    })

    it("rolls once per walking frame on rocks and scales hits to the requested average rate", () => {
        const { scene, group, player } = createGround()
        const random = vi.spyOn(Math, "random").mockReturnValue(0.05)
        scene.physics.overlap.mockReturnValue(true)

        damagePlayerOnGroundRocks(scene, group as any, true, 20)
        expect(scene.physics.overlap).toHaveBeenCalledExactlyOnceWith(player, group)
        expect(random).toHaveBeenCalledOnce()
        expect(player.takeDamage).toHaveBeenCalledExactlyOnceWith(2)
        expect(scene.cancelPlayerMovement).toHaveBeenCalledOnce()

        random.mockReturnValue(0.1)
        damagePlayerOnGroundRocks(scene, group as any, true, 20)
        expect(player.takeDamage).toHaveBeenCalledTimes(1)
        expect(scene.cancelPlayerMovement).toHaveBeenCalledOnce()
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
        expect(scene.cancelPlayerMovement).not.toHaveBeenCalled()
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
