import { describe, expect, it, vi } from "vitest"

vi.mock("../main/GameGeometry", () => ({
    default: { originForAlignment: () => ({ x: 0, y: 0 }) }
}))

import { TEXT_SPACING } from "../main/constants"
import { UIIconStatLine } from "../ui-components/StatMessage"

function createScene() {
    const createText = (x: number, y: number, text: string) => ({
        x,
        y,
        text,
        width: text.length * 8,
        height: 16,
        setFontSize() { return this },
        setScrollFactor() { return this },
        setDepth() { return this },
        setOrigin() { return this },
        setPosition(nextX: number, nextY: number) {
            this.x = nextX
            this.y = nextY
            return this
        },
        setX(nextX: number) {
            this.x = nextX
            return this
        },
        setBackgroundColor() { return this },
        setColor() { return this },
        setVisible() { return this }
    })
    const createImage = (x: number, y: number) => ({
        x,
        y,
        width: 16,
        height: 16,
        scaleX: 1,
        scaleY: 1,
        get displayWidth() { return this.width * this.scaleX },
        get displayHeight() { return this.height * this.scaleY },
        getBounds() {
            return { right: this.x + this.displayWidth }
        },
        setScale(scale: number) {
            this.scaleX = scale
            this.scaleY = scale
            return this
        },
        setScrollFactor() { return this },
        setOrigin() { return this },
        setDepth() { return this },
        setPosition(nextX: number, nextY: number) {
            this.x = nextX
            this.y = nextY
            return this
        },
        setVisible() { return this }
    })

    return {
        add: {
            text: createText,
            image: createImage
        }
    } as any
}

describe("icon stat line spacing", () => {
    it("positions text after the scaled icon and gap, including after repositioning", () => {
        const line = new UIIconStatLine(createScene(), 10, 20, "icon", "x", () => 1)

        line.setIconScale(1.5)
        expect(line.textObject.x).toBe(line.iconObject.getBounds().right + TEXT_SPACING)

        line.setPosition(30, 40)
        expect(line.textObject.x).toBe(line.iconObject.getBounds().right + TEXT_SPACING)
        expect(line.textObject.y).toBe(40)
    })
})
