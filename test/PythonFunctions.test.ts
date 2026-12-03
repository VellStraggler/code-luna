import { describe, expect, it, vi } from "vitest"
import type ModularRobot from "../bots/ModularRobot"
import type MainScene from "../CodeLuna"
import PythonFunctions from "../main/PythonFunctions"

function runProgram(hasDish: boolean, source: string, id = 0) {
    const chat = {
        print: vi.fn(),
        getText: vi.fn(() => "latest chat")
    }
    const robot = { id, hasDish: () => hasDish } as unknown as ModularRobot
    const scene = { chat } as unknown as MainScene
    const program = new PythonFunctions(scene, robot)
    let error: string | undefined
    program.run([{ name: "main", body: source }], "main", message => { error = message })
    program.update(16)
    return { chat, error }
}

describe("robot chat commands", () => {
    it("blocks reading and writing without a receiving dish", () => {
        const write = runProgram(false, 'print("hello")')
        expect(write.error).toContain("receiving dish")
        expect(write.chat.print).not.toHaveBeenCalled()

        const read = runProgram(false, "getChatText()")
        expect(read.error).toContain("receiving dish")
        expect(read.chat.getText).not.toHaveBeenCalled()
    })

    describe("mining navigation", () => {
        it("directs the robot to the nearest deposit and handles no available deposit", () => {
            const position = { x: 10, y: 20 }
            const target = { x: -50, y: 100 }
            const site = { getPosition: () => target }
            const robot = { getPosition: () => position, setGoal: vi.fn() }
            const scene = { getNearestMineSite: vi.fn(() => site as typeof site | null) }
            const program = new PythonFunctions(scene as unknown as MainScene, robot as unknown as ModularRobot)
            const run = () => {
                program.run([{ name: "main", body: "goToMine()" }], "main", () => {})
                program.update(16)
            }
            run()
            expect(scene.getNearestMineSite).toHaveBeenCalledWith(position)
            expect(robot.setGoal).toHaveBeenCalledExactlyOnceWith(target)
            scene.getNearestMineSite.mockReturnValue(null)
            run()
            expect(robot.setGoal).toHaveBeenCalledOnce()
        })
    })

    describe("robot ID", () => {
        it("returns the current robot's numeric ID for use in expressions and chat", () => {
            const result = runProgram(true, "id = getId()\nif id == 42:\n    print(id)", 42)
            expect(result.error).toBeUndefined()
            expect(result.chat.print).toHaveBeenCalledWith("42")
            expect(runProgram(true, "print(getId())", 7).chat.print).toHaveBeenCalledWith("7")
        })

        it("allows reading the ID without a dish and rejects arguments", () => {
            expect(runProgram(false, "id = getId()", 42).error).toBeUndefined()
            expect(runProgram(false, "print(getId())", 42).error).toContain("receiving dish")
            expect(runProgram(true, "getId(1)", 42).error).toContain("getId")
        })
    })

    it("allows reading and writing with a receiving dish", () => {
        const write = runProgram(true, 'print("hello")')
        expect(write.error).toBeUndefined()
        expect(write.chat.print).toHaveBeenCalledWith("hello")

        const read = runProgram(true, "getChatText()")
        expect(read.error).toBeUndefined()
        expect(read.chat.getText).toHaveBeenCalledOnce()
    })

    it("exposes gas and stone queries and keeps aliases for saved programs", () => {
        const chat = { print: vi.fn() }
        const robot = { storedGas: 7, storedStone: 4, hasDish: () => true }
        const program = new PythonFunctions(
            { chat } as unknown as MainScene,
            robot as unknown as ModularRobot
        )
        const error = vi.fn()
        program.run([{
            name: "main",
            body: "print(getGas())\nprint(getStone())\nprint(getCosmorite())\nprint(getLunestone())"
        }], "main", error)

        program.update(16)

        expect(chat.print.mock.calls).toEqual([["7"], ["4"], ["7"], ["4"]])
        expect(error).not.toHaveBeenCalled()
    })
})
