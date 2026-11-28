import { describe, expect, it, vi } from "vitest"

vi.mock("../main/GameGeometry", () => ({
    default: {
        distanceFromPointer: (source: any, pointer: any) =>
            Math.hypot(source.getPosition().x - pointer.worldX, source.getPosition().y - pointer.worldY),
        distanceBetween: (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y)
    }
}))
vi.mock("../bots/ModularRobot", () => ({ default: { create: vi.fn() } }))

import ModularRobot from "../bots/ModularRobot"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { summonFactoryBlock, weldAtPointer } from "../main/RobotInteractions"

function createScene(robots: any[] = []) {
    return {
        robots: Object.assign(robots, { push: vi.fn() }),
        cancelAction: vi.fn(),
        sound: { play: vi.fn() },
        player: {},
        mainStats: { getLunestone: vi.fn(() => 1), incLunestone: vi.fn() }
    } as any
}

function createBlock(x: number, y: number) {
    return {
        image: { getPosition: () => ({ x, y }), getBounds: () => ({ contains: () => true }) },
        hp: 1,
        maxHP: 2,
        resetHP: vi.fn(),
        connectRobotAt: vi.fn(() => true)
    }
}

const source = { getPosition: () => ({ x: 0, y: 0 }) } as any

describe("robot interactions", () => {
    it("welds the nearest robots and repairs a single damaged clicked block", () => {
        const first = createBlock(5, 0)
        const second = createBlock(10, 0)
        const scene = createScene([{ blocks: [second] }, { blocks: [first] }])
        weldAtPointer(scene, source, { worldX: 4, worldY: 0 } as any)
        expect(first.connectRobotAt).toHaveBeenCalledWith(second)

        scene.robots.splice(0, 1)
        weldAtPointer(scene, source, { worldX: 4, worldY: 0 } as any)
        expect(first.resetHP).toHaveBeenCalledOnce()
        expect(scene.sound.play).toHaveBeenCalledWith("weld")
    })

    it("places an affordable factory on the block grid and rejects distant actions", () => {
        const scene = createScene()
        const factory = { addEnemyCollider: vi.fn().mockReturnThis() }
        vi.mocked(ModularRobot.create).mockReturnValue(factory as any)
        summonFactoryBlock(scene, source, { worldX: 19, worldY: 30 } as any)
        expect(ModularRobot.create).toHaveBeenCalledWith(scene, 16, 32, BlockDefinition.factory)
        expect(scene.mainStats.incLunestone).toHaveBeenCalledWith(-1)
        expect(scene.robots.push).toHaveBeenCalledWith(factory)
        expect(scene.sound.play).toHaveBeenCalledWith("place")

        summonFactoryBlock(scene, source, { worldX: 200, worldY: 0 } as any)
        expect(scene.cancelAction).toHaveBeenCalledOnce()
        expect(scene.mainStats.incLunestone).toHaveBeenCalledTimes(1)
    })
})
