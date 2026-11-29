import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../player/Player", () => ({ PlayerState: {} }))

import Controls from "../player/Controls"

function createControls() {
    const controls: any = Object.create(Controls.prototype)
    const keys = { up: false, down: false, left: false, right: false, typing: false }
    controls.wasMoving = false
    controls.isTyping = () => keys.typing
    controls.upPressed = () => keys.up
    controls.downPressed = () => keys.down
    controls.leftPressed = () => keys.left
    controls.rightPressed = () => keys.right
    controls.scene = { animateScene: false, walkSound: { play: vi.fn(), stop: vi.fn() } }
    controls.player = { setVelocity: vi.fn(), setAnimatedTexture: vi.fn() }
    return { controls, keys, sound: controls.scene.walkSound }
}

describe("walking sound", () => {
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

    describe("mobile movement", () => {
        it("uses touch directions alongside keyboard input for movement", () => {
            const controls: any = Object.create(Controls.prototype)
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
