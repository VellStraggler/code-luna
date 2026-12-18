import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({ Scene: class {} }))

import PauseMenu from "../main/PauseMenu"
import QuotaMenu from "../main/QuotaMenu"

afterEach(() => vi.unstubAllGlobals())

function createMenu(Menu: typeof PauseMenu | typeof QuotaMenu = PauseMenu, sandbox = false) {
    const windowTarget = new EventTarget()
    vi.stubGlobal("window", windowTarget)
    const buttons: Record<string, () => void>[] = []
    const labels: string[] = []
    const scene = { stop: vi.fn(), start: vi.fn(), resume: vi.fn() }
    let shutdown!: () => void
    const menu = new Menu()
    Object.assign(menu, {
        scene,
        events: { once: (_event: string, handler: () => void) => { shutdown = handler } },
        add: {
            rectangle: () => {
                const handlers: Record<string, () => void> = {}
                const object: any = {}
                object.setStrokeStyle = object.setInteractive = () => object
                object.on = (event: string, handler: () => void) => {
                    handlers[event] = handler
                    return object
                }
                buttons.push(handlers)
                return object
            },
            text: (_x: number, _y: number, label: string) => {
                labels.push(label)
                return { setOrigin: vi.fn() }
            }
        }
    })

    if (Menu === PauseMenu) (menu as PauseMenu).create({ sandbox })
    else menu.create()
    const escape = (repeat = false) => {
        const event = Object.assign(new Event("keydown", { cancelable: true }), {
            key: "Escape", repeat, isComposing: false
        })
        windowTarget.dispatchEvent(event)
        return event
    }
    return { buttons, labels, scene, shutdown, escape }
}

describe("pause menu", () => {
    it("returns to the same game without starting a new scene", () => {
        const { buttons, labels, scene, shutdown } = createMenu()
        expect(labels).toEqual(["Paused", "Main Menu", "Return to game", "Settings"])
        buttons[2].pointerdown()
        expect(scene.resume).toHaveBeenCalledExactlyOnceWith("MainScene")
        expect(scene.stop).toHaveBeenCalledExactlyOnceWith()
        expect(scene.start).not.toHaveBeenCalled()
        shutdown()
    })

    describe("quota menu", () => {
        it("resumes the existing game on Continue", () => {
            const { buttons, labels, scene } = createMenu(QuotaMenu)
            expect(labels).toEqual(["You have fulfilled your purpose.", "Continue", "End Game"])
            buttons[1].pointerdown()
            expect(scene.resume).toHaveBeenCalledExactlyOnceWith("MainScene")
            expect(scene.stop).toHaveBeenCalledExactlyOnceWith()
            expect(scene.start).not.toHaveBeenCalled()
        })

        it("returns to the main menu on End Game", () => {
            const { buttons, scene } = createMenu(QuotaMenu)
            buttons[2].pointerdown()
            expect(scene.stop).toHaveBeenCalledExactlyOnceWith("MainScene")
            expect(scene.start).toHaveBeenCalledExactlyOnceWith("MainMenu")
            expect(scene.resume).not.toHaveBeenCalled()
        })
    })

    it("stops the game when returning to the main menu", () => {
        const { buttons, scene, shutdown } = createMenu()
        buttons[1].pointerdown()
        expect(scene.stop).toHaveBeenCalledExactlyOnceWith("MainScene")
        expect(scene.start).toHaveBeenCalledExactlyOnceWith("MainMenu")
        expect(scene.resume).not.toHaveBeenCalled()
        shutdown()
    })

    it("resets the sandbox into a fresh sandbox scene", () => {
        const { buttons, labels, scene } = createMenu(PauseMenu, true)
        expect(labels).toEqual(["Paused", "Reset", "Main Menu", "Return to game", "Settings"])
        buttons[1].pointerdown()
        expect(scene.stop).toHaveBeenCalledExactlyOnceWith("MainScene")
        expect(scene.start).toHaveBeenCalledExactlyOnceWith("MainScene", { sandbox: true })
        expect(scene.resume).not.toHaveBeenCalled()
    })

    it("returns on Escape, ignores repeats, and removes its listener on shutdown", () => {
        const { scene, shutdown, escape } = createMenu()
        escape(true)
        expect(scene.resume).not.toHaveBeenCalled()
        expect(escape().defaultPrevented).toBe(true)
        expect(scene.resume).toHaveBeenCalledOnce()
        shutdown()
        escape()
        expect(scene.resume).toHaveBeenCalledOnce()
    })
})
