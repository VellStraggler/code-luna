import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { PartDefinition } from "../bots/parts-and-blocks/PartDefinition"
import GameConstants, { BLOCK_FRESHNESS_MS, PART_CPU_NAME } from "../main/constants"
import RobotCache from "../main/RobotCache"
import PythonFunctions from "../main/PythonFunctions"
import MainStats from "../player/MainStats"
import { xy } from "../main/XY"

afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

function createScene() {
    const scene: any = {
        player: { x: 0, y: 0, setPosition: vi.fn(), body: { reset: vi.fn() } },
        cancelAction: vi.fn(),
        updateRobotSounds: vi.fn(),
        mainStats: new MainStats(),
        mineSites: [],
        time: { now: 100 }
    }
    scene.robots = {
        robots: [],
        push(robot: ModularRobot) { this.robots.push(robot) }
    }
    return scene
}

function createRobot(scene: any, positions: [number, boolean][], register = true) {
    const robot: any = new (ModularRobot as any)(scene, xy())
    robot.blocks = positions.map(([x, cpu]) => {
        const block: any = {
            robot,
            localPos: xy(x, 0),
            image: { x, y: 0, setPosition: vi.fn() },
            blockType: BlockDefinition.sleek,
            modularParts: [],
            storedGas: 1,
            storedStone: 0,
            hp: 1,
            createdAt: 0,
            printedBy: null,
            resetHP: vi.fn(),
            updateDamageTint: vi.fn(),
            updateFreshness: vi.fn(),
            expireFreshness() {
                this.createdAt = scene.time.now - BLOCK_FRESHNESS_MS
                this.updateFreshness()
            },
            update: vi.fn(),
            addPart(_scene: unknown, partType: PartDefinition) {
                this.modularParts.push({
                    assetKey: partType.assetKey,
                    partType,
                    localPos: xy(),
                    image: { rotation: 0, setRotation: vi.fn() }
                })
            },
            equals(other: unknown) { return this === other }
        }
        if (cpu) block.addPart(scene, PartDefinition.partCpu)
        return block
    })
    robot.proxyGlobalBlock = robot.blocks[0]
    robot.cores = positions.filter(([, cpu]) => cpu).length
    if (register) scene.robots.robots.push(robot)
    return robot
}

function mockBlockTransfers() {
    vi.spyOn(ModularRobot.prototype, "addBlock").mockImplementation(function (this: ModularRobot, block: any) {
        block.robot = this
        this.blocks.push(block)
        if (!this.proxyGlobalBlock) this.proxyGlobalBlock = block
        return this
    })
    vi.spyOn(ModularRobot.prototype, "addEnemyCollider").mockImplementation(function (this: ModularRobot) { return this })
    vi.spyOn(ModularRobot.prototype as any, "updateChassis").mockImplementation(() => {})
    vi.spyOn(ModularRobot.prototype, "reload").mockImplementation(function (this: ModularRobot) {
        this.cores = this.blocks.filter(block => block.modularParts.some(part => part.assetKey === PART_CPU_NAME)).length
        return this
    })
}

describe("robot functions during block transfers", () => {
    it("copies functions to every CPU-bearing fragment when a bridge breaks", () => {
        mockBlockTransfers()
        const scene = createScene()
        const robot = createRobot(scene, [[0, true], [16, false], [32, true]])
        robot.functions = [{ name: "work", body: "move(1, 0)", expanded: true }]
        const bridge = robot.blocks[1]
        const detached = ModularBlock.prototype.disconnect.call(bridge, scene, scene.robots, robot)!
        const fragment = scene.robots.robots.find((item: any) => item !== robot && item !== detached)

        expect(detached.functions).toBeNull()
        expect(bridge.createdAt).toBe(scene.time.now - BLOCK_FRESHNESS_MS)
        expect(fragment.blocks[0].createdAt).toBe(scene.time.now - BLOCK_FRESHNESS_MS)
        expect(fragment.functions).toEqual(robot.functions)
        expect(fragment.functions).not.toBe(robot.functions)
        expect(fragment.functions[0]).not.toBe(robot.functions[0])
        fragment.functions[0].body = "move(2, 0)"
        expect(robot.functions[0].body).toBe("move(1, 0)")
    })

    it("moves functions with a detached CPU and stops the now CPU-less robot program", () => {
        mockBlockTransfers()
        const scene = createScene()
        const robot = createRobot(scene, [[0, false], [16, true]])
        robot.functions = [{ name: "work", body: "wait(1)", expanded: true }]
        robot.program = { cancel: vi.fn() }
        robot.goal = xy(20, 30)
        robot.isDrilling = true
        robot.wheels = [{ deactivate: vi.fn() }]
        robot.blocks[0].image.setVelocity = vi.fn()
        const detached = ModularBlock.prototype.disconnect.call(robot.blocks[1], scene, scene.robots, robot)!

        expect(detached.functions).toEqual([{ name: "work", body: "wait(1)", expanded: true }])
        expect(robot.functions).toBeNull()
        expect(robot.program.cancel).toHaveBeenCalledOnce()
        expect(robot.goal).toBeNull()
        expect(robot.isDrilling).toBe(false)
        expect(robot.blocks[0].image.setVelocity).toHaveBeenCalledExactlyOnceWith(0, 0)
        expect(scene.updateRobotSounds).toHaveBeenCalledOnce()
    })

    it("shares both robots' functions on weld and retains them on a later split", () => {
        mockBlockTransfers()
        const scene = createScene()
        const first = createRobot(scene, [[0, true]])
        const second = createRobot(scene, [[0, true]])
        first.functions = [{ name: "first", body: "wait(1)", expanded: true }]
        second.functions = [{ name: "second", body: "first()", expanded: false }]
        first.absorb(second, xy(16, 0))
        expect(first.functions.map((item: any) => item.name)).toEqual(["first", "second"])

        const detached = ModularBlock.prototype.disconnect.call(first.blocks[1], scene, scene.robots, first)!
        expect(detached.functions).toEqual(first.functions)
        expect(detached.functions).not.toBe(first.functions)
    })

    it("persists the function copies on both fragments across save and load", () => {
        mockBlockTransfers()
        let saved: string | null = null
        vi.stubGlobal("localStorage", {
            setItem: vi.fn((_key: string, value: string) => { saved = value }),
            getItem: vi.fn(() => saved)
        })
        const scene = createScene()
        const robot = createRobot(scene, [[0, true], [16, true]])
        robot.functions = [{ name: "work", body: "wait(1)", expanded: true }]
        const detached = ModularBlock.prototype.disconnect.call(robot.blocks[1], scene, scene.robots, robot)!
        detached.functions![0].body = "wait(2)"
        const warn = vi.fn()
        new RobotCache(scene, warn).save()
        expect(warn).not.toHaveBeenCalled()
        expect(JSON.parse(saved!).version).toBe(GameConstants.persistence.version)

        const restoredScene = createScene()
        vi.spyOn(ModularRobot, "create").mockImplementation((scene: any) =>
            createRobot(scene, [[0, false]], false))
        expect(new RobotCache(restoredScene, warn).load()).toBe(true)
        expect(restoredScene.robots.robots.map((item: any) => item.functions[0].body))
            .toEqual(["wait(1)", "wait(2)"])
        expect(warn).not.toHaveBeenCalled()
    })

    it("restores a running program and its movement goal without replaying completed actions", () => {
        mockBlockTransfers()
        let saved: string | null = null
        vi.stubGlobal("localStorage", {
            setItem: vi.fn((_key: string, value: string) => { saved = value }),
            getItem: vi.fn(() => saved)
        })
        const scene = createScene()
        const robot = createRobot(scene, [[0, true], [16, false]])
        robot.move = vi.fn()
        robot.goal = xy(100, 200)
        robot.functions = [{ name: "work", body: "move(1, 2)\nwait(1)\nmove(3, 4)", expanded: true }]
        robot.program = new PythonFunctions(scene, robot)
        robot.program.run(robot.functions, "work", vi.fn())
        robot.program.update(16)
        expect(robot.move).toHaveBeenCalledExactlyOnceWith(1, 2)
        const warn = vi.fn()
        new RobotCache(scene, warn).save()
        expect(warn).not.toHaveBeenCalled()

        const restoredScene = createScene()
        vi.spyOn(ModularRobot, "create").mockImplementation((scene: any) => {
            const restored = createRobot(scene, [[0, false]], false)
            restored.move = vi.fn()
            return restored
        })
        vi.spyOn(ModularRobot.prototype, "addBlockType").mockImplementation(function (this: ModularRobot) {
            const block = createRobot(restoredScene, [[0, false]], false).blocks[0]
            block.robot = this
            this.blocks.push(block)
            return this
        })
        const restore = vi.spyOn(PythonFunctions.prototype, "restore")
        expect(new RobotCache(restoredScene, warn).load()).toBe(true)
        expect(restore).toHaveBeenCalledOnce()
        const restored = restoredScene.robots.robots[0]
        expect(restored.goal).toEqual(xy(100, 200))
        expect(restored.move).not.toHaveBeenCalled()
        restored.program.update(1000)
        expect(restored.move).toHaveBeenCalledExactlyOnceWith(3, 4)
        expect(warn).not.toHaveBeenCalled()
    })

    it("reports errors from a restored program through the function editor state", () => {
        mockBlockTransfers()
        let saved: string | null = null
        vi.stubGlobal("localStorage", {
            setItem: vi.fn((_key: string, value: string) => { saved = value }),
            getItem: vi.fn(() => saved)
        })
        const scene = createScene()
        const robot = createRobot(scene, [[0, true]])
        robot.functions = [{ name: "work", body: 'wait(1)\nmove("bad", 0)', expanded: true }]
        robot.program = new PythonFunctions(scene, robot)
        robot.program.run(robot.functions, "work", vi.fn())
        robot.program.update(16)
        new RobotCache(scene, vi.fn()).save()

        const restoredScene = createScene()
        vi.spyOn(ModularRobot, "create").mockImplementation((scene: any) =>
            createRobot(scene, [[0, false]], false))
        expect(new RobotCache(restoredScene, vi.fn()).load()).toBe(true)
        const restored = restoredScene.robots.robots[0]
        const previousFunctions = restored.functions
        restored.program.update(1000)
        expect(restoredScene.cancelAction).toHaveBeenCalledOnce()
        expect(restored.functions[0].error).toContain("requires finite numbers")
        expect(restored.functions).not.toBe(previousFunctions)
    })
})
