import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../player/Player", () => ({ PlayerState: {} }))

import Controls, { MobileControls } from "../player/Controls"
import MovementReleaseLock from "../player/MovementReleaseLock"

function createControls() {
    const controls: any = Object.create(Controls.prototype)
    const keys = { up: false, down: false, left: false, right: false, typing: false }
    controls.wasMoving = false
    controls.movementReleaseLock = new MovementReleaseLock()
    controls.physicallyHeldMovementKeys = new Set()
    controls.isTyping = () => keys.typing
    controls.upPressed = () => keys.up
    controls.downPressed = () => keys.down
    controls.leftPressed = () => keys.left
    controls.rightPressed = () => keys.right
    controls.scene = {
        animateScene: false,
        walkSound: { play: vi.fn(), stop: vi.fn() },
        input: { keyboard: { resetKeys: vi.fn() } }
    }
    controls.mobileControls = { clear: vi.fn(), hasPressed: () => false }
    controls.player = { setVelocity: vi.fn(), setAnimatedTexture: vi.fn() }
    return { controls, keys, sound: controls.scene.walkSound }
}

describe("walking sound", () => {
    it("blocks held movement keys while the game is paused", () => {
        const { controls, keys, sound } = createControls()
        keys.up = true
        controls.updateMovement(100)
        controls.scene.paused = true
        controls.isTyping = (Controls.prototype as any).isTyping
        vi.stubGlobal("document", { activeElement: null })
        try {
            expect(controls.updateMovement(100)).toBe(false)
            expect(controls.player.setVelocity).toHaveBeenLastCalledWith(0, 0)
            expect(sound.stop).toHaveBeenCalledOnce()
        } finally {
            vi.unstubAllGlobals()
        }
    })

    it("blocks movement input during the game intro", () => {
        const { controls, keys, sound } = createControls()
        keys.up = true
        controls.scene.isIntro = true
        controls.isTyping = (Controls.prototype as any).isTyping
        vi.stubGlobal("document", { activeElement: null })
        try {
            expect(controls.updateMovement(100)).toBe(false)
            expect(controls.player.setVelocity).toHaveBeenLastCalledWith(0, 0)
            expect(sound.stop).not.toHaveBeenCalled()
        } finally {
            vi.unstubAllGlobals()
        }
    })

    it("starts once while moving, stops on release, and restarts on movement", () => {
        const { controls, keys, sound } = createControls()
        expect(controls.updateMovement(100)).toBe(false)
        expect(sound.play).not.toHaveBeenCalled()
        keys.up = true
        expect(controls.updateMovement(100)).toBe(true)
        controls.updateMovement(100)
        keys.right = true
        controls.updateMovement(100)
        expect(sound.play).toHaveBeenCalledTimes(1)
        expect(sound.stop).not.toHaveBeenCalled()
        keys.up = false
        keys.right = false
        expect(controls.updateMovement(100)).toBe(false)
        controls.updateMovement(100)
        expect(sound.stop).toHaveBeenCalledTimes(1)
        keys.left = true
        controls.updateMovement(100)
        expect(sound.play).toHaveBeenCalledTimes(2)
    })

    it("stops movement and clears held inputs when movement is cancelled", () => {
        const { controls, keys, sound } = createControls()
        keys.up = true
        controls.updateMovement(100)

        controls.clearInput()

        expect(controls.player.setVelocity).toHaveBeenLastCalledWith(0, 0)
        expect(controls.scene.input.keyboard.resetKeys).toHaveBeenCalledOnce()
        expect(controls.mobileControls.clear).toHaveBeenCalledOnce()
        expect(sound.stop).toHaveBeenCalledOnce()
        expect(controls.wasMoving).toBe(false)
    })

    it("blocks held keyboard and touch movement after damage until every input is released", () => {
        const { controls, keys } = createControls()
        controls.physicallyHeldMovementKeys.add("KeyW")
        controls.mobileControls.hasPressed = () => true
        controls.requireMovementRelease()
        keys.up = true

        expect(controls.updateMovement(100)).toBe(false)
        controls.physicallyHeldMovementKeys.clear()
        keys.up = false
        controls.releaseMovementLockIfClear()
        expect(controls.updateMovement(100)).toBe(false)

        controls.mobileControls.hasPressed = () => false
        controls.releaseMovementLockIfClear()
        keys.up = true
        expect(controls.updateMovement(100)).toBe(true)
    })

    describe("mobile movement", () => {
        it("uses touch directions alongside keyboard input for movement", () => {
            const controls: any = Object.create(Controls.prototype)
            controls.movementReleaseLock = new MovementReleaseLock()
            controls.cursors = { up: { isDown: false }, down: { isDown: false }, left: { isDown: false }, right: { isDown: false } }
            controls.controls = { up: { isDown: false }, down: { isDown: false }, left: { isDown: false }, right: { isDown: true } }
            controls.mobileControls = { isPressed: (direction: string) => direction === "up" }
            controls.isTyping = () => false
            controls.scene = { animateScene: false, walkSound: { play: vi.fn(), stop: vi.fn() } }
            controls.player = { setVelocity: vi.fn(), setAnimatedTexture: vi.fn() }
            expect(controls.updateMovement(100)).toBe(true)
            const [x, y] = controls.player.setVelocity.mock.calls[0]
            expect(x).toBeGreaterThan(0)
            expect(y).toBeLessThan(0)
        })

        describe("mobile movement controls", () => {
            function setup() {
                const buttons = Object.fromEntries(["up", "down", "left", "right"].map(direction => {
                    const button = Object.assign(new EventTarget(), {
                        disabled: false,
                        setPointerCapture: vi.fn()
                    })
                    return [`move-${direction}`, button]
                }))
                const media = new EventTarget()
                const windowTarget = Object.assign(new EventTarget(), { matchMedia: () => media })
                const documentTarget = Object.assign(new EventTarget(), {
                    getElementById: (id: string) => buttons[id] ?? null
                })
                vi.stubGlobal("window", windowTarget)
                vi.stubGlobal("document", documentTarget)
                const controls = new MobileControls()
                const pointer = (direction: string, type: string, id: number) => {
                    const event = Object.assign(new Event(type, { cancelable: true }), { pointerId: id })
                    buttons[`move-${direction}`].dispatchEvent(event)
                    return event
                }
                return { controls, buttons, windowTarget, documentTarget, media, pointer }
            }

            afterEach(() => vi.unstubAllGlobals())

            it("holds multiple directions independently and releases cancelled pointers", () => {
                const { controls, buttons, pointer } = setup()
                expect(pointer("up", "pointerdown", 1).defaultPrevented).toBe(true)
                pointer("right", "pointerdown", 2)
                expect(buttons["move-up"].setPointerCapture).toHaveBeenCalledWith(1)
                expect(controls.isPressed("up")).toBe(true)
                expect(controls.isPressed("right")).toBe(true)
                pointer("up", "pointerup", 1)
                expect(controls.isPressed("up")).toBe(false)
                expect(controls.isPressed("right")).toBe(true)
                pointer("right", "pointercancel", 2)
                expect(controls.isPressed("right")).toBe(false)
            })

            it("clears lost pointers and resets on blur, visibility or layout changes", () => {
                const { controls, windowTarget, documentTarget, media, pointer } = setup()
                pointer("left", "pointerdown", 1)
                pointer("left", "lostpointercapture", 1)
                expect(controls.isPressed("left")).toBe(false)
                for (const [target, event] of [
                    [windowTarget, "blur"], [documentTarget, "visibilitychange"], [media, "change"]
                ] as const) {
                    pointer("down", "pointerdown", 2)
                    target.dispatchEvent(new Event(event))
                    expect(controls.isPressed("down")).toBe(false)
                }
                pointer("up", "pointerdown", 3)
                controls.clear()
                expect(controls.isPressed("up")).toBe(false)
                controls.destroy()
                pointer("down", "pointerdown", 3)
                expect(controls.isPressed("down")).toBe(false)
            })

            it("disables buttons without hiding them and clears active touches", () => {
                const { controls, buttons, pointer } = setup()
                pointer("up", "pointerdown", 1)

                controls.setDisabled(true)

                expect(controls.isPressed("up")).toBe(false)
                expect(Object.values(buttons).every(button => button.disabled)).toBe(true)
                controls.setDisabled(false)
                expect(Object.values(buttons).every(button => !button.disabled)).toBe(true)
            })
        })
    })

    it("stops when typing interrupts movement and resumes afterward", () => {
        const { controls, keys, sound } = createControls()
        keys.up = true
        controls.updateMovement(100)
        keys.typing = true
        expect(controls.updateMovement(100)).toBe(false)
        controls.updateMovement(100)
        expect(sound.stop).toHaveBeenCalledTimes(1)
        keys.typing = false
        controls.updateMovement(100)
        expect(sound.play).toHaveBeenCalledTimes(2)
    })
})
