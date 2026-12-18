import * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import { GUI_DEPTH } from "../main/constants"
import { ImageAssets } from "../main/AssetManifest"
import { PlayerState } from "../player/Player"

export default class ToolCursor {
    private readonly image: Phaser.GameObjects.Image

    constructor(private readonly scene: MainScene) {
        this.image = scene.add.image(0, 0, ImageAssets.misc.target.key)
            .setOrigin(0.5)
            .setScrollFactor(0)
            .setDepth(GUI_DEPTH + 50)
            .setVisible(false)
            .disableInteractive()

        const updatePosition = (pointer: Phaser.Input.Pointer) => {
            this.image.setPosition(pointer.x, pointer.y)
        }
        scene.input.on("pointermove", updatePosition)
        scene.events.once("shutdown", () => scene.input.off("pointermove", updatePosition))
    }

    public update(state: PlayerState) {
        const texture = this.getTexture(state)
        const pointer = this.scene.input.activePointer
        this.image.setPosition(pointer.x, pointer.y)
        this.image.setVisible(texture !== null)
        if (texture) this.image.setTexture(texture)
    }

    public setVisible(visible: boolean) {
        this.image.setVisible(visible)
    }

    public getGameObject() {
        return this.image
    }

    private getTexture(state: PlayerState): string | null {
        switch (state) {
            case PlayerState.holdingGun:
                return ImageAssets.misc.target.key
            default:
                return null
        }
    }
}
