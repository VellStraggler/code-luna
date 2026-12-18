import * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import type Player from "../player/Player"
import {
    BLOCK_DEPTH,
    BLOCK_RES,
    RESOURCE_DROP_ATTRACT_RANGE_METERS,
    RESOURCE_DROP_LIFETIME_MS,
    RESOURCE_DROP_SPEED
} from "./constants"
import { ImageAssets } from "./AssetManifest"
import WorldImage from "./WorldImage"

export type ResourceDropTexture =
    | typeof ImageAssets.icons.cosmorite.key
    | typeof ImageAssets.icons.lunestone.key

export default class ResourceDrop {
    readonly image: WorldImage
    private x: number
    private y: number
    private elapsed = 0

    constructor(
        private scene: MainScene,
        x: number,
        y: number,
        private texture: ResourceDropTexture,
        readonly amount: number
    ) {
        this.x = x
        this.y = y
        this.image = new WorldImage(scene, x, y, texture)
            .setScale(0.75)
            .setDepth(BLOCK_DEPTH + 1)
        this.image.ignoreCamera(scene.uiCamera)
    }

    update(delta: number, player: Player, collect: (texture: string, amount: number) => void) {
        this.elapsed += delta
        if (this.elapsed >= RESOURCE_DROP_LIFETIME_MS) {
            this.image.destroy()
            return false
        }
        const distance = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y)
        if (distance <= RESOURCE_DROP_ATTRACT_RANGE_METERS * BLOCK_RES) {
            const step = Math.min(distance, RESOURCE_DROP_SPEED * delta / 1000)
            if (distance > 0) {
                this.x += (player.x - this.x) / distance * step
                this.y += (player.y - this.y) / distance * step
            }
        }

        this.image.setPosition(this.x, this.y + Math.sin(this.elapsed / 500) * 2)
        if (!Phaser.Geom.Intersects.RectangleToRectangle(
            this.image.getBounds(), player.getBounds()
        )) return true

        collect(this.texture, this.amount)
        this.image.destroy()
        return false
    }
}
