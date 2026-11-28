import { describe, expect, it, vi } from "vitest"
import PythonFunctions from "../main/PythonFunctions"
import GameConstants from "../main/constants"

function createProgram(id = 9) {
    const robot = { id, hasDish: () => true, move: vi.fn() }
    const scene = { chat: { print: vi.fn() } }
    const program = new PythonFunctions(scene as any, robot as any)
    const onError = vi.fn()
    return { robot, scene, program, onError }
}

describe("robot program persistence", () => {
    it("resumes nested calls, loops, local variables, and waits without repeating actions", () => {
        const first = createProgram()
        const definitions = [
            { name: "main", body: "id = getId()\nloop()\nprint(id)" },
            { name: "loop", body: "i = 0\nwhile i < 2:\n    move(i, 0)\n    i = i + 1\n    wait(1)\nreturn i" }
        ]
        first.program.run(definitions, "main", first.onError)
        first.program.update(16)
        expect(first.robot.move.mock.calls).toEqual([[0, 0]])
        const snapshot = JSON.parse(JSON.stringify(first.program.snapshot()))
        definitions[1].body = "return 99"

        const restored = createProgram(30)
        restored.program.restore(snapshot, restored.onError)
        expect(restored.robot.move).not.toHaveBeenCalled()
        restored.program.update(999)
        expect(restored.robot.move).not.toHaveBeenCalled()
        restored.program.update(1)
        expect(restored.robot.move.mock.calls).toEqual([[1, 0]])
        const reloaded = createProgram(50)
        reloaded.program.restore(JSON.parse(JSON.stringify(restored.program.snapshot())), reloaded.onError)
        expect(reloaded.robot.move).not.toHaveBeenCalled()
        reloaded.program.update(1000)
        expect(reloaded.scene.chat.print).toHaveBeenCalledExactlyOnceWith("9")
        expect(reloaded.onError).not.toHaveBeenCalled()
        expect(reloaded.program.snapshot()).toBeNull()
    })

    it("resumes partway through an expression with the original command results", () => {
        const originalBudget = GameConstants.robotProgram.stepsPerUpdate
        GameConstants.robotProgram.stepsPerUpdate = 1
        try {
            const first = createProgram()
            first.program.run([{ name: "main", body: "move(getId(), 1)" }], "main", first.onError)
            let snapshot = first.program.snapshot()!
            for (let i = 0; i < 20 && !snapshot.results.some(result => result.name === "getId"); i++) {
                first.program.update(16)
                snapshot = first.program.snapshot()!
            }
            expect(snapshot.results.some(result => result.name === "getId")).toBe(true)
            expect(first.robot.move).not.toHaveBeenCalled()

            const restored = createProgram(30)
            restored.program.restore(JSON.parse(JSON.stringify(snapshot)), restored.onError)
            for (let i = 0; i < 20 && restored.program.snapshot(); i++) restored.program.update(16)
            expect(restored.robot.move).toHaveBeenCalledExactlyOnceWith(9, 1)
            expect(restored.onError).not.toHaveBeenCalled()
        } finally {
            GameConstants.robotProgram.stepsPerUpdate = originalBudget
        }
    })

    it("rejects a corrupt replay rather than repeating a command", () => {
        const first = createProgram()
        first.program.run([{ name: "main", body: "move(1, 0)\nwait(1)" }], "main", first.onError)
        first.program.update(16)
        const snapshot = first.program.snapshot()!
        snapshot.results[0].name = "shoot"
        const restored = createProgram()
        expect(() => restored.program.restore(snapshot, restored.onError)).toThrow()
        expect(restored.robot.move).not.toHaveBeenCalled()
        expect(restored.program.snapshot()).toBeNull()
    })
})
