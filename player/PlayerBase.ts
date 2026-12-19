import MainScene from "../CodeLuna"
import { BASE_ZONE_RADIUS, SHADOW_DEPTH } from "../main/constants"
import { ImageAssets } from "../main/AssetManifest"
import HPImage from "../main/HPImage"
import MyColors from "../main/MyColors"
import { setDrawDepthFromY } from "../main/WorldDepth"
import * as Phaser from 'phaser'

const BASE_ZONE_VISUAL_OFFSET_Y = 10

export default class PlayerBase extends HPImage {
    readonly zone: Phaser.GameObjects.Arc
    private readonly zoneVisual: Phaser.GameObjects.Ellipse

    constructor(scene: MainScene, x: number, y: number) {
        super(scene, x, y, ImageAssets.misc.structureBase.key)
        this.setImmovable(true)
        setDrawDepthFromY(this)
        scene.robotVisualLayer.add(this)
        scene.robotVisualLayer.queueDepthSort()
        this.zoneVisual = scene.add.ellipse(x, y + BASE_ZONE_VISUAL_OFFSET_Y, BASE_ZONE_RADIUS * 3, BASE_ZONE_RADIUS * 2.2, MyColors.blue, 0.15)
            .setDepth(SHADOW_DEPTH - 1)
        scene.addWorldObject(this.zoneVisual)
        scene.uiCamera.ignore(this.zoneVisual)
        this.zone = scene.add.circle(x, y, BASE_ZONE_RADIUS).setVisible(false)
        scene.physics.add.existing(this.zone, true)
        const body = this.zone.body as Phaser.Physics.Arcade.StaticBody
        body.setCircle(BASE_ZONE_RADIUS)
    }

    override setPosition(x: number, y: number) {
        super.setPosition(x, y)
        setDrawDepthFromY(this, y)
        this.scene.robotVisualLayer?.queueDepthSort()
        this.zoneVisual?.setPosition(x, y + BASE_ZONE_VISUAL_OFFSET_Y)
        this.zone?.setPosition(x, y)
        const body = this.zone?.body as Phaser.Physics.Arcade.StaticBody | undefined
        body?.updateFromGameObject()
        return this
    }

    override destroy() {
        this.zoneVisual?.destroy()
        this.zone?.destroy()
        super.destroy()
    }
}
