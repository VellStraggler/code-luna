import {XY, xy} from "../../main/XY"
import {
    BLOCK_DEPTH,
    BLOCK_FRESHNESS_MS,
    BLOCK_FRESHNESS_START_WHITENESS,
    BLOCK_RES,
    DEFAULT_DRAG,
    DIRECTION_OFFSETS,
    FRAME_TIME_MS,
    LASER_DAMAGE,
    MAX_SPEED,
    PART_CPU_NAME,
    PART_DRILL_NAME,
    STARTING_GAS_PER_ITEM
} from "../../main/constants";
import { ModularPart } from "./ModularPart";
import { BlockDefinition } from "./BlockDefinition";
import MainScene from "../../CodeLuna";
import HPImage from "../../main/HPImage";
import ModularRobot from "../ModularRobot";
import { PartDefinition } from "./PartDefinition";
import ModularRobots from "../ModularRobots";
import CpuPart from "./CpuPart";
import BaseGameItem from "../contracts/BaseGameItem";
import * as Phaser from 'phaser'
import ResourceDrop from "../../main/ResourceDrop"
import MyColors from "../../main/MyColors"
import { calculateBlockDropResources } from "../../main/gameRules"
import BlockVisuals from "./BlockVisuals"
import { ImageAssets, SoundAssets } from "../../main/AssetManifest"
import { RobotTeams } from "../../main/RobotTeam"


export default class ModularBlock extends BaseGameItem {

    robot: ModularRobot
    modularParts: ModularPart[] = [];
    isHeldByPlayer = false;

    readonly blockType: BlockDefinition;
    // Starter gas is available even on blocks without storage.
    storedGas = STARTING_GAS_PER_ITEM
    storedStone = 0
    hp = 0
    createdAt: number
    printedBy: ModularBlock | null = null
    private freshnessImages = new Map<Phaser.GameObjects.Image, Phaser.GameObjects.Image>()
    private resourcesDropped = false
    protected visuals: BlockVisuals

    constructor(
        scene: MainScene,
        offset:XY, 
        blockType: BlockDefinition,
        robot: ModularRobot
    ) {
        const localPos = offset
        const position = robot.getPosition()
        const x = position.x + localPos.x
        const y = position.y + localPos.y
        const isWheelVisual = blockType === BlockDefinition.wheel || blockType === BlockDefinition.tread

        super(
            scene,
            new HPImage(scene, x, y, blockType.assetKey, true, !isWheelVisual),
            blockType.assetKey,
            blockType.availableFrames -1
        )
        this.robot = robot
        this.localPos = localPos
        this.blockType = blockType
        this.createdAt = scene.time.now

        this.image.setBodySize(BLOCK_RES-2, BLOCK_RES-2, true)
            .setDrag(DEFAULT_DRAG)
            .setDepth(BLOCK_DEPTH)
        this.visuals = new BlockVisuals(scene, this.image, isWheelVisual)
        this.resetHP()
        this.updateFreshness()
    }

    get isFresh() {
        return this.scene.time.now - this.createdAt < BLOCK_FRESHNESS_MS
    }

    protected getFreshnessSources(): Phaser.GameObjects.Image[] {
        return [
            ...(this.blockType === BlockDefinition.wheel ? [] : [this.image]),
            ...this.visuals.faces,
            ...this.modularParts.map(part => this.visuals.partImage(part.image))
        ]
    }

    public updateFreshness() {
        this.updateVisuals()
        if (!this.isFresh) {
            for (const overlay of this.freshnessImages.values()) overlay.destroy()
            this.freshnessImages.clear()
            return
        }
        const alpha = BLOCK_FRESHNESS_START_WHITENESS *
            Math.pow(1 - (this.scene.time.now - this.createdAt) / BLOCK_FRESHNESS_MS, 3)
        for (const image of this.getFreshnessSources()) {
            let overlay = this.freshnessImages.get(image)
            if (!overlay) {
                overlay = this.scene.add.image(image.x, image.y, image.texture.key, image.frame.name)
                    .setTint(MyColors.white)
                    .setTintMode(Phaser.TintModes.FILL)
                this.freshnessImages.set(image, overlay)
                this.scene.uiCamera.ignore(overlay)
                if (image.parentContainer) image.parentContainer.add(overlay)
                else if (image.displayList) image.displayList.add(overlay)
                else this.visuals.layer.add(overlay)
            }
            overlay.setTexture(image.texture.key, image.frame.name)
                .setPosition(image.x, image.y)
                .setRotation(image.rotation)
                .setScale(image.scaleX, image.scaleY)
                .setOrigin(image.originX, image.originY)
                .setDepth(image.depth + 1)
                .setVisible(image.visible)
                .setAlpha(alpha * image.alpha)
        }
    }

    public expireFreshness() {
        this.createdAt = this.scene.time.now - BLOCK_FRESHNESS_MS
        this.updateFreshness()
    }

    public canAutoConnectTo(other: ModularBlock): boolean {
        if (this.isHeldByPlayer || other.isHeldByPlayer ||
            this.robot === other.robot ||
            !this.canWeldTo(other) || !other.canWeldTo(this) ||
            (!this.isFresh && !other.isFresh && this.hp >= this.maxHP && other.hp >= other.maxHP)) return false
        if (this.blockType === BlockDefinition.wheel && other.blockType === BlockDefinition.wheel) return false
        return !this.robot.blocks.some(block => block.printedBy?.robot === other.robot) &&
            !other.robot.blocks.some(block => block.printedBy?.robot === this.robot)
    }

    public canWeldTo(_other: ModularBlock): boolean {
        return true
    }

    public registerWeld(_other: ModularBlock) {}

    public connectRobotAt(otherBlock: ModularBlock): boolean {
        if (this.isHeldByPlayer || otherBlock.isHeldByPlayer || this.robot === otherBlock.robot ||
            !this.canWeldTo(otherBlock) || !otherBlock.canWeldTo(this)) return false
        if (this.blockType === BlockDefinition.wheel && otherBlock.blockType === BlockDefinition.wheel) return false
        if (this.robot.blocks.length < otherBlock.robot.blocks.length) return otherBlock.connectRobotAt(this)

        const dx = otherBlock.image.x - this.image.x
        const dy = otherBlock.image.y - this.image.y
        const direction = Math.abs(dx) >= Math.abs(dy)
            ? xy(dx < 0 ? -1 : 1, 0)
            : xy(0, dy < 0 ? -1 : 1)
        const offset = this.localPos.add(direction.multiply(BLOCK_RES)).subtract(otherBlock.localPos)

        // Move the entire donor by one translation, without overlapping the survivor.
        if (otherBlock.robot.blocks.some(block =>
            this.robot.blocks.some(existing => existing.localPos.equals(block.localPos.add(offset)))
        )) return false

        this.registerWeld(otherBlock)
        otherBlock.registerWeld(this)
        const sparkX = (this.image.x + otherBlock.image.x) / 2
        const sparkY = (this.image.y + otherBlock.image.y) / 2
        this.robot.position = xy(this.image.x, this.image.y).subtract(this.localPos)
        this.robot.absorb(otherBlock.robot, offset)
        const spark = this.scene.add.image(sparkX, sparkY, ImageAssets.effects.weld.key)
            .setDepth(BLOCK_DEPTH + 1)
        this.scene.uiCamera.ignore(spark)
        this.scene.addWorldObject(spark)
        this.scene.time.delayedCall(FRAME_TIME_MS, () => spark.destroy())
        this.scene.playSpatialSound(SoundAssets.weld, xy(sparkX, sparkY))
        return true
    }

    /** adds block. Assigns global position and this as the parent block.
     * Applies an offset of up to one BLOCK_RESOLUTION_AMOUNT away. If dir is not set, the local position will be
     * assumed as already assigned
     */
    public connectBlock(block: this, dir: string = "") {
        if (dir!="") {
            let offset = DIRECTION_OFFSETS[0]
            switch(dir){
                case("down"):
                    offset = DIRECTION_OFFSETS[0]
                    break
                case("up"):
                    offset = DIRECTION_OFFSETS[1]
                    break
                case("right"):
                    offset = DIRECTION_OFFSETS[2]
                    break
                default://left
                    offset = DIRECTION_OFFSETS[3]
                    break
            }
            block.localPos = this.localPos.add(offset.multiply(BLOCK_RES))
        }

        this.robot.addBlock(block)
        this.robot.reload()
        block.update(this.scene.animateScene)
    }

    addPart(scene: MainScene, partType: PartDefinition, robot: ModularRobot | undefined = undefined):this {
        let part!: ModularPart
        if (partType.assetKey == PART_CPU_NAME && robot instanceof ModularRobot) {
            part = new CpuPart(scene, this, robot)
            robot.latestCpuPart = part as CpuPart
        } else {
            part = new ModularPart(scene, this, partType.assetKey)
        }
        this.modularParts.push(part)
        this.visuals.addPart(part.image, part.assetKey === PART_DRILL_NAME)
        if (this.robot.team === RobotTeams.player) this.storeGas(STARTING_GAS_PER_ITEM)
        this.scene.uiCamera.ignore(part.image)
        this.updateDamageTint()
        this.updateFreshness()
        return this
    }
    
    removePart(part: ModularPart): boolean {
        const index = this.modularParts.indexOf(part)
        if (index < 0) return false
        this.modularParts.splice(index, 1)
        const visual = this.visuals.partImage(part.image)
        this.freshnessImages.get(visual)?.destroy()
        this.freshnessImages.delete(visual)
        this.visuals.removePart(part.image)
        part.destroy()
        this.updateFreshness()
        return true
    }

    public disconnect(scene: MainScene, robots: ModularRobots, robot: ModularRobot | null = null) {
        const sourceRobot = robot ?? this.robot
        if (!sourceRobot.blocks.includes(this) || sourceRobot.blocks.length <= 1) return
        sourceRobot.remove(this)
        this.resetHP()
        this.expireFreshness()
        let newRobot = ModularRobot.createFromBlock(scene, this)
        robots.push(newRobot)
        sourceRobot.splitDisconnected()
        return newRobot
    }

    takeDamage(damageAmount: number) {
        this.robot.takeDamage(damageAmount, this)
    }

    dropResources() {
        if (this.resourcesDropped) return
        this.resourcesDropped = true
        const resources = calculateBlockDropResources(
            this.blockType,
            this.modularParts.map(part => part.partType),
            { gas: this.storedGas, stone: this.storedStone }
        )
        const offset = resources.gas > 0 && resources.stone > 0 ? BLOCK_RES / 2 : 0
        if (resources.gas > 0) {
            this.scene.resourceDrops.push(new ResourceDrop(
                this.scene, this.image.x - offset, this.image.y, ImageAssets.icons.cosmorite.key, resources.gas
            ))
        }
        if (resources.stone > 0) {
            this.scene.resourceDrops.push(new ResourceDrop(
                this.scene, this.image.x + offset, this.image.y, ImageAssets.icons.lunestone.key, resources.stone
            ))
        }
    }

    /** Strength sets the number of laser hits to break the block.
     * Block and part redness tracks health lost; detaching resets health and tint.
     */
    get maxHP() {
        return Math.max(1, this.blockType.strength) * LASER_DAMAGE
    }

    resetHP() {
        this.hp = this.maxHP
        this.updateDamageTint()
    }

    updateDamageTint() {
        const healthFraction = Math.max(0, Math.min(1, this.hp / this.maxHP))
        const channel = Math.round(255 * healthFraction)
        const tint = Phaser.Display.Color.GetColor(255, channel, channel)
        for (const image of [...this.visuals.faces,
            ...this.modularParts.flatMap(part => [part.image, this.visuals.partImage(part.image)])]) {
            if (healthFraction == 1) {
                image.clearTint()
            } else {
                image.setTint(tint)
            }
        }
    }

    getEnergyStored() {
        return this.storedGas
    }

    // returns amount that didn't fit in storage
    storeEnergy(amount:number): number {
        const free = Math.max(0, this.getEnergyLimit() - this.storedGas - this.storedStone)
        const stored = Math.min(Math.max(0, amount), free)
        this.storedGas += stored
        return amount - stored
    }

    getEnergyLimit() {
        return this.blockType.storage
    }

    storeGas(amount: number): number {
        if (this.robot.team !== RobotTeams.player) {
            this.storedGas = 0
            this.storedStone = 0
            return amount
        }
        const free = Math.max(0, this.getEnergyLimit() - this.storedGas - this.storedStone)
        const stored = Math.min(Math.max(0, amount), free)
        this.storedGas += stored
        return amount - stored
    }

    storeStone(amount: number): number {
        if (this.robot.team !== RobotTeams.player) {
            this.storedGas = 0
            this.storedStone = 0
            return amount
        }
        const free = Math.max(0, this.getEnergyLimit() - this.storedGas - this.storedStone)
        const stored = Math.min(Math.max(0, amount), free)
        this.storedStone += stored
        return amount - stored
    }

    addEnemyCollider(scene: MainScene, offender: HPImage | Phaser.Physics.Arcade.Image) {
        scene.physics.add.collider(offender, this.image, () => {
            const body = this.image.body
            if (offender === scene.player && body instanceof Phaser.Physics.Arcade.Body) {
                scene.restorePlayerCollision(body)
            }
            if(this.robot.blocks.includes(this)) {
                this.robot.proxyGlobalBlock = this
            }
        }, () => {
            const body = this.image.body
            if (offender === scene.player && !scene.isPlayerMoving() && body instanceof Phaser.Physics.Arcade.Body) {
                scene.preventPlayerPush(body)
            }
            return true
        })
    }

    override destroy(dropResources = true) {
        if (dropResources) this.dropResources()
        for (const overlay of this.freshnessImages.values()) overlay.destroy()
        this.freshnessImages.clear()
        this.modularParts.forEach(part => part.destroy())
        this.modularParts = []
        super.destroy()
        this.visuals.destroy()
    }

    /** Keeps attached block parts aligned and clamps velocity. */
    override update(animateScene: boolean = false) {
        const body = this.image.body
        if (!body) return
        this.image.updateShadow()

        // velocity clamping
        if (body.velocity.length() > MAX_SPEED) {
            body.velocity.normalize().scale(MAX_SPEED)
        }

        const animateRobot = animateScene && this.robot.hasCpu()
        this.updateAnimation(animateRobot)

        for(const part of this.modularParts) {
            const isDrill = part.assetKey === PART_DRILL_NAME
            part.update(isDrill
                ? animateScene && this.robot.isDrilling && part.isActive
                : animateRobot)
        }
        this.updateFreshness()

    }

    protected updateVisuals() {
        this.visuals.sync()
    }
}