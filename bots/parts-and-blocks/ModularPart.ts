import {XY, xy} from "../../main/XY"
import { PartDefinition } from "./PartDefinition";
import {
    BLOCK_RES, DRILL_DEPTH, DRILL_TARGET_RANGE_METERS, F0, PART_CPU_NAME, PART_DEPTH,
    PART_DRILL_NAME, WELDER_PART
} from "../../main/constants";
import ModularBlock from "./ModularBlock";
import IGameItem from "../contracts/IGameItem";
import MainScene from "../../CodeLuna";
import BaseGameItem from "../contracts/BaseGameItem";
import HPImage from "../../main/HPImage";

export class ModularPart extends BaseGameItem {
    parentBlock: ModularBlock;
    readonly partType: PartDefinition

    /** row index is # of used spots -1, col is ordered position */
    private static localPoses: XY[][] = [
        //1 spot 
        [xy(0,0)],
        //2 spots 
        [xy(-.25, 0), xy(.25, 0)],
        //3 spots
        [xy(0, .25), xy(-.25, -.3), xy(.25, -.3)],
        //4 spots
        [xy(-.25,.25), xy(.25, .25), xy(-.25, -.25), xy(.25, -.25)]
    ]

    constructor(scene: MainScene, parentBlock: ModularBlock, assetKey: string) {

        const partType = PartDefinition.fromAssetKey(assetKey)
        let x = parentBlock.image.x + partType.offset.x
        let y = parentBlock.image.y + partType.offset.y

        super(
            scene, 
            new HPImage(scene, x, y, partType.textureKey + (partType.availableFrames > 1 ? F0 : ""), true)
                .setDepth(assetKey === PART_DRILL_NAME ? DRILL_DEPTH : PART_DEPTH),
            partType.assetKey,
            partType.availableFrames -1,
            partType.textureKey
        )
        this.parentBlock = parentBlock;
        this.partType = partType
        this.currentFrame = 0
        this.image.setTexture(this.getFrameName())
    }

    assignPosition(spots:number ,index:number) {
        const positions = ModularPart.localPoses[spots - 1]
        if (this.assetKey === PART_CPU_NAME) {
            this.localPos = xy()
            return
        }

        const positionedParts = this.parentBlock.modularParts
            .filter(part => part.assetKey !== PART_DRILL_NAME)
        const cpuIndex = positionedParts.findIndex(part => part.assetKey === PART_CPU_NAME)
        const centerIndex = positions.findIndex(position => position.x === 0 && position.y === 0)
        if (cpuIndex < 0 || centerIndex < 0) {
            this.localPos = positions[index]
            return
        }

        const adjustedIndex = index > cpuIndex ? index - 1 : index
        const availablePositions = positions.filter((_, positionIndex) => positionIndex !== centerIndex)
        this.localPos = availablePositions[adjustedIndex] ?? positions[index]
    }

    override rotate(amount: number = 0) {
        if (this.assetKey === WELDER_PART) {
            const safeRotation = this.findWelderRotation(amount)
            this.image.setVisible(safeRotation !== null)
            if (safeRotation === null) {
                this.parentBlock.updateFreshness()
                return
            }
            amount = safeRotation
        }
        super.rotate(amount)
        this.updatePosition()
        this.parentBlock.updateFreshness()
    }

    private getPositionAtRotation(rotation: number): XY {
        const offset = this.localPos.add(this.partType.offset)
        const orbiting = this.assetKey === PART_DRILL_NAME || this.assetKey === WELDER_PART
        const angle = orbiting ? rotation : 0
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        const parentPosition = xy(this.parentBlock.image.x, this.parentBlock.image.y)
        return xy(
            parentPosition.x + offset.x * cos - offset.y * sin,
            parentPosition.y + offset.x * sin + offset.y * cos
        )
    }

    private updatePosition() {
        const position = this.getPositionAtRotation(this.image.rotation)
        this.image.setPosition(position.x, position.y)
    }

    private findWelderRotation(desired: number): number | null {
        const obstacles = this.parentBlock.robot.blocks
            .filter(block => block !== this.parentBlock && block.image.active)
            .map(block => block.image.getBounds())
        const width = Math.abs(this.image.width * this.image.scaleX)
        const height = Math.abs(this.image.height * this.image.scaleY)
        const isClear = (angle: number) => {
            const position = this.getPositionAtRotation(angle)
            const cos = Math.abs(Math.cos(angle))
            const sin = Math.abs(Math.sin(angle))
            const halfWidth = (width * cos + height * sin) / 2
            const halfHeight = (width * sin + height * cos) / 2
            return obstacles.every(bounds =>
                position.x + halfWidth <= bounds.left + 1e-6 ||
                position.x - halfWidth >= bounds.right - 1e-6 ||
                position.y + halfHeight <= bounds.top + 1e-6 ||
                position.y - halfHeight >= bounds.bottom - 1e-6
            )
        }
        if (isClear(desired)) return desired

        let nearest: number | null = null
        let distance = Infinity
        for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
            const difference = Math.abs(Math.atan2(Math.sin(angle - desired), Math.cos(angle - desired)))
            if (difference < distance && isClear(angle)) {
                nearest = angle
                distance = difference
            }
        }
        for (let degree = 1; degree <= 180; degree++) {
            const delta = degree * Math.PI / 180
            if (delta >= distance) break
            if (isClear(desired + delta)) return desired + delta
            if (isClear(desired - delta)) return desired - delta
        }
        return nearest
    }

    /** 0 if part is not activated. */
    public override getEnergyUse() {
        if (this.isActive) {
            return this.partType.energyUsePerMs
        }
        return 0
    }

    override update(animateFrame: boolean = true) {
        const center = xy(this.parentBlock.image.x, this.parentBlock.image.y)
        if (this.assetKey === PART_DRILL_NAME) {
            this.updatePosition()
            const site = this.scene.getNearestMineSite(
                xy(this.image.x, this.image.y), DRILL_TARGET_RANGE_METERS * BLOCK_RES
            )
            if (site) {
                super.rotate(Math.atan2(site.y - center.y, site.x - center.x) + Math.PI / 2)
            }
        } else if (this.assetKey === WELDER_PART) {
            const robot = this.parentBlock.robot
            this.rotate(robot.hasMoved ? robot.movingDirectionRadians + Math.PI / 2 : this.image.rotation)
        }

        this.updatePosition()
        if (!this.isActive && this.maxFrame > 0) {
            this.currentFrame = 0
            this.image.setTexture(this.getFrameName())
        } else {
            this.updateAnimation(animateFrame)
        }
    }
}