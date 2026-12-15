import MainScene from "../CodeLuna"
import * as Phaser from 'phaser'
import Player, { PlayerState } from "./Player"
import GameConstants from "../main/constants"
import type ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import { xy } from "../main/XY"
import { SoundAssets } from "../main/AssetManifest"
import MovementReleaseLock from "./MovementReleaseLock"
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
    private readonly buttons: HTMLButtonElement[] = []

    constructor(private onRelease: () => void = () => {}) {
        for (const direction of ["up", "down", "left", "right"] as const) {
            const button = document.getElementById(`move-${direction}`) as HTMLButtonElement | null
            if (!button) continue
            button.disabled = false
            this.buttons.push(button)
            const down = (event: PointerEvent) => {
                event.preventDefault()
                this.pointers.set(event.pointerId, direction)
                button.setPointerCapture(event.pointerId)
            }
            const release = (event: PointerEvent) => {
                this.pointers.delete(event.pointerId)
                this.onRelease()
            }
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

    hasPressed() {
        return this.pointers.size > 0
    }

    clear() {
        this.pointers.clear()
        this.onRelease()
    }

    setDisabled(disabled: boolean) {
        for (const button of this.buttons) button.disabled = disabled
        if (disabled) this.clear()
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
    private readonly physicallyHeldMovementKeys = new Set<string>()
    private readonly movementReleaseLock = new MovementReleaseLock()
    private grabbedBlock: ModularBlock | null = null
    private grabbedOffset = xy()
    private grabbedBlockHadNoCollision = false
    private grabbedBlockWasMoving = true

    constructor(scene: MainScene, player: Player) {
        this.cursors = scene.input.keyboard!.createCursorKeys()
        this.player = player
        this.scene = scene
        this.mobileControls = new MobileControls(() => this.releaseMovementLockIfClear())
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
        const movementCodes = new Set([
            "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
            "KeyW", "KeyA", "KeyS", "KeyD"
        ])
        const onMovementKeyDown = (event: KeyboardEvent) => {
            if (movementCodes.has(event.code)) this.physicallyHeldMovementKeys.add(event.code)
        }
        const onMovementKeyUp = (event: KeyboardEvent) => {
            this.physicallyHeldMovementKeys.delete(event.code)
            this.releaseMovementLockIfClear()
        }
        const clearMovementKeys = () => {
            this.physicallyHeldMovementKeys.clear()
            this.releaseMovementLockIfClear()
        }
        window.addEventListener("keydown", onMovementKeyDown)
        window.addEventListener("keyup", onMovementKeyUp)
        window.addEventListener("blur", clearMovementKeys)
        document.addEventListener("visibilitychange", clearMovementKeys)
        const clearMobileControls = () => this.mobileControls.clear()
        scene.events.on("pause", clearMobileControls)
        scene.events.once("shutdown", () => {
            scene.events.off("pause", clearMobileControls)
            window.removeEventListener("keydown", onToolbarKeyDown)
            window.removeEventListener("keydown", onMovementKeyDown)
            window.removeEventListener("keyup", onMovementKeyUp)
            window.removeEventListener("blur", clearMovementKeys)
            document.removeEventListener("visibilitychange", clearMovementKeys)
            this.mobileControls.destroy()
            this.clearGrabbedBlock()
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

    clearInput() {
        this.mobileControls.clear()
        this.physicallyHeldMovementKeys.clear()
        this.scene.input.keyboard?.resetKeys()
        this.releaseMovementLockIfClear()
        this.stopMovement()
    }

    requireMovementRelease() {
        this.movementReleaseLock.lock()
        this.stopMovement()
    }

    private releaseMovementLockIfClear() {
        this.movementReleaseLock.releaseWhenAllInputsAreUp(
            this.physicallyHeldMovementKeys.size > 0,
            this.mobileControls.hasPressed()
        )
    }

    private stopMovement() {
        this.player.setVelocity(0, 0)
        if (this.wasMoving) this.scene.walkSound.stop()
        this.wasMoving = false
    }

    setMobileControlsDisabled(disabled: boolean) {
        this.mobileControls.setDisabled(disabled)
    }

    private isTyping() {
        const active = document.activeElement
        return this.scene.paused || this.scene.isIntro || this.scene.typing || active instanceof HTMLInputElement ||
            active instanceof HTMLTextAreaElement || (active instanceof HTMLElement && active.isContentEditable)
    }

    onNonButtonClick(pointer: Phaser.Input.Pointer) {
        const hits = this.scene.input.hitTestPointer(pointer)
        if(
            (hits.some(obj => obj instanceof Phaser.GameObjects.Rectangle)) ||
            (hits.some(obj => obj instanceof Phaser.GameObjects.Text)) ||
            this.scene.GUI.baseGUI.isVisible ||
            this.scene.GUI.isFactoryOpen ||
            this.scene.GUI.isMonitorOpen
        ) return

        if (this.grabbedBlock) {
            this.dropGrabbedBlock()
            return
        }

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
                this.grabbedBlock = this.scene.grabFreeBlockAtPointer(this.player, pointer)
                if (this.grabbedBlock) {
                    this.grabbedBlock.isHeldByPlayer = true
                    this.grabbedBlock.image.setHeldAppearance(true)
                    this.grabbedOffset = xy(
                        this.grabbedBlock.image.x - this.player.x,
                        this.grabbedBlock.image.y - this.player.y
                    )
                    this.scene.sound.play(SoundAssets.select)
                    const body = this.grabbedBlock.image.body
                    if (body) {
                        this.grabbedBlockHadNoCollision = body.checkCollision.none
                        body.checkCollision.none = true
                        if (body instanceof Phaser.Physics.Arcade.Body) {
                            this.grabbedBlockWasMoving = body.moves
                            // The held position is set directly; Arcade postUpdate must not apply movement again.
                            body.moves = false
                            body.setVelocity(0, 0)
                        }
                    }
                }
                break
        }
    }

    updateGrabbedBlock() {
        const block = this.grabbedBlock
        if (!block) return
        if (!block.image.active || !block.robot.blocks.includes(block)) {
            this.clearGrabbedBlock()
            return
        }

        block.image.setPosition(
            this.player.x + this.grabbedOffset.x + GameConstants.player.heldBlockOffset.x,
            this.player.y + this.grabbedOffset.y + GameConstants.player.heldBlockOffset.y
        )
        const body = block.image.body
        if (body instanceof Phaser.Physics.Arcade.Body) {
            body.updateFromGameObject()
            const playerBody = this.player.body
            if (playerBody instanceof Phaser.Physics.Arcade.Body) {
                body.velocity.set(playerBody.velocity.x, playerBody.velocity.y)
            } else {
                body.velocity.set(0, 0)
            }
        }
        block.robot.position = xy(
            block.image.x - block.localPos.x,
            block.image.y - block.localPos.y
        )
        block.update(this.scene.animateScene)
    }

    private dropGrabbedBlock() {
        const block = this.grabbedBlock
        this.grabbedBlock = null
        if (!block) return
        block.isHeldByPlayer = false
        block.image.setPosition(
            this.player.x + this.grabbedOffset.x,
            this.player.y + this.grabbedOffset.y
        )
        block.image.body?.updateFromGameObject()
        this.restoreGrabbedBlock(block)
        this.scene.sound.play(SoundAssets.deselect)
        block.robot.position = xy(
            block.image.x - block.localPos.x,
            block.image.y - block.localPos.y
        )
        this.scene.weldDroppedBlock(block)
    }

    private clearGrabbedBlock() {
        if (this.grabbedBlock) {
            this.grabbedBlock.isHeldByPlayer = false
            this.restoreGrabbedBlock(this.grabbedBlock)
        }
        this.grabbedBlock = null
    }

    private restoreGrabbedBlock(block: ModularBlock) {
        const body = block.image.body
        if (body) body.checkCollision.none = this.grabbedBlockHadNoCollision
        if (body instanceof Phaser.Physics.Arcade.Body) body.moves = this.grabbedBlockWasMoving
        block.image.setHeldAppearance(false)
    }

    updateMovement(speed: number) {
        if (this.movementReleaseLock.isLocked()) {
            this.stopMovement()
            return false
        }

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