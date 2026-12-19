import { afterEach, describe, expect, it, vi } from "vitest"
import PublicChat from "../main/PublicChat"
import RobotChatPanel from "../gui/RobotChatPanel"

afterEach(() => vi.unstubAllGlobals())

function createPanel() {
    const nodes: any[] = []
    const createElement = (tag: string) => {
        const node: any = {
            tag,
            style: {},
            children: [],
            attributes: {},
            listeners: {},
            textContent: "",
            value: "",
            append(...children: any[]) { this.children.push(...children) },
            addEventListener(name: string, callback: (...args: any[]) => void) {
                this.listeners[name] = callback
            },
            setAttribute(name: string, value: string) { this.attributes[name] = value },
            getAttribute(name: string) { return this.attributes[name] },
            blur: vi.fn(),
            remove: vi.fn()
        }
        nodes.push(node)
        return node
    }
    vi.stubGlobal("document", {
        createElement,
        body: { appendChild: vi.fn() },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
    })
    vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn() })

    const shutdownHandlers: (() => void)[] = []
    const scene: any = {
        events: { once: vi.fn((_event: string, callback: () => void) => shutdownHandlers.push(callback)) },
        game: { canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } },
        scale: { gameSize: { width: 800, height: 600 } }
    }
    const chat = new PublicChat()
    const panel = new RobotChatPanel(scene, chat)
    return { chat, panel, nodes, shutdownHandlers }
}

describe("robot chat panel", () => {
    it("shows hints by default and expands when a hint arrives", () => {
        const { chat, nodes } = createPanel()
        const toggle = nodes[3]
        const messages = nodes[4]
        const filterInput = nodes[5]

        expect(toggle.tag).toBe("span")
        expect(toggle.tabIndex).toBeUndefined()
        expect(filterInput.value).toBe("hint")
        expect(toggle.getAttribute("aria-expanded")).toBe("false")
        chat.print("Robot status update")
        expect(toggle.getAttribute("aria-expanded")).toBe("false")

        chat.print("[Hint]: Look for a nearby mine")

        expect(toggle.getAttribute("aria-expanded")).toBe("true")
        expect(messages.textContent).toContain("[Hint]: Look for a nearby mine")
    })
})
