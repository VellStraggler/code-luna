import { afterEach, describe, expect, it, vi } from "vitest"
import RobotFunctionEditor from "../gui/RobotFunctionEditor"

afterEach(() => vi.unstubAllGlobals())

class Element {
    style: Record<string, string> = {}
    children: Element[] = []
    elements = new Map<string, Element>()
    listeners: Record<string, () => void> = {}
    value = ""
    hidden = false
    textContent = ""
    scrollHeight = 20
    scrollTop = 0
    innerHTML = ""
    className = ""
    querySelector(selector: string) {
        if (!this.elements.has(selector)) this.elements.set(selector, new Element())
        return this.elements.get(selector)!
    }
    addEventListener(name: string, callback: () => void) { this.listeners[name] = callback }
    appendChild(child: Element) { this.children.push(child) }
    setAttribute() {}
    click() { this.listeners.click?.() }
}

describe("robot function editor", () => {
    it("plays select only when a run starts successfully and deselect on stop", () => {
        vi.stubGlobal("document", { createElement: () => new Element(), body: new Element() })
        const scene: any = {
            sound: { play: vi.fn() },
            events: { once: vi.fn() },
            cancelAction: vi.fn()
        }
        const editor: any = new RobotFunctionEditor(scene)
        const definition = { name: "work", body: "wait(1)", expanded: false }
        editor.robot = { functions: [definition], program: null }
        editor.appendFunction(definition)
        const row = editor.viewport.children[0]
        row.querySelector(".play-function").click()
        expect(scene.sound.play).toHaveBeenCalledExactlyOnceWith("select")

        definition.body = "("
        row.querySelector(".play-function").click()
        expect(scene.cancelAction).toHaveBeenCalledOnce()
        expect(scene.sound.play).toHaveBeenCalledTimes(1)

        editor.element.querySelector(".stop-function").click()
        expect(scene.sound.play).toHaveBeenLastCalledWith("deselect")
        expect(editor.robot.program.snapshot()).toBeNull()
    })

    it("refreshes the open editor when welding replaces the robot's function list", () => {
        const editor: any = Object.create(RobotFunctionEditor.prototype)
        editor.robot = null
        editor.functions = null
        editor.blur = vi.fn()
        editor.appendFunction = vi.fn()
        editor.viewport = { replaceChildren: vi.fn(), scrollTop: 0 }
        const robot: any = { functions: [{ name: "one", body: "wait(1)", expanded: true }] }

        editor.setRobot(robot)
        editor.appendFunction.mockClear()
        editor.setRobot(robot)
        expect(editor.appendFunction).not.toHaveBeenCalled()

        robot.functions = [...robot.functions, { name: "two", body: "wait(2)", expanded: false }]
        editor.setRobot(robot)
        expect(editor.appendFunction).toHaveBeenCalledTimes(2)
        expect(editor.appendFunction).toHaveBeenCalledWith(robot.functions[1])
    })

    it("keeps transferred functions even when they match a legacy starter", () => {
        const editor: any = Object.create(RobotFunctionEditor.prototype)
        editor.robot = null
        editor.functions = null
        editor.blur = vi.fn()
        editor.appendFunction = vi.fn()
        editor.viewport = { replaceChildren: vi.fn(), scrollTop: 0 }
        const robot: any = { functions: [{ name: "sendHome", body: "goHome()", expanded: true }] }

        editor.setRobot(robot)
        expect(robot.functions).toHaveLength(1)
        expect(editor.appendFunction).toHaveBeenCalledWith(robot.functions[0])
    })
})
