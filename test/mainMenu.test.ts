import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({ Scene: class {} }))
vi.mock("../main/RobotCache", () => ({
    default: { summary: vi.fn(), clear: vi.fn() }
}))

import MainMenu from "../main/MainMenu"
import RobotCache from "../main/RobotCache"

beforeEach(() => vi.resetAllMocks())

function createMenu(summary: { gasToShip: number, robots: number } | null) {
    vi.mocked(RobotCache.summary).mockReturnValue(summary)
    const buttons: any[] = []
    const labels: string[] = []
    const texts: any[] = []
    const menu = new MainMenu()
    const start = vi.fn()
    Object.assign(menu, {
        scene: { start },
        add: {
            text: (_x: number, _y: number, label: string) => {
                labels.push(label)
                const text: any = { setText: vi.fn() }
                text.setOrigin = text.setAlpha = () => text
                texts.push(text)
                return text
            },
            rectangle: () => {
                const handlers: Record<string, () => void> = {}
                const button: any = { handlers, interactive: false }
                button.setStrokeStyle = button.setAlpha = () => button
                button.setInteractive = () => { button.interactive = true; return button }
                button.on = (event: string, callback: () => void) => {
                    handlers[event] = callback
                    return button
                }
                buttons.push(button)
                return button
            }
        },
        load: { image: vi.fn(), audio: vi.fn() }
    })
    menu.create()
    return { menu: menu as any, buttons, labels, texts, start }
}

describe("main menu", () => {
    it("shows saved progress without loading assets and continues without clearing", () => {
        const { menu, labels, buttons, start } = createMenu({ gasToShip: 100, robots: 4 })
        expect(labels).toContain("Code Luna")
        expect(labels).toContain("Continue (100/1000, 4 robots)")
        expect(menu.load.image).not.toHaveBeenCalled()
        expect(menu.load.audio).not.toHaveBeenCalled()
        expect(start).not.toHaveBeenCalled()
        buttons[1].handlers.pointerdown()
        expect(RobotCache.clear).not.toHaveBeenCalled()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene")
    })

    it("clears progress before starting a new game and ignores duplicate clicks", () => {
        const { buttons, start } = createMenu({ gasToShip: 100, robots: 4 })
        vi.mocked(RobotCache.clear).mockImplementation(() => {
            expect(start).not.toHaveBeenCalled()
        })
        buttons[0].handlers.pointerdown()
        buttons[0].handlers.pointerdown()
        expect(RobotCache.clear).toHaveBeenCalledOnce()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene")
    })

    it("disables continue without a save but allows a new game", () => {
        const { buttons, start } = createMenu(null)
        expect(buttons[1].interactive).toBe(false)
        buttons[0].handlers.pointerdown()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene")
    })

    it("stays on the menu if saved progress cannot be cleared", () => {
        const { buttons, texts, start } = createMenu({ gasToShip: 100, robots: 4 })
        vi.mocked(RobotCache.clear).mockImplementation(() => { throw new Error("Blocked") })
        buttons[0].handlers.pointerdown()
        expect(start).not.toHaveBeenCalled()
        expect(texts[1].setText).toHaveBeenCalledWith("Could not clear saved progress. Check browser storage.")
    })
})
