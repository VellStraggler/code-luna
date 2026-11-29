import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/GameGeometry", () => ({ default: {} }))
vi.mock("../player/Player", () => ({
    PlayerState: { holdingGun: 0, holdingWelder: 1, holdingFactoryBlock: 2, holdingHandbook: 3, holdingNothing: 4 }
}))
vi.mock("../bots/parts-and-blocks/CpuPart", () => ({ GuiState: { closed: 0 } }))
vi.mock("../bots/parts-and-blocks/FactoryBlock", () => ({ default: class {} }))
vi.mock("../bots/ModularRobot", () => ({ default: class {} }))
vi.mock("../gui/RobotFunctionEditor", () => ({ default: class {} }))
vi.mock("../gui/FactoryGUI", () => ({ default: class {} }))
vi.mock("../gui/Handbook", () => ({ default: class {} }))
vi.mock("../gui/RobotChatPanel", () => ({ default: class {} }))

import GUI from "../gui/gui"
import { PlayerState } from "../player/Player"

function createToolbar() {
    const images: { texture: string, setTexture: (texture: string) => unknown }[] = []
    const object = () => {
        const obj: any = { x: 0, y: 0, width: 20, height: 20 }
        for (const method of ["setStrokeStyle", "setInteractive", "setScrollFactor", "setDepth", "on",
            "setScale", "setPosition", "setVisible"]) obj[method] = () => obj
        return obj
    }
    const scene: any = {
        add: {
            rectangle: object,
            circle: object,
            text: object,
            image: (_x: number, _y: number, texture: string) => {
                const image = Object.assign(object(), {
                    texture,
                    setTexture(key: string) { this.texture = key; return this }
                })
                images.push(image)
                return image
            }
        },
        sound: { play: vi.fn() },
        player: {
            playerState: PlayerState.holdingNothing,
            toggleHoldingGun() { this.playerState = PlayerState.holdingGun; return true }
        }
    }
    const gui: any = Object.create(GUI.prototype)
    scene.GUI = gui
    gui.scene = scene
    gui.handbook = {
        isVisible: false,
        setVisible(visible: boolean) { this.isVisible = visible }
    }
    gui.bringBookForward = vi.fn()
    gui.bringMonitorForward = vi.fn()
    gui.selectTool = vi.fn()
    gui.initPlayerTools()
    return { gui, scene, bookImage: images[3] }
}

describe("handbook toolbar", () => {
    it("hides HTML overlays and clears held actions while paused", () => {
        const { gui } = createToolbar()
        gui.closeMonitor = vi.fn()
        gui.closeBook = vi.fn()
        gui.handbook.isVisible = true
        gui.chatPanel = { element: { hidden: false } }
        gui.launchHold = {}
        gui.resourceTransferHold = {}
        gui.setPaused(true)
        expect(gui.closeMonitor).toHaveBeenCalledOnce()
        expect(gui.closeBook).toHaveBeenCalledOnce()
        expect(gui.chatPanel.element.hidden).toBe(true)
        expect(gui.launchHold).toBeNull()
        expect(gui.resourceTransferHold).toBeNull()
        gui.setPaused(false)
        expect(gui.chatPanel.element.hidden).toBe(false)
        expect(gui.closeMonitor).toHaveBeenCalledOnce()
    })

    it("uses Escape to close monitors or the book before pausing", () => {
        const { gui, scene } = createToolbar()
        scene.pauseGame = vi.fn()
        gui.closeMonitor = vi.fn()
        gui.closeBook = vi.fn()
        const event = {
            key: "Escape", repeat: false, isComposing: false,
            preventDefault: vi.fn(), stopPropagation: vi.fn()
        }
        gui.monitorOpen = true
        gui.onEscape(event)
        expect(gui.closeMonitor).toHaveBeenCalledOnce()
        expect(scene.pauseGame).not.toHaveBeenCalled()

        gui.monitorOpen = false
        gui.handbook.isVisible = true
        gui.onEscape(event)
        expect(gui.closeBook).toHaveBeenCalledOnce()
        expect(scene.pauseGame).not.toHaveBeenCalled()

        gui.handbook.isVisible = false
        gui.onEscape(event)
        expect(scene.pauseGame).toHaveBeenCalledOnce()
        gui.onEscape({ ...event, repeat: true })
        gui.onEscape({ ...event, isComposing: true })
        gui.onEscape({ ...event, key: "Enter" })
        scene.paused = true
        gui.onEscape(event)
        expect(scene.pauseGame).toHaveBeenCalledOnce()
    })

    it("only plays deselect when a selected slot is cleared, not when switching slots", () => {
        const { gui, scene } = createToolbar()
        gui.selectToolbarItem(0)
        gui.selectToolbarItem(3)
        gui.selectToolbarItem(0)
        expect(scene.sound.play).not.toHaveBeenCalledWith("deselect")

        gui.selectToolbarItem(0)
        expect(scene.sound.play.mock.calls.filter(([key]: [string]) => key === "deselect")).toHaveLength(1)

        scene.player.playerState = PlayerState.holdingGun
        gui.playerTools.deselectButtons()
        expect(scene.sound.play.mock.calls.filter(([key]: [string]) => key === "deselect")).toHaveLength(1)

        gui.selectToolbarItem(0)
        gui.playerTools.deselectButtons()
        expect(scene.sound.play.mock.calls.filter(([key]: [string]) => key === "deselect")).toHaveLength(2)
    })

    it("toggles the book and its texture on repeated activation", () => {
        const { gui, scene, bookImage } = createToolbar()
        gui.selectToolbarItem(3)
        expect(gui.handbook.isVisible).toBe(true)
        expect(bookImage.texture).toBe("openBook")
        expect(scene.player.playerState).toBe(PlayerState.holdingHandbook)
        expect(scene.sound.play).toHaveBeenCalledWith("select")

        gui.selectToolbarItem(3)
        expect(gui.handbook.isVisible).toBe(false)
        expect(bookImage.texture).toBe("closedBook")
        expect(scene.player.playerState).toBe(PlayerState.holdingNothing)
        expect(gui.playerTools.iconButtons[3].selected).toBe(false)
        expect(scene.sound.play.mock.calls.filter(([key]: [string]) => key === "select")).toHaveLength(1)
        expect(scene.sound.play.mock.calls.filter(([key]: [string]) => key === "deselect")).toHaveLength(1)
    })

    it("closes on tool switch or external close and can reopen", () => {
        const { gui, scene, bookImage } = createToolbar()
        gui.selectToolbarItem(3)
        gui.selectToolbarItem(0)
        expect(gui.handbook.isVisible).toBe(false)
        expect(bookImage.texture).toBe("closedBook")
        expect(scene.player.playerState).toBe(PlayerState.holdingGun)
        gui.selectToolbarItem(3)
        scene.sound.play.mockClear()
        gui.closeBook()
        expect(gui.playerTools.iconButtons[3].selected).toBe(false)
        expect(bookImage.texture).toBe("closedBook")
        expect(scene.sound.play).toHaveBeenCalledExactlyOnceWith("deselect")
        gui.closeBook()
        expect(scene.sound.play).toHaveBeenCalledTimes(1)
        gui.selectToolbarItem(3)
        expect(gui.handbook.isVisible).toBe(true)
    })

    it("keeps the book selected when opening a monitor", () => {
        const { gui, scene } = createToolbar()
        gui.selectToolbarItem(3)
        gui.baseGUI = { isVisible: false, setVisibility: vi.fn() }
        gui.factoryGUI = { isVisible: false }
        gui.robotGUI = { isVisible: false, setVisibility: vi.fn() }
        gui.robotStatsGUI = { setVisibility: vi.fn() }
        gui.toggleScreen = vi.fn()
        gui.toggleRobotGUI(true)
        expect(gui.handbook.isVisible).toBe(true)
        expect(gui.playerTools.iconButtons[3].selected).toBe(true)
        expect(scene.player.playerState).toBe(PlayerState.holdingHandbook)
        gui.selectToolbarItem(3)
        expect(gui.handbook.isVisible).toBe(false)
    })
})
