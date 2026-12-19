import CpuPart from "../bots/parts-and-blocks/CpuPart";
import MainScene from "../CodeLuna";
import GameConstants, { CAMERA_FOLLOW_LERP, STARTING_HEALTH } from "../main/constants";
import HPImage from "../main/HPImage";
import { xy } from "../main/XY"
import { ImageAssets, SoundAssets } from "../main/AssetManifest"
import { setDrawDepthFromY } from "../main/WorldDepth"
import { triggerHint } from "../main/Hints"

export default class Player extends HPImage {
    private currentPlayerState = PlayerState.holdingNothing
    closestCPU: CpuPart | null = null

    get playerState() {
        return this.currentPlayerState
    }

    set playerState(state: PlayerState) {
        this.currentPlayerState = state
    }

    constructor(scene: MainScene, x: number, y: number, texture: string) {
        super(scene, x, y, texture)
        this.updateShadowTexture()
        this.updateShadow()
        this.setScale(GameConstants.player.scale)
            .setSize(GameConstants.player.bodyWidth, GameConstants.player.bodyHeight)
            .setDrag(GameConstants.player.drag)
        scene.robotVisualLayer.add(this)
        this.updateDepth()

        const camera = scene.cameras.main
        camera.centerOn(x, y)
        camera.startFollow(this, false, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP)
    }

    override takeDamage(damageAmount: number) {
        if (this.scene.isSandbox || !this.visible) return
        this.scene.playSpatialSound(SoundAssets.pain, xy(this.x, this.y))
        super.takeDamage(damageAmount)
        const hp = typeof this.getHP === "function" ? this.getHP() : STARTING_HEALTH
        if (hp > 0 && hp < STARTING_HEALTH / 2) {
            triggerHint(
                this.scene.chat,
                "low-health",
                "[hint] You're very close to death! Get back to your base to get fixed up"
            )
        }
    }

    protected override onDeath() {
        const gas = this.scene.mainStats.getGas() / 2
        const stone = this.scene.mainStats.getStone() / 2
        if (gas > 0) {
            this.scene.addResourceDrop(this.x, this.y, ImageAssets.icons.cosmorite.key, gas)
            this.scene.mainStats.incGas(-gas)
        }
        if (stone > 0) {
            this.scene.addResourceDrop(this.x, this.y, ImageAssets.icons.lunestone.key, stone)
            this.scene.mainStats.incStone(-stone)
        }
        this.respawn()
        this.setPosition(this.scene.playerBase.x, this.scene.playerBase.y)
    }

    override updateShadow() {
        this.shadow?.setPosition(this.x, this.y)
    }

    override setPosition(x: number, y: number) {
        super.setPosition(x, y)
        this.updateDepth()
        return this
    }

    updateDepth() {
        setDrawDepthFromY(this)
        this.scene.robotVisualLayer?.queueDepthSort()
    }

    override setTexture(key: string) {
        super.setTexture(key)
        if (this.shadow) {
            this.updateShadowTexture()
        }
        return this
    }

    private updateShadowTexture() {
        const key = this.texture.key + "-player-shadow"
        const frame = this.frame
        const width = frame.cutWidth
        const height = frame.cutHeight
        const shear = GameConstants.player.shadowShear
        const squash = GameConstants.player.shadowSquash
        const canvasWidth = Math.ceil(width + height * shear)

        if (!this.scene.textures.exists(key)) {
            const texture = this.scene.textures.createCanvas(key, canvasWidth, height)
            if (!texture) return
            const context = texture.getContext()
            context.imageSmoothingEnabled = false
            // Keep the feet fixed while pushing the top right and down.
            context.setTransform(1, 0, -shear, squash, height * shear, height * (1 - squash))
            context.drawImage(frame.source.image as CanvasImageSource,
                frame.cutX, frame.cutY, width, height, 0, 0, width, height)
            texture.refresh()
        }
        this.shadow?.setTexture(key)
            .setOrigin(this.originX * width / canvasWidth, this.originY)
    }

    toggleHoldingGun() {
        return this.togglePlayerState(PlayerState.holdingGun)
    }
    toggleHoldingWelder() {
        return this.togglePlayerState(PlayerState.holdingWelder)
    }
    toggleHoldingFactoryBlock() {
        const equipped = this.togglePlayerState(PlayerState.holdingFactoryBlock)
        if (equipped) {
            triggerHint(
                this.scene.chat,
                "factory-block-equipped",
                "[hint] Place a factory block (item 3) to start building robots!"
            )
        }
        return equipped
    }

    togglePlayerState(newState: PlayerState) {
        if (this.playerState == newState) {
            this.playerState = PlayerState.holdingNothing
            return false
        } else {
            this.scene.player.playerState = newState
            if (newState !== PlayerState.holdingNothing && newState !== PlayerState.holdingHandbook) {
                this.scene.sound.play(SoundAssets.select)
            }
            return true
        }
    }

}

export enum PlayerState {
    holdingGun,
    holdingWelder,
    holdingFactoryBlock,
    holdingHandbook,
    holdingNothing
}