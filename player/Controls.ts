import MainScene from "../CodeLuna"
import * as Phaser from 'phaser'
import Player, { PlayerState } from "./Player"
import GameConstants from "../main/constants"
type ControlKeys = {
    up: Phaser.Input.Keyboard.Key
    down: Phaser.Input.Keyboard.Key
    left: Phaser.Input.Keyboard.Key
    right: Phaser.Input.Keyboard.Key
}

type Direction = "up" | "down" | "left" | "right"

export class MobileControls {
    private readonly pointers = new Map<number, Direction>()
    private readonly cleanup: (() => void)[] = []

    constructor() {
        for (const direction of ["up", "down", "left", "right"] as const) {
            const button = document.getElementById(`move-${direction}`) as HTMLButtonElement | null
            if (!button) continue
            const down = (event: PointerEvent) => {
                event.preventDefault()
                this.pointers.set(event.pointerId, direction)
                button.setPointerCapture(event.pointerId)
            }
            const release = (event: PointerEvent) => this.pointers.delete(event.pointerId)
            button.addEventListener("pointerdown", down)
            button.addEventListener("pointerup", release)
            button.addEventListener("pointercancel", release)
            button.addEventListener("lostpointercapture", release)
            this.cleanup.push(() => {
                button.removeEventListener("pointerdown", down)
                button.removeEventListener("pointerup", release)
                button.removeEventListener("pointercancel", release)
                button.removeEventListener("lostpointercapture", release)
            })
        }
        const clear = () => this.pointers.clear()
        const media = window.matchMedia("(max-width: 600px), (max-width: 950px) and (max-height: 500px)")
        window.addEventListener("blur", clear)
        document.addEventListener("visibilitychange", clear)
        media.addEventListener("change", clear)
        this.cleanup.push(() => {
            window.removeEventListener("blur", clear)
            document.removeEventListener("visibilitychange", clear)
            media.removeEventListener("change", clear)
        })
    }

    isPressed(direction: Direction) {
        return Array.from(this.pointers.values()).includes(direction)
    }

    clear() {
        this.pointers.clear()
    }

    destroy() {
        this.pointers.clear()
        for (const cleanup of this.cleanup) cleanup()
    }
}

export default class Controls {
    private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
    private controls!: ControlKeys
    player: Player
    scene: MainScene
    private wasMoving = false
    private mobileControls: MobileControls

    constructor(scene: MainScene, player: Player) {
        this.cursors = scene.input.keyboard!.createCursorKeys()
        this.player = player
        this.scene = scene
        this.mobileControls = new MobileControls()
        this.controls = scene.input.keyboard!.addKeys({
            up:     Phaser.Input.Keyboard.KeyCodes.W,
            down:   Phaser.Input.Keyboard.KeyCodes.S,
            left:   Phaser.Input.Keyboard.KeyCodes.A,
            right:  Phaser.Input.Keyboard.KeyCodes.D
        }) as ControlKeys
        const onToolbarKeyDown = (event: KeyboardEvent) => {
            if (event.repeat || this.isTyping()) return
            const index = GameConstants.controls.toolbarKeyCodes.indexOf(event.code)
            if (index >= 0) this.scene.GUI.selectToolbarItem(index % GameConstants.controls.toolbarItemCount)
        }
        window.addEventListener("keydown", onToolbarKeyDown)
        const clearMobileControls = () => this.mobileControls.clear()
        scene.events.on("pause", clearMobileControls)
        scene.events.once("shutdown", () => {
            scene.events.off("pause", clearMobileControls)
            window.removeEventListener("keydown", onToolbarKeyDown)
            this.mobileControls.destroy()
        })
    }

    leftPressed() {
        return this.cursors.left.isDown || this.controls.left.isDown || this.mobileControls.isPressed("left")
    }

    rightPressed() {
        return this.cursors.right.isDown || this.controls.right.isDown || this.mobileControls.isPressed("right")
    }

    upPressed() {
        return this.cursors.up.isDown || this.controls.up.isDown || this.mobileControls.isPressed("up")
    }

    downPressed() {
        return this.cursors.down.isDown || this.controls.down.isDown || this.mobileControls.isPressed("down")
    }
    spaceJustDown() {
        return !this.isTyping() && Phaser.Input.Keyboard.JustDown(this.cursors.space)
    }

    isMoving() {
        return !this.isTyping() &&
            (Number(this.rightPressed()) !== Number(this.leftPressed()) ||
             Number(this.downPressed()) !== Number(this.upPressed()))
    }

    private isTyping() {
        const active = document.activeElement
        return this.scene.paused || this.scene.typing || active instanceof HTMLInputElement ||
            active instanceof HTMLTextAreaElement || (active instanceof HTMLElement && active.isContentEditable)
    }

    onNonButtonClick(pointer: Phaser.Input.Pointer) {
        const hits = this.scene.input.hitTestPointer(pointer)
        if(
            (hits.some(obj => obj instanceof Phaser.GameObjects.Rectangle)) ||
            (hits.some(obj => obj instanceof Phaser.GameObjects.Text)) ||
            this.scene.GUI.baseGUI.isVisible ||
            this.scene.GUI.isFactoryOpen
        ) return

        switch (this.player.playerState) {
            case PlayerState.holdingGun:
                this.scene.shootAtMousePosition(this.player, pointer)
                break
            case PlayerState.holdingFactoryBlock:
                this.scene.debug_summonBlock(this.player, pointer)
                break
            case PlayerState.holdingWelder:
                this.scene.weldAtMousePosition(this.player, pointer)
                break
            default:
                break
        }
    }

    updateMovement(speed: number) {
        if (this.isTyping()) {
            this.player.setVelocity(0, 0)
            if (this.wasMoving) this.scene.walkSound.stop()
            this.wasMoving = false
            return false
        }

        let goX = 0
        let goY = 0
        if (this.upPressed()) {
            goY -= 1
            this.player.setAnimatedTexture("player/up", this.scene.animateScene)
            if (this.leftPressed()) goX -= 1
            else if (this.rightPressed()) goX += 1
        }
        else if (this.downPressed()) {
            goY += 1
            this.player.setAnimatedTexture("player/down", this.scene.animateScene)
            if (this.leftPressed()) goX -= 1
            else if (this.rightPressed()) goX += 1
        }
        else if (this.leftPressed()) {
            goX -= 1
            this.player.setAnimatedTexture("player/left", this.scene.animateScene)
        }
        else if (this.rightPressed()) {
            goX += 1
            this.player.setAnimatedTexture("player/right", this.scene.animateScene)
        }

        // diagonal movement
        if (goX!=0 && goY!=0) {
            goX *= GameConstants.controls.diagonalMovementScale
            goY *= GameConstants.controls.diagonalMovementScale
        }
        this.player.setVelocity(goX * speed, goY * speed)
        const moving = goX !== 0 || goY !== 0
        if (moving && !this.wasMoving) this.scene.walkSound.play()
        else if (!moving && this.wasMoving) this.scene.walkSound.stop()
        this.wasMoving = moving
        return moving
    }

}