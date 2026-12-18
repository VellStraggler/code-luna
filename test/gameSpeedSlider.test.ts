import { describe, expect, it, vi } from "vitest"
import GameSpeedSlider from "../main/GameSpeedSlider"
import { SANDBOX_GAME_SPEEDS } from "../main/constants"

function createSlider() {
    const rectangles: any[] = []
    const circles: any[] = []
    const texts: any[] = []
    const inputHandlers = new Map<string, (...args: any[]) => void>()
    const createObject = (
        kind: "rectangle" | "circle" | "text",
        x: number,
        y: number,
        text = "",
        width = 0,
        height = 0
    ) => {
        const object: any = {
            x, y, text, width, height,
            setOrigin: () => object,
            setScrollFactor: () => object,
            setDepth: () => object,
            setStrokeStyle: () => object,
            setFillStyle: () => object,
            setInteractive: () => object,
            on: (event: string, handler: (...args: any[]) => void) => {
                object.handlers ??= {}
                object.handlers[event] = handler
                return object
            },
            setPosition: (nextX: number, nextY: number) => {
                object.x = nextX
                object.y = nextY
                return object
            },
            setText: (nextText: string) => {
                object.text = nextText
                return object
            }
        }
        ;({ rectangle: rectangles, circle: circles, text: texts })[kind].push(object)
        return object
    }
    const scene: any = {
        add: {
            rectangle: (x: number, y: number, width: number, height: number) =>
                createObject("rectangle", x, y, "", width, height),
            circle: (x: number, y: number) => createObject("circle", x, y),
            text: (x: number, y: number, text: string) => createObject("text", x, y, text)
        },
        input: {
            on: (event: string, handler: (...args: any[]) => void) => inputHandlers.set(event, handler),
            off: vi.fn()
        },
        events: { once: vi.fn() }
    }
    const onChange = vi.fn()
    new GameSpeedSlider(scene, onChange)
    return { rectangles, circles, texts, inputHandlers, onChange }
}

describe("sandbox game speed slider", () => {
    it("uses evenly spaced stops and snaps pointer selections to the options", () => {
        const { rectangles, circles, texts, onChange } = createSlider()
        const trackHitArea = rectangles[2]
        const trackMarkers = circles.slice(0, SANDBOX_GAME_SPEEDS.length)
        const distances = trackMarkers.slice(1).map((marker, index) => marker.x - trackMarkers[index].x)
        expect(distances.every(distance => Math.abs(distance - distances[0]) < 1e-10)).toBe(true)
        expect(texts.slice(2).map(text => text.text)).toEqual(SANDBOX_GAME_SPEEDS.map(String))
        const panelLeft = rectangles[0].x - rectangles[0].width / 2
        const panelRight = rectangles[0].x + rectangles[0].width / 2
        expect(texts[0].x - panelLeft).toBeGreaterThan(10)
        expect(panelRight - texts[1].x).toBeGreaterThan(10)
        expect(trackMarkers[0].y - texts[0].y).toBeLessThan(34)
        expect(texts[2].y - trackMarkers[0].y).toBeLessThan(15)

        const pointerX = trackMarkers[4].x
        trackHitArea.handlers.pointerdown(
            { x: pointerX }, 0, 0, { stopPropagation: vi.fn() }
        )
        expect(onChange).toHaveBeenCalledExactlyOnceWith(5)
        expect(circles[6].x).toBe(pointerX)
    })
})
