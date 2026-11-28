import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({
    Math: { Angle: { Between: (x1: number, y1: number, x2: number, y2: number) => Math.atan2(y2 - y1, x2 - x1) } }
}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import WheelBlock from "../bots/parts-and-blocks/WheelBlock"
import { xy } from "../main/XY"

afterEach(() => vi.restoreAllMocks())

describe("robot movement direction", () => {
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
