import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({ Scene: class {} }))
vi.mock("../main/RobotCache", () => ({
    default: { summary: vi.fn(), clear: vi.fn() }
}))

import MainMenu from "../main/MainMenu"
import RobotCache from "../main/RobotCache"
import { WINDOW, WINDOW_HALF } from "../main/constants"
import MyColors from "../main/MyColors"

beforeEach(() => vi.resetAllMocks())
afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

function createMenu(summary: { gasToShip: number, robots: number } | null) {
    vi.mocked(RobotCache.summary).mockReturnValue(summary)
    const buttons: any[] = []
    const labels: string[] = []
    const texts: any[] = []
    const circles: any[] = []
    const movementControls = { hidden: false }
    vi.stubGlobal("document", { getElementById: () => movementControls })
    const menu = new MainMenu()
    const start = vi.fn()
    Object.assign(menu, {
        scene: { start },
        cameras: { main: { setBackgroundColor: vi.fn() } },
        add: {
            circle: (x: number, y: number, radius: number, color: number) => {
                const circle: any = { x, y, radius, color, visible: true }
                circle.setDepth = (depth: number) => { circle.depth = depth; return circle }
                circle.setVisible = (visible: boolean) => { circle.visible = visible; return circle }
                circles.push(circle)
                return circle
            },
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
    return { menu: menu as any, buttons, labels, texts, circles, movementControls, start }
}

describe("main menu", () => {
    it("drifts 100 background stars together and wraps each after five seconds off-screen", () => {
        vi.spyOn(Math, "random").mockReturnValue(0.5).mockReturnValueOnce(0.8)
        const { menu, circles } = createMenu(null)
        const stars = circles.filter(circle => circle.color === MyColors.white && circle.radius === 1)
        const [star, other] = stars
        expect(stars).toHaveLength(100)
        const startX = star.x
        const otherStartX = other.x
        const startY = star.y
        expect(star.depth).toBeLessThan(-1)
        menu.update(1000, 1000)
        expect(star.x).toBeCloseTo(startX - 8)
        expect(other.x).toBeCloseTo(otherStartX - 8)
        expect(star.y).toBe(startY)
        const untilExit = (star.x + star.radius) / 8 * 1000
        menu.update(1000 + untilExit + 1, untilExit + 1)
        expect(star.visible).toBe(false)
        expect(star.x + star.radius).toBeLessThan(0)
        menu.update(1000 + untilExit + 4999, 4998)
        expect(star.visible).toBe(false)
        menu.update(1000 + untilExit + 5001, 2)
        expect(star.visible).toBe(true)
        expect(star.x).toBeGreaterThan(WINDOW.x)
        expect(star.x - star.radius).toBeLessThan(WINDOW.x)
    })

    it("moves the larger sun fully through both screen edges without popping into view", () => {
        const { menu, circles, movementControls } = createMenu(null)
        const sun = circles.find(circle => circle.color === MyColors.white && circle.radius === 80)
        const planet = circles.find(circle => circle.color === MyColors.blue)
        const planetX = planet.x
        expect(movementControls.hidden).toBe(true)
        expect(sun.radius).toBe(80)
        expect(sun.x + sun.radius).toBe(0)
        expect(sun.y).toBe(WINDOW_HALF.y)
        expect(sun.depth).toBeLessThan(0)
        expect(planet.y).toBe(sun.y + 44)
        expect(planet.depth ?? 0).toBeGreaterThan(sun.depth)
        menu.update(100, 100)
        expect(sun.visible).toBe(true)
        expect(sun.x + sun.radius).toBeGreaterThan(0)
        expect(sun.x).toBeLessThan(0)
        menu.update(2500, 2400)
        expect(sun.x).toBe(WINDOW_HALF.x)
        const touchesRightAt = (WINDOW.x / (WINDOW.x + 2 * sun.radius)) * 5000
        menu.update(touchesRightAt, touchesRightAt - 2500)
        expect(sun.x + sun.radius).toBeCloseTo(WINDOW.x)
        expect(sun.visible).toBe(true)
        menu.update(4900, 4900 - touchesRightAt)
        expect(sun.visible).toBe(true)
        expect(sun.x - sun.radius).toBeLessThan(WINDOW.x)
        menu.update(5000, 100)
        expect(sun.visible).toBe(false)
        expect(sun.x - sun.radius).toBeGreaterThanOrEqual(WINDOW.x)
        menu.update(9999, 4999)
        expect(sun.visible).toBe(false)
        menu.update(10000, 1)
        expect(sun.visible).toBe(true)
        expect(sun.x + sun.radius).toBe(0)
        menu.update(10100, 100)
        expect(sun.x + sun.radius).toBeGreaterThan(0)
        expect(sun.x).toBeLessThan(0)
        expect(planet.x).toBe(planetX)
    })

    it("keeps the moon's top edge and moves its contained shadow opposite the sun", () => {
        const { menu, circles } = createMenu(null)
        const moon = circles.find(circle => circle.color === 0x888888)
        const shadow = circles.find(circle => circle.color === 0x222222)
        expect(moon.y - moon.radius).toBe(WINDOW.y - WINDOW.y * 0.4)
        expect(shadow.radius).toBeLessThan(moon.radius)
        expect(shadow.y).toBeLessThan(moon.y)
        const expectVisibleContact = (side: -1 | 1) => {
            const dx = shadow.x - moon.x
            const dy = shadow.y - moon.y
            const distance = Math.hypot(dx, dy)
            expect(distance + shadow.radius).toBeCloseTo(moon.radius)
            const contactX = moon.x + moon.radius * dx / distance
            const contactY = moon.y + moon.radius * dy / distance
            expect((contactX - moon.x) * side).toBeGreaterThan(0)
            expect(contactX).toBeGreaterThan(0)
            expect(contactX).toBeLessThan(WINDOW.x)
            expect(contactY).toBeGreaterThan(0)
            expect(contactY).toBeLessThan(WINDOW.y)
        }
        expectVisibleContact(1)
        const startX = shadow.x
        menu.update(100, 100)
        expect(shadow.x).toBeLessThan(startX)
        menu.update(2500, 2400)
        expect(shadow.x).toBe(moon.x)
        expect(Math.hypot(shadow.x - moon.x, shadow.y - moon.y) + shadow.radius)
            .toBeLessThan(moon.radius)
        menu.update(4500, 2000)
        expect(shadow.x - shadow.radius).toBeGreaterThan(moon.x - moon.radius)
        const nearLeftX = shadow.x
        menu.update(4900, 400)
        expect(shadow.x).toBeLessThan(nearLeftX)
        menu.update(5000, 100)
        expectVisibleContact(-1)
        const leftX = shadow.x
        menu.update(5100, 100)
        expect(shadow.x).toBeGreaterThan(leftX)
        menu.update(7500, 2400)
        expect(shadow.x).toBe(moon.x)
        menu.update(9999, 2499)
        expect(shadow.x).toBeCloseTo(startX, 1)
        menu.update(10000, 1)
        expectVisibleContact(1)
        menu.update(10100, 100)
        expect(shadow.x).toBeLessThan(startX)
    })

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
