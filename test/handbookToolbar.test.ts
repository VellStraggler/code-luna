import { afterEach, describe, expect, it, vi } from "vitest"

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
import GameConstants, { BLOCK_RES, SHADOW_DEPTH } from "../main/constants"
import MyColors from "../main/MyColors"
import { ImageAssets } from "../main/AssetManifest"

afterEach(() => vi.unstubAllGlobals())

function createToolbar() {
    const images: {
        texture: string,
        originX: number,
        originY: number,
        setTexture: (texture: string) => unknown
    }[] = []
    const object = (x = 0, y = 0) => {
        const obj: any = { x, y, width: 20, height: 20 }
        for (const method of ["setStrokeStyle", "setInteractive", "setScrollFactor", "setDepth", "on",
            "setScale", "setVisible"]) obj[method] = () => obj
        obj.setOrigin = (originX: number, originY: number) => {
            obj.originX = originX
            obj.originY = originY
            return obj
        }
        obj.setPosition = (nextX: number, nextY: number) => {
            obj.x = nextX
            obj.y = nextY
            return obj
        }
        return obj
    }
    const scene: any = {
        add: {
            rectangle: (x: number, y: number) => object(x, y),
            circle: (x: number, y: number) => object(x, y),
            text: (x: number, y: number) => object(x, y),
            image: (x: number, y: number, texture: string) => {
                const image = Object.assign(object(x, y), {
                    texture,
                    setTexture(key: string) { this.texture = key; return this }
                })
                images.push(image)
                return image
            }
        },
        sound: { play: vi.fn() },
        input: { activePointer: { x: 0, y: 0 } },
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
    gui.toolCursor = { setVisible: vi.fn(), update: vi.fn(), getGameObject: vi.fn() }
    gui.initPlayerTools()
    return { gui, scene, bookImage: images[3] }
}

describe("handbook toolbar", () => {
    it("renders the plus and minus controls as non-button text", () => {
        const gui: any = Object.create(GUI.prototype)
        const elements: any[] = []
        const createElement = (tag: string) => {
            const element: any = {
                tag,
                style: {},
                listeners: {},
                append: vi.fn(),
                addEventListener(name: string, callback: (...args: any[]) => void) {
                    this.listeners[name] = callback
                },
                blur: vi.fn()
            }
            elements.push(element)
            return element
        }
        vi.stubGlobal("document", { createElement })
        gui.robotStatsContent = { append: vi.fn() }
        gui.robotStatValues = new Map()
        gui.robotOfCPU = {}
        gui.scene = { time: { now: 100 } }
        gui.transferRobotResource = vi.fn()

        gui.appendHTMLResourceRow("storedStone", "icons/lunestone")

        const plus = elements[3]
        const minus = elements[4]
        const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() }
        expect(plus.tag).toBe("span")
        expect(minus.tag).toBe("span")
        expect(plus.tabIndex).toBeUndefined()
        expect(minus.tabIndex).toBeUndefined()
        plus.listeners.pointerdown(event)
        minus.listeners.pointerdown(event)

        expect(event.preventDefault).not.toHaveBeenCalled()
        expect(event.stopPropagation).toHaveBeenCalledTimes(2)
    })

    it("uses the held weld texture with its top-right corner at the pointer", () => {
        const { gui, scene } = createToolbar()
        const weldButton = gui.playerTools.iconButtons[1]
        const weldIcon = weldButton.getObjects()[1]
        scene.input.activePointer.x = 120
        scene.input.activePointer.y = 240
        scene.player.playerState = PlayerState.holdingWelder

        gui.updateToolPointer()

        expect(weldIcon.texture).toBe(ImageAssets.tools.welderHeld.key)
        expect([weldIcon.originX, weldIcon.originY]).toEqual([1, 0])
        expect([weldIcon.x, weldIcon.y]).toEqual([120, 240])

        scene.player.playerState = PlayerState.holdingNothing
        gui.updateToolPointer()

        expect(weldIcon.texture).toBe(ImageAssets.tools.welder.key)
        expect([weldIcon.originX, weldIcon.originY]).toEqual([0.5, 0.5])
    })

    it("moves the weld and factory icons to the pointer and restores them on deselection", () => {
        const { gui } = createToolbar()
        const weldButton = gui.playerTools.iconButtons[1]
        const factoryButton = gui.playerTools.iconButtons[2]
        const weldIcon = weldButton.getObjects()[1]
        const factoryIcon = factoryButton.getObjects()[1]
        const weldSlot = { x: weldIcon.x, y: weldIcon.y }
        const factorySlot = { x: factoryIcon.x, y: factoryIcon.y }

        weldButton.select()
        weldButton.followPointer(120, 240)
        expect([weldIcon.x, weldIcon.y]).toEqual([120, 240])
        weldButton.deselect()
        expect([weldIcon.x, weldIcon.y]).toEqual([weldSlot.x, weldSlot.y])

        factoryButton.select()
        factoryButton.followPointer(160, 280)
        expect([factoryIcon.x, factoryIcon.y]).toEqual([160, 280])
        factoryButton.deselect()
        expect([factoryIcon.x, factoryIcon.y]).toEqual([factorySlot.x, factorySlot.y])
    })

    it("keeps monitors closed without changing player visibility while suppressed", () => {
        const gui: any = Object.create(GUI.prototype)
        const player = { setVisible: vi.fn(), visible: false }
        gui.isSuppressed = true
        gui.scene = { player, physics: { overlap: vi.fn(() => true) } }
        gui.toolCursor = { setVisible: vi.fn() }
        gui.playerTools = {
            iconButtons: [{}, { restoreIcon: vi.fn() }, { restoreIcon: vi.fn() }]
        }
        gui.baseGUI = { isVisible: false }
        gui.toggleBaseGUI = vi.fn()

        gui.updateBaseMonitor()
        gui.update()

        expect(gui.toggleBaseGUI).toHaveBeenCalledExactlyOnceWith(false)
        expect(gui.scene.physics.overlap).not.toHaveBeenCalled()
        expect(player.setVisible).not.toHaveBeenCalled()
        expect(player.visible).toBe(false)
    })

    it("keeps the base monitor visible between physics steps and respects dismissal", () => {
        const { gui, scene } = createToolbar()
        gui.baseGUI = {
            isVisible: false,
            setVisibility(visible: boolean) { this.isVisible = visible }
        }
        gui.baseMonitorDismissed = false
        gui.factoryGUI = { isVisible: false, setVisible: vi.fn() }
        gui.robotGUI = { setVisibility: vi.fn() }
        gui.robotStatsGUI = { setVisibility: vi.fn() }
        gui.hideCpuNotifier = vi.fn()
        gui.hideFactoryNotifier = vi.fn()
        gui.playerTools.deselectButtons = vi.fn()
        gui.toggleScreen = vi.fn()
        scene.playerBase = {}
        scene.player.setVisible = vi.fn()
        scene.physics = { overlap: vi.fn(() => true) }
        gui.updateBaseMonitor()
        gui.updateBaseMonitor()
        expect(gui.baseGUI.isVisible).toBe(true)
        expect(gui.toggleScreen).toHaveBeenCalledOnce()
        expect(scene.player.setVisible).toHaveBeenLastCalledWith(false)
        scene.physics.overlap.mockReturnValue(false)
        gui.updateBaseMonitor()
        expect(gui.baseGUI.isVisible).toBe(false)
        expect(scene.player.setVisible).toHaveBeenLastCalledWith(true)
        scene.physics.overlap.mockReturnValue(true)
        gui.updateBaseMonitor()
        expect(gui.baseGUI.isVisible).toBe(true)
        gui.closeMonitor()
        gui.updateBaseMonitor()
        expect(gui.baseGUI.isVisible).toBe(false)
        expect(scene.player.setVisible).toHaveBeenLastCalledWith(true)
    })

    it("does not add robot spawning or movement commands to the base monitor", () => {
        const { gui } = createToolbar()
        gui.launchControls = []
        gui.initCommandGUI()
        expect(gui.baseGUI.list).toHaveLength(0)
    })

    it("hides HTML overlays and clears held actions while paused", () => {
        const { gui } = createToolbar()
        gui.closeMonitor = vi.fn()
        gui.closeBook = vi.fn()
        gui.handbook.isVisible = true
        gui.chatPanel = { element: { hidden: false } }
        gui.menuButtonElement = { hidden: false }
        gui.launchHold = {}
        gui.resourceTransferHold = {}
        gui.setPaused(true)
        expect(gui.closeMonitor).toHaveBeenCalledOnce()
        expect(gui.closeBook).toHaveBeenCalledOnce()
        expect(gui.chatPanel.element.hidden).toBe(true)
        expect(gui.menuButtonElement.hidden).toBe(true)
        expect(gui.launchHold).toBeNull()
        expect(gui.resourceTransferHold).toBeNull()
        gui.setPaused(false)
        expect(gui.chatPanel.element.hidden).toBe(false)
        expect(gui.menuButtonElement.hidden).toBe(false)
        expect(gui.closeMonitor).toHaveBeenCalledOnce()
    })

    it("renders the menu button with the chat-style border and follows canvas resizing", () => {
        const { gui, scene } = createToolbar()
        const listeners: Record<string, (event: any) => void> = {}
        const element = {
            style: {} as Record<string, string>, type: "", className: "", textContent: "",
            addEventListener: (name: string, callback: (event: any) => void) => { listeners[name] = callback },
            remove: vi.fn()
        }
        const append = vi.fn()
        const resize = vi.fn()
        const removeListener = vi.fn()
        let shutdown = () => {}
        vi.stubGlobal("document", { createElement: () => element, body: { append } })
        vi.stubGlobal("window", { addEventListener: resize, removeEventListener: removeListener })
        gui.menuButton = { x: 790, y: 10, width: 60, height: 30 }
        scene.game = { canvas: { getBoundingClientRect: () => ({ left: 20, top: 30, width: 400, height: 300 }) } }
        scene.scale = { gameSize: { width: 800, height: 600 } }
        scene.events = { once: (_name: string, callback: () => void) => { shutdown = callback } }
        scene.pauseGame = vi.fn()
        gui.initMenuButton()
        expect(element.className).toBe("menu-button")
        expect(element.style.border).toBe(`${GameConstants.chat.outlineWidth}px solid ${MyColors.toCssHex(GameConstants.chat.outlineColor)}`)
        expect(element.style.left).toBe("385px")
        expect(element.style.top).toBe("35px")
        expect(element.style.transform).toBe("scale(0.5, 0.5)")
        expect(append).toHaveBeenCalledWith(element)
        const event = { stopPropagation: vi.fn() }
        listeners.pointerdown(event)
        listeners.click(event)
        expect(event.stopPropagation).toHaveBeenCalledTimes(2)
        expect(scene.pauseGame).toHaveBeenCalledOnce()
        expect(resize).toHaveBeenCalledWith("resize", expect.any(Function))
        shutdown()
        expect(removeListener).toHaveBeenCalledWith("resize", resize.mock.calls[0][1])
        expect(element.remove).toHaveBeenCalledOnce()
    })

    describe("rocket launch countdown", () => {
        function createLaunch() {
            const gui: any = Object.create(GUI.prototype)
            const callbacks = new Map<number, () => void>()
            const smokeEvents: any[] = []
            const rocket: any = { x: 22, y: 100, depth: 0, active: true }
            rocket.destroy = vi.fn(() => { rocket.active = false })
            rocket.getBottomCenter = vi.fn(() => ({ x: rocket.x, y: rocket.y + 8 }))
            rocket.setDepth = vi.fn((depth: number) => {
                rocket.depth = depth
                return rocket
            })
            const smoke: any = {
                setScale() { return this },
                setAlpha() { return this },
                setDepth() { return this },
                destroy: vi.fn()
            }
            const rocketShadow = {
                setAlpha: vi.fn(function (this: any) { return this }),
                setDepth: vi.fn(function (this: any) { return this }),
                destroy: vi.fn()
            }
            const scene: any = {
                playerBase: {
                    depth: 300,
                    getBounds: () => ({ left: 10, top: 100, width: 48 })
                },
                add: {
                    image: vi.fn((_x: number, _y: number, texture: string) => {
                        if (texture === ImageAssets.misc.rocket.key) return rocket
                        if (texture === ImageAssets.effects.boxShadow.key) return rocketShadow
                        return smoke
                    })
                },
                addWorldObject: vi.fn(),
                cancelAction: vi.fn(),
                pauseGame: vi.fn(),
                time: {
                    delayedCall: (delay: number, callback: () => void) => callbacks.set(delay, callback),
                    addEvent: vi.fn((config: any) => {
                        const event = { ...config, remove: vi.fn() }
                        smokeEvents.push(event)
                        return event
                    })
                },
                tweens: { add: vi.fn() }
            }
            gui.scene = scene
            gui.mainStats = { getGas: () => 500, incGas: vi.fn(), gasToShip: 0 }
            gui.launchAmount = 20
            gui.launchInProgress = false
            gui.launchCountdown = { hidden: true, textContent: "", style: {} }
            gui.handbook = { isVisible: true }
            gui.closeMonitor = vi.fn()
            gui.closeBook = vi.fn()
            const rocketTweens = () => scene.tweens.add.mock.calls
                .map(([config]: [any]) => config)
                .filter((config: any) => config.targets === rocket)
            const rocketShadowTweens = () => scene.tweens.add.mock.calls
                .map(([config]: [any]) => config)
                .filter((config: any) => config.targets === rocketShadow)
            return { gui, scene, rocket, rocketShadow, callbacks, rocketTweens, rocketShadowTweens, smokeEvents }
        }

        it("counts down in place before launching and credits the payload on departure", () => {
            const {
                gui,
                scene,
                rocket,
                rocketShadow,
                callbacks,
                rocketTweens,
                rocketShadowTweens,
                smokeEvents
            } = createLaunch()
            gui.deployRocket()
            expect(scene.add.image).toHaveBeenCalledWith(22, 100, ImageAssets.misc.rocket.key)
            expect(rocket.setDepth).toHaveBeenCalledExactlyOnceWith(
                scene.playerBase.depth - GameConstants.game.rocketDepthBehindBase
            )
            expect(gui.mainStats.incGas).toHaveBeenCalledWith(-(20 + GameConstants.game.launchGasCost))
            expect(gui.launchCountdown).toEqual({
                hidden: false, textContent: "3...        ", style: { transform: "translate(-50%, -50%)" }
            })
            expect(gui.closeMonitor).toHaveBeenCalledOnce()
            expect(gui.closeBook).toHaveBeenCalledOnce()
            expect(scene.tweens.add).not.toHaveBeenCalled()
            callbacks.get(1000)!()
            expect(gui.launchCountdown.textContent).toBe("3...2...    ")
            callbacks.get(2000)!()
            expect(gui.launchCountdown.textContent).toBe("3...2...1...")
            callbacks.get(3000)!()
            expect(gui.launchCountdown.textContent).toBe("Lift-off")
            expect(gui.launchCountdown.style.transform).toBe("translate(-50%, -50%) scale(0.75)")
            expect(scene.add.image).toHaveBeenCalledWith(
                rocket.x,
                rocket.y + 8,
                ImageAssets.effects.smoke.key
            )
            expect(scene.add.image).toHaveBeenCalledWith(
                rocket.x,
                rocket.y + 8,
                ImageAssets.effects.boxShadow.key
            )
            expect(rocketShadow.setAlpha).toHaveBeenCalledWith(GameConstants.game.rocketShadowAlpha)
            expect(rocketShadow.setDepth).toHaveBeenCalledWith(SHADOW_DEPTH)
            expect(rocketShadowTweens()[0]).toMatchObject({
                y: rocket.y + 8 - GameConstants.game.rocketLaunchHeightBlocks * BLOCK_RES / 2,
                duration: GameConstants.game.rocketLaunchDurationMs,
                ease: "Cubic.easeIn"
            })
            expect(rocketShadowTweens()[1]).toMatchObject({
                scaleX: 0,
                scaleY: 0,
                duration: GameConstants.game.rocketShadowLifetimeMs
            })
            expect(scene.add.image.mock.calls.filter(
                ([, , texture]: unknown[]) => texture === ImageAssets.effects.smoke.key
            )).toHaveLength(1)
            expect(smokeEvents[0].delay).toBe(GameConstants.game.rocketSmokeIntervalMs)
            expect(smokeEvents[0].loop).toBe(true)
            expect(scene.tweens.add).toHaveBeenCalledTimes(4)
            rocket.y = 80
            smokeEvents[0].callback()
            expect(scene.add.image).toHaveBeenLastCalledWith(
                rocket.x,
                rocket.y + 8,
                ImageAssets.effects.smoke.key
            )
            expect(rocketTweens()[0].duration).toBeGreaterThan(4000)
            expect(rocketTweens()[0].ease).toBe("Cubic.easeIn")
            expect(gui.mainStats.gasToShip).toBe(0)
            rocketTweens()[0].onComplete()
            smokeEvents[0].callback()
            expect(scene.add.image.mock.calls.filter(
                ([, , texture]: unknown[]) => texture === ImageAssets.effects.smoke.key
            )).toHaveLength(2)
            expect(smokeEvents[0].remove).toHaveBeenCalledWith(false)
            expect(rocket.setDepth).toHaveBeenCalledOnce()
            expect(gui.mainStats.gasToShip).toBe(20)
            expect(rocket.destroy).toHaveBeenCalledOnce()
            rocketShadowTweens()[1].onComplete()
            expect(rocketShadow.destroy).toHaveBeenCalledOnce()
            callbacks.get(4000)!()
            expect(gui.launchCountdown.hidden).toBe(true)
            expect(gui.launchInProgress).toBe(false)
            gui.launchAmount = 20
            gui.deployRocket()
            expect(gui.launchCountdown.style.transform).toBe("translate(-50%, -50%)")
        })

        it("rejects invalid and overlapping launches without charging gas", () => {
            const { gui, scene } = createLaunch()
            gui.launchAmount = 0
            gui.deployRocket()
            gui.launchAmount = 401
            gui.deployRocket()
            expect(gui.mainStats.incGas).not.toHaveBeenCalled()
            expect(scene.cancelAction).toHaveBeenCalledTimes(2)
            expect(gui.closeMonitor).not.toHaveBeenCalled()
            expect(gui.closeBook).not.toHaveBeenCalled()
            gui.launchAmount = 20
            gui.deployRocket()
            gui.launchAmount = 20
            gui.deployRocket()
            expect(gui.mainStats.incGas).toHaveBeenCalledOnce()
            expect(scene.add.image.mock.calls.filter(
                ([, , texture]: unknown[]) => texture === ImageAssets.misc.rocket.key
            )).toHaveLength(1)
            expect(scene.cancelAction).toHaveBeenCalledTimes(3)
        })

        it("announces reaching the quota once and opens the completion menu after five seconds", () => {
            const { gui, scene, callbacks, rocketTweens } = createLaunch()
            gui.mainStats.gasToShip = GameConstants.game.gasQuota - 20
            gui.deployRocket()
            callbacks.get(3000)!()
            callbacks.get(4000)!()
            rocketTweens()[0].onComplete()
            expect(gui.launchCountdown.textContent).toBe("Quota has been met.")
            expect(gui.launchCountdown.hidden).toBe(false)
            gui.launchAmount = 20
            gui.deployRocket()
            expect(scene.add.image.mock.calls.filter(
                ([, , texture]: unknown[]) => texture === ImageAssets.misc.rocket.key
            )).toHaveLength(1)
            expect(scene.pauseGame).not.toHaveBeenCalled()
            callbacks.get(5000)!()
            expect(gui.launchCountdown.hidden).toBe(true)
            expect(scene.pauseGame).toHaveBeenCalledExactlyOnceWith("QuotaMenu")

            gui.deployRocket()
            callbacks.get(3000)!()
            callbacks.get(4000)!()
            rocketTweens()[1].onComplete()
            expect(gui.launchCountdown.hidden).toBe(true)
            expect(scene.pauseGame).toHaveBeenCalledOnce()
        })

        it("waits for an overlapping countdown before announcing the quota", () => {
            const { gui, scene, callbacks, rocketTweens } = createLaunch()
            gui.mainStats.gasToShip = GameConstants.game.gasQuota - 20
            gui.deployRocket()
            callbacks.get(3000)!()
            callbacks.get(4000)!()
            gui.launchAmount = 20
            gui.deployRocket()
            rocketTweens()[0].onComplete()
            expect(gui.launchCountdown.textContent).toBe("3...        ")
            expect(callbacks.has(5000)).toBe(false)
            callbacks.get(3000)!()
            callbacks.get(4000)!()
            expect(gui.launchCountdown.textContent).toBe("Quota has been met.")
            callbacks.get(5000)!()
            expect(scene.pauseGame).toHaveBeenCalledExactlyOnceWith("QuotaMenu")
        })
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
        expect(bookImage.texture).toBe(ImageAssets.tools.openBook.key)
        expect(scene.player.playerState).toBe(PlayerState.holdingHandbook)
        expect(scene.sound.play).toHaveBeenCalledWith("select")

        gui.selectToolbarItem(3)
        expect(gui.handbook.isVisible).toBe(false)
        expect(bookImage.texture).toBe(ImageAssets.tools.closedBook.key)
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
        expect(bookImage.texture).toBe(ImageAssets.tools.closedBook.key)
        expect(scene.player.playerState).toBe(PlayerState.holdingGun)
        gui.selectToolbarItem(3)
        scene.sound.play.mockClear()
        gui.closeBook()
        expect(gui.playerTools.iconButtons[3].selected).toBe(false)
        expect(bookImage.texture).toBe(ImageAssets.tools.closedBook.key)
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
