import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({
    Math: { Angle: { Between: (x1: number, y1: number, x2: number, y2: number) => Math.atan2(y2 - y1, x2 - x1) } }
}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import TreadBlock from "../bots/parts-and-blocks/TreadBlock"
import WheelBlock from "../bots/parts-and-blocks/WheelBlock"
import { Dirs } from "../main/constants"
import { xy } from "../main/XY"

afterEach(() => vi.restoreAllMocks())

describe("robot movement direction", () => {
    it("registers treads as wheels that can move the robot", () => {
        const robot: any = new (ModularRobot as any)({ animateScene: false }, xy())
        robot.wheels = []
        const tread: any = Object.create(TreadBlock.prototype)

        tread.assetKey = BlockDefinition.tread.assetKey
        robot.registerBlock(tread)

        expect(robot.wheels).toEqual([tread])
        expect(robot.canMove()).toBe(true)
    })

    it("rotates the tread from its default right-facing direction toward its original block", () => {
        const targetPositions = [
            [xy(16, 0), 0],
            [xy(0, 16), Math.PI / 2],
            [xy(-16, 0), Math.PI],
            [xy(0, -16), Math.PI * 3 / 2]
        ] as const

        for (const [position, rotation] of targetPositions) {
            const tread: any = Object.create(TreadBlock.prototype)
            const target = { localPos: position }
            tread.localPos = xy()
            tread.weldedTo = null
            tread.image = { setRotation: vi.fn() }
            tread.updateFreshness = vi.fn()

            expect(tread.alignToBlock(target)).toBe(true)
            expect(tread.image.setRotation).toHaveBeenCalledWith(rotation)
            expect(tread.weldedToBlock).toBe(target)
            expect(tread.alignToBlock({ localPos: xy(0, 16) })).toBe(false)
        }
    })

    it("rejects a weld attempt from any block other than the tread's original partner", () => {
        const originalBlock = {}
        const tread: any = Object.create(TreadBlock.prototype)
        tread.weldedTo = originalBlock
        tread.isHeldByPlayer = false
        tread.robot = { blocks: [tread] }

        const newBlock: any = Object.create(ModularBlock.prototype)
        newBlock.isHeldByPlayer = false
        newBlock.robot = { blocks: [newBlock] }

        expect(tread.canWeldTo(originalBlock as ModularBlock)).toBe(true)
        expect(newBlock.connectRobotAt(tread)).toBe(false)
    })

    it("turns wheels for movement synchronized after the scene update and retains the heading when stopped", () => {
        vi.spyOn(ModularBlock.prototype, "update").mockImplementation(() => {})
        vi.spyOn(ModularBlock.prototype, "updateFreshness").mockImplementation(() => {})
        const robot: any = new (ModularRobot as any)({ animateScene: false }, xy())
        const wheel: any = Object.create(WheelBlock.prototype)
        wheel.robot = robot
        wheel.localPos = xy()
        wheel.modularParts = []
        wheel.chassisImages = {}
        wheel.visuals = { sync: vi.fn() }
        wheel.image = { x: 0, y: 0, body: {}, setRotation: vi.fn() }
        robot.blocks = [wheel]
        robot.proxyGlobalBlock = wheel
        vi.spyOn(robot, "getHP").mockReturnValue(1)
        vi.spyOn(robot, "mine").mockImplementation(() => {})
        vi.spyOn(robot, "moveToGoal").mockImplementation(() => {})
        vi.spyOn(robot, "getCalculatedEnergyUse").mockReturnValue(0)
        vi.spyOn(robot, "useEnergy").mockImplementation(() => {})

        wheel.image.y = 5
        robot.syncBlockPositions()
        expect(wheel.image.setRotation).toHaveBeenLastCalledWith(Math.PI / 2)
        expect(robot.hasMoved).toBe(true)
        robot.update(16)
        expect(wheel.image.setRotation).toHaveBeenLastCalledWith(Math.PI / 2)

        wheel.image.x = 5
        robot.update(16)
        expect(wheel.image.setRotation).toHaveBeenLastCalledWith(0)
        robot.syncBlockPositions()
        expect(wheel.image.setRotation).toHaveBeenLastCalledWith(0)
    })
})
