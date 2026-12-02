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
                circle.setRadius = (radius: number) => { circle.radius = radius; return circle }
                circle.setFillStyle = (color: number) => { circle.color = color; return circle }
                circles.push(circle)
                return circle
            },
            text: (x: number, y: number, label: string) => {
                labels.push(label)
                const text: any = { x, y, label, setText: vi.fn() }
                text.setOrigin = vi.fn(() => text)
                text.setAlpha = () => text
                texts.push(text)
                return text
            },
            rectangle: (_x: number, y: number) => {
                const handlers: Record<string, () => void> = {}
                const button: any = { y, handlers, interactive: false }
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
    it("places the studio credit at the bottom right", () => {
        const { texts } = createMenu(null)
        const credit = texts.find(text => text.label === "made by Soulwell Studios © 2026")
        expect(credit.x).toBe(WINDOW.x - 10)
        expect(credit.y).toBe(WINDOW.y - 10)
        expect(credit.setOrigin).toHaveBeenCalledWith(1, 1)
    })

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

    it("darkens the planet on contact and restores it as the sun leaves", () => {
        const { menu, circles } = createMenu(null)
        const planet = circles.find(circle => circle.color === MyColors.blue)
        const sun = circles.find(circle => circle.color === MyColors.white && circle.radius === 80)
        const offset = (distance: number) => Math.sqrt(distance ** 2 - (planet.y - sun.y) ** 2)
        const timeAt = (x: number) => (x + sun.radius) / (WINDOW.x + 2 * sun.radius) * 5000
        let last = 0
        const advance = (x: number) => {
            const time = timeAt(x)
            menu.update(time, time - last)
            last = time
        }
        advance(planet.x - offset(93))
        expect(planet.color).toBe(MyColors.blue)
        advance(planet.x - offset(80))
        expect(planet.color).toBeGreaterThanOrEqual(0x00007f)
        expect(planet.color).toBeLessThanOrEqual(0x000080)
        advance(planet.x - offset(68))
        expect(planet.color).toBe(MyColors.black)
        advance(planet.x + offset(68))
        expect(planet.color).toBe(MyColors.black)
        advance(planet.x + offset(80))
        expect(planet.color).toBeGreaterThanOrEqual(0x00007f)
        expect(planet.color).toBeLessThanOrEqual(0x000080)
        advance(planet.x + offset(93))
        expect(planet.color).toBe(MyColors.blue)
        menu.update(5000, 5000 - last)
        expect(planet.color).toBe(MyColors.blue)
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
        const startY = shadow.y
        const startRadius = shadow.radius
        menu.update(100, 100)
        expect(shadow.x).toBeLessThan(startX)
        menu.update(2500, 2400)
        expect(shadow.x).toBe(moon.x)
        expect(shadow.y).toBe(startY)
        expect(shadow.radius).toBe(startRadius)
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
        menu.update(6250, 1250)
        expect(shadow.x).toBeCloseTo((leftX + moon.x) / 2)
        expect(shadow.y).toBeCloseTo((startY + moon.y) / 2)
        expect(shadow.radius).toBeCloseTo((startRadius + moon.radius) / 2)
        expectVisibleContact(-1)
        menu.update(7500, 1250)
        expect(shadow.x).toBe(moon.x)
        expect(shadow.y).toBe(moon.y)
        expect(shadow.radius).toBe(moon.radius)
        menu.update(8750, 1250)
        expect(shadow.x).toBeCloseTo((startX + moon.x) / 2)
        expect(shadow.y).toBeCloseTo((startY + moon.y) / 2)
        expect(shadow.radius).toBeCloseTo((startRadius + moon.radius) / 2)
        expectVisibleContact(1)
        menu.update(9999, 1249)
        expect(shadow.x).toBeCloseTo(startX, 1)
        menu.update(10000, 1)
        expectVisibleContact(1)
        expect(shadow.y).toBe(startY)
        expect(shadow.radius).toBe(startRadius)
        menu.update(10100, 100)
        expect(shadow.x).toBeLessThan(startX)
    })

    it("eases the shadow's expansion and contraction independently", () => {
        const { menu, circles } = createMenu(null)
        const moon = circles.find(circle => circle.color === 0x888888)
        const shadow = circles.find(circle => circle.color === 0x222222)
        const startX = shadow.x
        const startRadius = shadow.radius
        const check = (time: number, xFraction: number, radiusFraction: number) => {
            menu.update(time, time - (menu.sunElapsed as number))
            expect(shadow.x).toBeCloseTo(moon.x + (startX - moon.x) * xFraction)
            expect(shadow.radius).toBeCloseTo(startRadius + (moon.radius - startRadius) * radiusFraction)
        }
        check(5625, -0.84375, 0.15625)
        check(6875, -0.15625, 0.84375)
        check(8125, 0.15625, 0.84375)
        check(9375, 0.84375, 0.15625)
    })

    it("shows saved progress without loading assets and continues without clearing", () => {
        const { menu, labels, buttons, start } = createMenu({ gasToShip: 100, robots: 4 })
        expect(labels).toContain("Code Luna")
        expect(labels).toContain("Continue (100/1000, 4 robots)")
        expect(labels.indexOf("Continue (100/1000, 4 robots)")).toBeLessThan(labels.indexOf("Start New"))
        expect(labels.indexOf("Start New")).toBeLessThan(labels.indexOf("Sandbox mode"))
        expect(buttons.map(button => button.y)).toEqual([
            WINDOW_HALF.y, WINDOW_HALF.y + 60, WINDOW_HALF.y + 120
        ])
        expect(menu.load.image).not.toHaveBeenCalled()
        expect(menu.load.audio).not.toHaveBeenCalled()
        expect(start).not.toHaveBeenCalled()
        buttons[0].handlers.pointerdown()
        expect(RobotCache.clear).not.toHaveBeenCalled()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene")
    })

    it("clears saved progress before starting a normal new game", () => {
        const { buttons, start } = createMenu({ gasToShip: 100, robots: 4 })
        buttons[1].handlers.pointerdown()
        expect(RobotCache.clear).toHaveBeenCalledOnce()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene")
    })

    it("starts sandbox mode without clearing normal saved progress", () => {
        const { buttons, start } = createMenu({ gasToShip: 100, robots: 4 })
        buttons[2].handlers.pointerdown()
        expect(RobotCache.clear).not.toHaveBeenCalled()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene", { sandbox: true })
    })

    it("omits continue without a save and offers sandbox mode", () => {
        const { buttons, labels, start } = createMenu(null)
        expect(buttons).toHaveLength(2)
        expect(buttons[0].y).toBe(WINDOW_HALF.y)
        expect(buttons[1].y).toBe(WINDOW_HALF.y + 60)
        expect(labels.some(label => label.startsWith("Continue"))).toBe(false)
        expect(labels).toContain("Sandbox mode")
        expect(labels).toContain("Start New")
        buttons[1].handlers.pointerdown()
        expect(start).toHaveBeenCalledExactlyOnceWith("MainScene", { sandbox: true })
    })

    it("stays on the menu if saved progress cannot be cleared", () => {
        const { buttons, texts, start } = createMenu({ gasToShip: 100, robots: 4 })
        vi.mocked(RobotCache.clear).mockImplementation(() => { throw new Error("Blocked") })
        buttons[1].handlers.pointerdown()
        expect(start).not.toHaveBeenCalled()
        expect(texts.find(text => text.label === "").setText)
            .toHaveBeenCalledWith("Could not clear saved progress. Check browser storage.")
    })
})
