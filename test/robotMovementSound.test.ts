import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import ModularRobots from "../bots/ModularRobots"

function createRobot() {
    const robot: any = Object.create(ModularRobot.prototype)
    robot.goal = { x: 100, y: 0 }
    robot.blocks = [{ storedCosmorite: 1 }]
    robot.maxSpeed = 1
    return robot
}

function createRobots(robots: ModularRobot[]) {
    const sound = {
        isPlaying: false,
        play: vi.fn(function (this: any) { this.isPlaying = true }),
        stop: vi.fn(function (this: any) { this.isPlaying = false })
    }
    const collection: any = Object.create(ModularRobots.prototype)
    collection.robots = robots
    collection.scene = { robotMoveSound: sound }
    return { collection, sound }
}

describe("robot movement sound", () => {
    it("plays once while any robot drives and stops after the last robot stops", () => {
        const first = createRobot()
        const second = createRobot()
        const { collection, sound } = createRobots([first, second])
        collection.updateMovementSound()
        collection.updateMovementSound()
        expect(sound.play).toHaveBeenCalledTimes(1)

        first.goal = null
        collection.updateMovementSound()
        expect(sound.stop).not.toHaveBeenCalled()

        second.blocks[0].storedCosmorite = 0
        collection.updateMovementSound()
        collection.updateMovementSound()
        expect(sound.stop).toHaveBeenCalledTimes(1)

        second.blocks[0].storedCosmorite = 1
        collection.updateMovementSound()
        expect(sound.play).toHaveBeenCalledTimes(2)
        collection.robots = []
        collection.updateMovementSound()
        expect(sound.stop).toHaveBeenCalledTimes(2)
    })

    it("does not play when a robot cannot drive", () => {
        const robot = createRobot()
        robot.maxSpeed = 0
        const { collection, sound } = createRobots([robot])
        collection.updateMovementSound()
        expect(sound.play).not.toHaveBeenCalled()
    })
})
