import { describe, expect, it, vi } from "vitest"
import { mergeRobotFunctions } from "../main/RobotFunctions"
import PythonFunctions from "../main/PythonFunctions"

const fn = (name: string, body: string) => ({ name, body, expanded: true })

describe("merging robot functions", () => {
    it("keeps both conflicting functions, rewrites incoming calls, and avoids existing suffixes", () => {
        const existing = [fn("mine", "return 1"), fn("mine_2", "return 2")]
        const incoming = [
            fn("mine", "return 3"),
            fn("run", 'print(mine())\nprint("mine()")\n# mine()')
        ]
        const merged = mergeRobotFunctions(existing, incoming)!
        expect(merged.map(item => item.name)).toEqual(["mine", "mine_2", "mine_3", "run"])
        expect(merged[3].body).toBe('print(mine_3())\nprint("mine()")\n# mine()')
        expect(incoming[0].name).toBe("mine")

        const print = vi.fn()
        const program = new PythonFunctions({ chat: { print } } as any, { hasDish: () => true } as any)
        const errors: string[] = []
        program.run(merged, "run", error => errors.push(error))
        program.update(16)
        expect(errors).toEqual([])
        expect(print.mock.calls).toEqual([["3"], ["mine()"]])
    })

    it("keeps transitive calls bound to the incoming functions", () => {
        const existing = [fn("run", "helper()"), fn("helper", "return 1")]
        const incoming = [fn("run", "helper()"), fn("helper", "return 2")]
        const merged = mergeRobotFunctions(existing, incoming)!
        expect(merged.map(item => item.name)).toEqual(["run", "helper", "run_2", "helper_2"])
        expect(merged[2].body).toBe("helper_2()")
    })

    it("does not duplicate identical functions when fragments are welded back together", () => {
        const existing = [fn("work", "move(1, 0)")]
        const merged = mergeRobotFunctions(existing, [{ ...existing[0] }])
        expect(merged).toBe(existing)
    })

    it("preserves conflicting duplicate names already present in the incoming list", () => {
        const merged = mergeRobotFunctions(null, [fn("work", "return 1"), fn("work", "return 2")])!
        expect(merged.map(item => [item.name, item.body]))
            .toEqual([["work", "return 1"], ["work_2", "return 2"]])
    })
})
