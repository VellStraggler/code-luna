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
import { SoundAssets } from "../main/AssetManifest"
import {
    grabFreeBlockAtPointer,
    summonFactoryBlock,
    weldAtPointer,
    weldDroppedBlock
} from "../main/RobotInteractions"

function createScene(robots: any[] = []) {
    return {
        robots: Object.assign(robots, { push: vi.fn() }),
        cancelAction: vi.fn(),
        sound: { play: vi.fn() },
        playSpatialSound: vi.fn(),
        player: {},
        mainStats: { getStone: vi.fn(() => 1), incStone: vi.fn() }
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

function createFreeBlock(x: number, y: number) {
    const block: any = {
        image: {
            x,
            y,
            active: true,
            getPosition: () => ({ x, y }),
            getBounds: () => ({
                contains: (clickX: number, clickY: number) =>
                    Math.abs(clickX - x) <= 8 && Math.abs(clickY - y) <= 8
            })
        },
        connectRobotAt: vi.fn(() => true)
    }
    block.robot = { blocks: [block] }
    return block
}

const source = { getPosition: () => ({ x: 0, y: 0 }) } as any

describe("robot interactions", () => {
    it("grabs only a clicked single-block robot within two meters", () => {
        const nearby = createFreeBlock(64, 0)
        const tooFar = createFreeBlock(80, 0)
        const attached = createFreeBlock(16, 0)
        const scene = createScene([
            { blocks: [nearby] },
            { blocks: [tooFar] },
            { blocks: [attached, createFreeBlock(32, 0)] }
        ])

        expect(grabFreeBlockAtPointer(scene, source, { worldX: 64, worldY: 0 } as any)).toBe(nearby)
        expect(grabFreeBlockAtPointer(scene, source, { worldX: 80, worldY: 0 } as any)).toBeNull()
        expect(grabFreeBlockAtPointer(scene, source, { worldX: 16, worldY: 0 } as any)).toBeNull()
        expect(grabFreeBlockAtPointer(scene, source, { worldX: 25, worldY: 0 } as any)).toBeNull()
    })

    it("tries to weld a dropped block to the nearest adjacent robot", () => {
        const dropped = createFreeBlock(16, 0)
        const neighbor = createFreeBlock(0, 0)
        const scene = createScene([
            { blocks: [dropped] },
            { blocks: [neighbor] }
        ])

        expect(weldDroppedBlock(scene, dropped)).toBe(true)
        expect(neighbor.connectRobotAt).toHaveBeenCalledWith(dropped)
    })

    it("welds the nearest robots and repairs a single damaged clicked block", () => {
        const first = createBlock(5, 0)
        const second = createBlock(10, 0)
        const scene = createScene([{ blocks: [second] }, { blocks: [first] }])
        weldAtPointer(scene, source, { worldX: 4, worldY: 0 } as any)
        expect(first.connectRobotAt).toHaveBeenCalledWith(second)

        scene.robots.splice(0, 1)
        weldAtPointer(scene, source, { worldX: 4, worldY: 0 } as any)
        expect(first.resetHP).toHaveBeenCalledOnce()
        expect(scene.playSpatialSound).toHaveBeenCalledWith(SoundAssets.weld, { x: 5, y: 0 })
    })

    it("places an affordable factory on the block grid and rejects distant actions", () => {
        const scene = createScene()
        const factory = { addEnemyCollider: vi.fn().mockReturnThis() }
        vi.mocked(ModularRobot.create).mockReturnValue(factory as any)
        summonFactoryBlock(scene, source, { worldX: 19, worldY: 30 } as any)
        expect(ModularRobot.create).toHaveBeenCalledWith(
            scene, 16, 32, BlockDefinition.factory, undefined, "player"
        )
        expect(scene.mainStats.incStone).toHaveBeenCalledWith(-1)
        expect(scene.robots.push).toHaveBeenCalledWith(factory)
        expect(scene.playSpatialSound).toHaveBeenCalledWith("place", { x: 16, y: 32 })

        summonFactoryBlock(scene, source, { worldX: 200, worldY: 0 } as any)
        expect(scene.cancelAction).toHaveBeenCalledOnce()
        expect(scene.mainStats.incStone).toHaveBeenCalledTimes(1)
    })
})
