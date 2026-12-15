import MainScene from "../../CodeLuna";
import { BLOCK_DEPTH, Dirs, WHEEL_CHASSIS_NAME } from "../../main/constants";
import { XY } from "../../main/XY";
import ModularRobot from "../ModularRobot";
import { BlockDefinition } from "./BlockDefinition";
import BaseWheelBlock from "./BaseWheelBlock";
import * as Phaser from 'phaser'

export default class WheelBlock extends BaseWheelBlock {
    chassisImages: Partial<Record<Dirs, Phaser.GameObjects.Image>> = {}

    constructor(scene: MainScene, position: XY, robot: ModularRobot) {
        super(
            scene,
            position, 
            BlockDefinition.wheel,
            robot
        )
    }

    public createChassis(dir: Dirs): void {
        let chassis = this.chassisImages[dir]
        if (!chassis) {
            chassis = this.scene.add.image(this.image.x, this.image.y, WHEEL_CHASSIS_NAME)
                .setDepth(BLOCK_DEPTH + 50)
            chassis.texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
            this.chassisImages[dir] = chassis
            this.scene.uiCamera.ignore(chassis)
            this.visuals.layer.add(chassis)
        }
        chassis.setPosition(this.image.x, this.image.y)
            .setRotation(this.determineChassisRotation(dir))
            .setVisible(true)
        this.updateDamageTint()
        this.updateFreshness()
    }

    public resetChassis() {
        for (const chassis of Object.values(this.chassisImages)) {
            chassis?.setVisible(false)
        }
        this.updateFreshness()
    }

    protected override getFreshnessSources(): Phaser.GameObjects.Image[] {
        return [
            ...super.getFreshnessSources(),
            ...Object.values(this.chassisImages ?? {}).filter(
                (image): image is Phaser.GameObjects.Image => image !== undefined
            )
        ]
    }

    override updateDamageTint() {
        super.updateDamageTint()
        for (const chassis of Object.values(this.chassisImages ?? {})) {
            if (this.image.isTinted) {
                chassis?.setTint(this.image.tintTopLeft)
            } else {
                chassis?.clearTint()
            }
        }
    }

    public override destroy(dropResources = true) {
        for (const chassis of Object.values(this.chassisImages)) {
            chassis?.destroy()
        }
        this.chassisImages = {}
        super.destroy(dropResources)
    }
    
    private determineChassisRotation(dir: Dirs): number {
        return this.rotationForDirection(dir)
    }

    update(animate: boolean = false) {
        super.update(animate)

        for (const chassis of Object.values(this.chassisImages)) {
            chassis?.setPosition(this.image.x, this.image.y)
        }

        if (this.robot != null) {
            this.image.setRotation(this.robot.movingDirectionRadians)
            this.updateFreshness()
        }

    }
}