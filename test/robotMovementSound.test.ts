import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import ModularRobots from "../bots/ModularRobots"
import PythonFunctions from "../main/PythonFunctions"

function createRobot() {
    const robot: any = Object.create(ModularRobot.prototype)
    robot.team = "player"
    robot.goal = { x: 100, y: 0 }
    robot.blocks = [{ storedGas: 1 }]
    robot.maxSpeed = 1
    robot.position = { x: 0, y: 0 }
    robot.getPosition = () => robot.position
    return robot
}

function createRobots(robots: ModularRobot[]) {
    const sound = {
        isPlaying: false,
        volume: 1,
        play: vi.fn(function (this: any) { this.isPlaying = true }),
        stop: vi.fn(function (this: any) { this.isPlaying = false }),
    }
    const collection: any = Object.create(ModularRobots.prototype)
    collection.robots = robots
    collection.scene = {
        robotMoveSound: sound,
        spatialSoundDistance: vi.fn(() => 0),
        updateSpatialSound: vi.fn(() => true)
    }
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

        second.blocks[0].storedGas = 0
        collection.updateMovementSound()
        collection.updateMovementSound()
        expect(sound.stop).toHaveBeenCalledTimes(1)

        second.blocks[0].storedGas = 1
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

describe("debug starter robot", () => {
    it("includes a runnable mining loop without starting it automatically", () => {
        const robot: any = {
            getPosition: () => ({ x: 0, y: 0 }),
            setGoal: vi.fn(),
            program: null
        }
        for (const method of ["addPart", "addBlockType", "addEnemyCollider", "reload"]) {
            robot[method] = vi.fn(() => robot)
        }
        const create = vi.spyOn(ModularRobot, "create").mockReturnValue(robot)
        const mine = { x: 10, y: 20 }
        const home = { x: 30, y: 40 }
        const collection: any = Object.create(ModularRobots.prototype)
        collection.scene = {
            player: {},
            playerBase: { getPosition: () => home },
            getNearestMineSite: () => ({ getPosition: () => mine })
        }
        collection.push = vi.fn()
        try {
            expect(collection.debug_createRobot()).toBe(robot)
            expect(collection.push).toHaveBeenCalledWith(robot)
            expect(robot.program).toBeNull()
            const program = new PythonFunctions(collection.scene, robot)
            const error = vi.fn()
            program.run(robot.functions, "mineLoop", error)
            program.update(0)
            expect(robot.setGoal.mock.calls).toEqual([[mine]])
            program.update(4999)
            expect(robot.setGoal).toHaveBeenCalledTimes(1)
            program.update(1)
            expect(robot.setGoal.mock.calls).toEqual([[mine], [home]])
            program.update(5000)
            expect(robot.setGoal.mock.calls).toEqual([[mine], [home], [mine]])
            expect(error).not.toHaveBeenCalled()
        } finally {
            create.mockRestore()
        }
    })
})
