import { afterEach, describe, expect, it, vi } from "vitest"
import GameConstants from "../main/constants"
import Handbook from "../gui/Handbook"

afterEach(() => vi.unstubAllGlobals())

class Element {
    style: Record<string, string> = {}
    children: Element[] = []
    listeners: Record<string, () => void> = {}
    className = ""
    textContent = ""
    scrollTop = 0

    append(...children: Element[]) { this.children.push(...children) }
    appendChild(child: Element) { this.children.push(child); return child }
    replaceChildren(...children: Element[]) {
        this.children = children
        this.textContent = ""
    }
    addEventListener(name: string, callback: () => void) { this.listeners[name] = callback }
    setAttribute() {}
    setPointerCapture() {}
}

describe("handbook robot API pages", () => {
    it("renders each API signature in a green monitor-style header with its description below", () => {
        const documentBody = new Element()
        vi.stubGlobal("document", {
            createElement: () => new Element(),
            body: documentBody
        })
        const scene: any = {
            game: {
                canvas: {
                    style: {},
                    getBoundingClientRect: () => ({ left: 0, top: 0 })
                }
            },
            scale: { gameSize: { width: 800, height: 600 } },
            events: { once: vi.fn() }
        }
        const handbook: any = new Handbook(scene, vi.fn(), vi.fn())
        const body = handbook.element.children.find((child: Element) => child.className === "handbook-body")
        const style = handbook.element.children[0] as Element

        expect(style.textContent).toContain("background:#00aa0099")

        for (const pageIndex of [2, 3]) {
            handbook.turn(pageIndex - handbook.page)
            const page = GameConstants.handbookPages[pageIndex]
            const entries = page.apiEntries!
            const rendered = body.children

            expect(rendered).toHaveLength(entries.length + (page.note ? 1 : 0))
            for (let index = 0; index < entries.length; index++) {
                expect(rendered[index].className).toBe("handbook-api-entry")
                expect(rendered[index].children[0].className).toBe("handbook-api-signature")
                expect(rendered[index].children[0].textContent).toBe(entries[index].signature)
                expect(rendered[index].children[1].className).toBe("handbook-api-description")
                expect(rendered[index].children[1].textContent).toBe(entries[index].description)
            }
        }
    })
})
