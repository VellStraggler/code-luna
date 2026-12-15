import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import RobotCache from "../main/RobotCache"
import GameConstants from "../main/constants"
import MainStats from "../player/MainStats"
import ModularRobot from "../bots/ModularRobot"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { xy } from "../main/XY"
import { RobotTeams } from "../main/RobotTeam"

afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

function createScene() {
    const player: any = {
        x: 400,
        y: 350,
        setPosition(x: number, y: number) { this.x = x; this.y = y },
        body: { reset: vi.fn() }
    }
    return {
        player,
        mainStats: new MainStats(10, 10),
        mineSites: [],
        robots: { robots: [] },
        time: { now: 0 }
    } as any
}

function createStorage(initial: string | null = null) {
    let value = initial
    const storage = {
        getItem: vi.fn(() => value),
        removeItem: vi.fn(() => { value = null }),
        setItem: vi.fn((_key: string, next: string) => { value = next })
    }
    vi.stubGlobal("localStorage", storage)
    return storage
}

describe("local game cache", () => {
    it("reads menu progress without restoring the game and clears only the game save", () => {
        const storage = createStorage()
        const scene = createScene()
        scene.mainStats.gasToShip = 100
        new RobotCache(scene, vi.fn()).save()
        expect(RobotCache.summary()).toEqual({ gasToShip: 100, robots: 0 })
        RobotCache.clear()
        expect(storage.removeItem).toHaveBeenCalledExactlyOnceWith(GameConstants.persistence.storageKey)
        expect(RobotCache.summary()).toBeNull()
        expect(new RobotCache(createScene(), vi.fn()).load()).toBe(false)
    })

    it("stores sandbox progress under a separate key", () => {
        const normalSave = JSON.stringify({ normal: true })
        const values = new Map([[GameConstants.persistence.storageKey, normalSave]])
        const storage = {
            getItem: vi.fn((key: string) => values.get(key) ?? null),
            removeItem: vi.fn((key: string) => { values.delete(key) }),
            setItem: vi.fn((key: string, value: string) => { values.set(key, value) })
        }
        vi.stubGlobal("localStorage", storage)
        const scene = createScene()
        scene.mainStats.gasToShip = 100

        new RobotCache(scene, vi.fn(), GameConstants.persistence.sandboxStorageKey).save()

        expect(values.get(GameConstants.persistence.storageKey)).toBe(normalSave)
        expect(values.has(GameConstants.persistence.sandboxStorageKey)).toBe(true)
        expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(
            GameConstants.persistence.sandboxStorageKey,
            expect.any(String)
        )
    })

    it.each([null, "{broken", JSON.stringify({ version: -1, robots: [] })])(
        "does not offer to continue missing or invalid saves",
        raw => {
            const storage = createStorage(raw)
            expect(RobotCache.summary()).toBeNull()
            expect(storage.setItem).not.toHaveBeenCalled()
            expect(storage.removeItem).not.toHaveBeenCalled()
        }
    )

    it("hides saves with starting stats, but offers any changed stats", () => {
        createStorage()
        const scene = createScene()
        const cache = new RobotCache(scene, vi.fn())
        cache.save()
        expect(RobotCache.summary()).toBeNull()
        for (const stats of [
            { stone: 9, gas: 10, gasToShip: 0 },
            { stone: 10, gas: 11, gasToShip: 0 },
            { stone: 10, gas: 10, gasToShip: 1 }
        ]) {
            scene.mainStats.restore(stats)
            cache.save()
            expect(RobotCache.summary()).toEqual({ gasToShip: stats.gasToShip, robots: 0 })
        }
    })

    it("handles unavailable storage for summaries but reports clearing failures", () => {
        const storage = createStorage()
        storage.getItem.mockImplementation(() => { throw new Error("Blocked") })
        storage.removeItem.mockImplementation(() => { throw new Error("Blocked") })
        expect(RobotCache.summary()).toBeNull()
        expect(() => RobotCache.clear()).toThrow("Blocked")
    })

    it("restores player position, physics body, resources and quota", () => {
        createStorage()
        const scene = createScene()
        scene.player.setPosition(-123.5, 987.25)
        scene.mainStats.incStone(2.5)
        scene.mainStats.incGas(7.25)
        scene.mainStats.gasToShip = 100
        const warn = vi.fn()
        new RobotCache(scene, warn).save()

        const restored = createScene()
        expect(new RobotCache(restored, warn).load()).toBe(true)
        expect([restored.player.x, restored.player.y]).toEqual([-123.5, 987.25])
        expect(restored.player.body.reset).toHaveBeenCalledExactlyOnceWith(-123.5, 987.25)
        expect(restored.mainStats.snapshot()).toEqual({
            stone: 12.5,
            gas: 17.25,
            gasToShip: 100
        })
        expect(warn).not.toHaveBeenCalled()
    })

    it("saves robot IDs and passes them back when restoring robots", () => {
        const storage = createStorage()
        const scene = createScene()
        const savedBlock = {
            blockType: BlockDefinition.sleek,
            localPos: xy(),
            hp: 100,
            storedGas: 0,
            storedStone: 0,
            createdAt: 0,
            printedBy: null,
            modularParts: [],
            image: { rotation: 0 }
        }
        scene.robots.robots = [{
            id: 12345,
            team: RobotTeams.enemy,
            position: xy(80, 120),
            movingDirectionRadians: 0,
            hasMoved: false,
            proxyGlobalBlock: savedBlock,
            goal: null,
            program: null,
            functions: null,
            blocks: [savedBlock]
        }]
        const cache = new RobotCache(scene, vi.fn())
        cache.save()
        expect(JSON.parse(storage.getItem()!).robots[0].id).toBe(12345)
        expect(JSON.parse(storage.getItem()!).robots[0].team).toBe(RobotTeams.enemy)

        const restoredBlock = {
            image: { setPosition: vi.fn(), body: { updateFromGameObject: vi.fn() } },
            updateDamageTint: vi.fn(),
            updateFreshness: vi.fn(),
            update: vi.fn()
        }
        const restoredRobot = {
            id: 12345,
            position: xy(80, 120),
            blocks: [restoredBlock],
            reload: vi.fn(),
            addEnemyCollider: vi.fn(),
            destroy: vi.fn()
        }
        const createRobot = vi.spyOn(ModularRobot, "create").mockReturnValue(restoredRobot as any)
        const restored = createScene()
        restored.robots = {
            robots: [],
            push(robot: unknown) { this.robots.push(robot) }
        }

        expect(new RobotCache(restored, vi.fn()).load()).toBe(true)
        expect(createRobot).toHaveBeenCalledExactlyOnceWith(
            restored, 80, 120, BlockDefinition.sleek, 12345, RobotTeams.enemy
        )
        expect(restored.robots.robots[0].id).toBe(12345)
    })

    it("rejects duplicate or invalid saved robot IDs", () => {
        for (const robots of [
            [{ id: 7 }, { id: 7 }],
            [{ id: -1 }],
            [{ id: Number.MAX_SAFE_INTEGER }]
        ]) {
            createStorage(JSON.stringify({ version: GameConstants.persistence.version, robots }))
            expect(RobotCache.summary()).toBeNull()
        }
    })

    it("saves and restores mineral-site positions", () => {
        createStorage()
        const scene = createScene()
        scene.mineSites = [
            { x: -120, y: 450, setPosition(x: number, y: number) { this.x = x; this.y = y }, body: { reset: vi.fn() } },
            { x: 900, y: -35, setPosition(x: number, y: number) { this.x = x; this.y = y }, body: { reset: vi.fn() } }
        ]
        new RobotCache(scene, vi.fn()).save()

        const restored = createScene()
        restored.mineSites = [
            { x: 1, y: 2, setPosition: vi.fn(), body: { reset: vi.fn() } },
            { x: 3, y: 4, setPosition: vi.fn(), body: { reset: vi.fn() } }
        ]
        expect(new RobotCache(restored, vi.fn()).load()).toBe(true)
        expect(restored.mineSites[0].setPosition).toHaveBeenCalledExactlyOnceWith(-120, 450)
        expect(restored.mineSites[0].body.reset).toHaveBeenCalledExactlyOnceWith(-120, 450)
        expect(restored.mineSites[1].setPosition).toHaveBeenCalledExactlyOnceWith(900, -35)
        expect(restored.mineSites[1].body.reset).toHaveBeenCalledExactlyOnceWith(900, -35)
    })

    it("respawns saved mineral sites that are outside the circular world", () => {
        createStorage()
        const scene = createScene()
        scene.mineSites = [
            { x: 200, y: 0, displayWidth: 20, displayHeight: 20, setPosition(x: number, y: number) {
                this.x = x
                this.y = y
            } }
        ]
        new RobotCache(scene, vi.fn()).save()

        const restored = createScene()
        restored.worldCircle = { x: 0, y: 0, radius: 100 }
        const site = {
            x: 200,
            y: 0,
            displayWidth: 20,
            displayHeight: 20,
            setPosition(x: number, y: number) { this.x = x; this.y = y },
            randomTeleport() { this.setPosition(0, 0) },
            body: { reset: vi.fn() }
        }
        restored.mineSites = [site]
        expect(new RobotCache(restored, vi.fn()).load()).toBe(true)
        expect([site.x, site.y]).toEqual([0, 0])
        expect(site.body.reset).toHaveBeenCalledExactlyOnceWith(0, 0)
    })

    it("loads older robot-only saves without changing player defaults", () => {
        createStorage(JSON.stringify({ version: GameConstants.persistence.version, robots: [] }))
        expect(RobotCache.summary()).toEqual({ gasToShip: 0, robots: 0 })
        const scene = createScene()
        expect(new RobotCache(scene, vi.fn()).load()).toBe(true)
        expect([scene.player.x, scene.player.y]).toEqual([400, 350])
        expect(scene.player.body.reset).not.toHaveBeenCalled()
        expect(scene.mainStats.snapshot()).toEqual({ stone: 10, gas: 10, gasToShip: 0 })
    })

    it.each([
        { player: { position: { x: 1, y: 2 } } },
        { player: { position: { x: "bad", y: 2 } }, mainStats: { lunestone: 1, cosmoriteGas: 2, gasToShip: 3 } },
        { player: { position: { x: 1, y: 2 } }, mainStats: { lunestone: 1, cosmoriteGas: -1, gasToShip: 3 } }
    ])("rejects incomplete or invalid player state without overwriting the save", (state) => {
        const storage = createStorage(JSON.stringify({ version: GameConstants.persistence.version, robots: [], ...state }))
        const scene = createScene()
        const warn = vi.fn()
        const cache = new RobotCache(scene, warn)
        const warning = vi.spyOn(console, "warn").mockImplementation(() => {})
        expect(cache.load()).toBe(false)
        cache.save()
        expect(storage.setItem).not.toHaveBeenCalled()
        expect(warn).toHaveBeenCalledOnce()
        expect(warning).toHaveBeenCalledOnce()
        expect([scene.player.x, scene.player.y]).toEqual([400, 350])
        expect(scene.mainStats.snapshot()).toEqual({ stone: 10, gas: 10, gasToShip: 0 })
    })
})
