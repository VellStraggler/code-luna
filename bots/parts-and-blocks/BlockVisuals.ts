import type * as Phaser from "phaser"
import type MainScene from "../../CodeLuna"
import type HPImage from "../../main/HPImage"
import MyColors from "../../main/MyColors"

const FRONT_HEIGHT_SCALE = 0.4
const TOP_HEIGHT_SCALE = 0.9

export default class BlockVisuals {
    readonly layer: Phaser.GameObjects.Layer
    readonly faces: Phaser.GameObjects.Image[] = []
    readonly front?: Phaser.GameObjects.Image
    readonly top?: Phaser.GameObjects.Image
    private readonly frontContainer?: Phaser.GameObjects.Container
    private readonly topContainer?: Phaser.GameObjects.Container
    private readonly parts = new Map<HPImage, Phaser.GameObjects.Image>()

    constructor(private scene: MainScene, private source: HPImage, private isWheel: boolean) {
        this.layer = scene.add.layer()
        scene.robotVisualLayer.add(this.layer)
        if (isWheel) {
            this.layer.add(source.setDepth(0))
            this.faces.push(source)
        } else {
            this.layer.add(source.setDepth(-2).setTint(MyColors.black))
            this.front = scene.add.image(0, 0, source.texture.key, source.frame.name)
            this.top = scene.add.image(0, 0, source.texture.key, source.frame.name)
            this.frontContainer = scene.add.container(0, 0, [this.front]).setDepth(0)
            this.topContainer = scene.add.container(0, 0, [this.top]).setDepth(2)
            this.layer.add([this.frontContainer, this.topContainer])
            this.faces.push(this.front, this.top)
        }
        this.sync()
    }

    addPart(source: HPImage, isDrill: boolean) {
        const visual = this.isWheel ? source : this.scene.add.image(source.x, source.y, source.texture.key, source.frame.name)
        if (!this.isWheel) source.setAlpha(0)
        visual.setDepth(source.depth)
        if (isDrill) this.scene.addWorldObject(visual)
        else this.layer.add(visual)
        this.parts.set(source, visual)
        this.sync()
    }

    partImage(source: HPImage) {
        return this.parts.get(source) ?? source
    }

    removePart(source: HPImage) {
        const visual = this.parts.get(source)
        if (visual && visual !== source) visual.destroy()
        this.parts.delete(source)
    }

    sync() {
        const source = this.source
        if (this.layer.depth !== source.y) this.layer.setDepth(source.y)
        let partOffsetY = 0
        if (this.front && this.top && this.frontContainer && this.topContainer) {
            const sin = Math.abs(Math.sin(source.rotation))
            const cos = Math.abs(Math.cos(source.rotation))
            const rotatedHeight = (face: Phaser.GameObjects.Image) => face.width * sin + face.height * cos
            for (const face of this.faces) {
                if (face.texture.key !== source.texture.key || face.frame.name !== source.frame.name) {
                    face.setTexture(source.texture.key, source.frame.name)
                }
                face.setPosition(0, -rotatedHeight(face) / 2).setRotation(source.rotation)
            }
            const bottom = source.y + source.displayHeight / 2
            this.frontContainer.setPosition(source.x, bottom)
                .setScale(source.scaleX, source.scaleY * FRONT_HEIGHT_SCALE)
                .setVisible(source.visible)
            this.topContainer.setPosition(source.x, bottom - rotatedHeight(this.front) * this.frontContainer.scaleY)
                .setScale(source.scaleX, source.scaleY * TOP_HEIGHT_SCALE)
                .setVisible(source.visible)
            partOffsetY = this.topContainer.y - rotatedHeight(this.top) * this.topContainer.scaleY / 2 - source.y
        }
        for (const [part, visual] of this.parts) {
            if (visual === part) continue
            if (visual.texture.key !== part.texture.key || visual.frame.name !== part.frame.name) {
                visual.setTexture(part.texture.key, part.frame.name)
            }
            visual.setPosition(part.x, part.y + partOffsetY)
                .setRotation(part.rotation)
                .setScale(part.scaleX, part.scaleY)
                .setOrigin(part.originX, part.originY)
                .setVisible(part.visible && source.visible)
        }
    }

    destroy() {
        for (const [source, visual] of this.parts) {
            if (visual !== source) visual.destroy()
        }
        this.parts.clear()
        this.layer.destroy()
    }
}
