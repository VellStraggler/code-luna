import type * as Phaser from "phaser"
import type MainScene from "../CodeLuna"

export default class WorldImage {
    private readonly image: Phaser.GameObjects.Image

    constructor(scene: MainScene, x: number, y: number, texture: string) {
        this.image = scene.add.image(x, y, texture)
        scene.addWorldObject(this.image)
    }

    get x() {
        return this.image.x
    }

    get y() {
        return this.image.y
    }

    get active() {
        return this.image.active
    }

    get visible() {
        return this.image.visible
    }

    get textureKey() {
        return this.image.texture.key
    }

    setScale(scale: number) {
        this.image.setScale(scale)
        return this
    }

    setPosition(x: number, y: number) {
        this.image.setPosition(x, y)
        return this
    }

    setDepth(depth: number) {
        this.image.setDepth(depth)
        return this
    }

    getBounds() {
        return this.image.getBounds()
    }

    ignoreCamera(camera: Phaser.Cameras.Scene2D.Camera) {
        camera.ignore(this.image)
        return this
    }

    destroy() {
        this.image.destroy()
    }
}
