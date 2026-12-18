import GameConstants, { BATTERY_SIZE, BLOCK_RES, BLOCK_WHEEL_NAME, CAMERA_SCAN_ENERGY_USE, CAMERA_SCAN_RADIUS, DIRECTION_OFFSETS, ENERGY_MS_PER_WHEEL, FACTORY_BLOCK, GAS_MINE_RATE, generateId, LASER_ENERGY_USE, MINING_RATE_MS, PART_BATTERY_NAME, PART_CAMERA_NAME, PART_CPU_NAME, PART_DISH_NAME, PART_DRILL_NAME, PART_GUN_NAME, PART_TRANSMITTER_NAME, STONE_MINE_RATE, WELDER_PART } from "../main/constants";
import ModularBlock from "./parts-and-blocks/ModularBlock";
import { ModularPart } from "./parts-and-blocks/ModularPart";
import { xy, XY } from "../main/XY";
import { BlockDefinition } from "./parts-and-blocks/BlockDefinition";
import { PartDefinition } from "./parts-and-blocks/PartDefinition";
import HPImage from "../main/HPImage";
import MainScene from "../CodeLuna";
import IGameFighter from "./contracts/IGameFighter";
import * as Phaser from 'phaser'
import CpuPart from "./parts-and-blocks/CpuPart";
import BlockBuilder from "./parts-and-blocks/builderClasses";
import BaseWheelBlock from "./parts-and-blocks/BaseWheelBlock";
import TreadBlock from "./parts-and-blocks/TreadBlock";
import WheelBlock from "./parts-and-blocks/WheelBlock";
import GameGeometry from "../main/GameGeometry";
import FactoryBlock, { PrintStrings } from "./parts-and-blocks/FactoryBlock";
import PythonFunctions, { type RobotFunction } from "../main/PythonFunctions";
import {
    accumulateMovementIdleMs,
    canContinueMining,
    getMovementIdleSample,
    isBaseRobotConfiguration,
    metersToPixels,
    proxyRelativePosition
} from "../main/gameRules";
import { copyRobotFunctions, mergeRobotFunctions } from "../main/RobotFunctions";
import ScannedObject from "../main/ScannedObject";
import { areHostileTeams, RobotTeams, type RobotTeam } from "../main/RobotTeam";

function areBlocksAdjacent(first: ModularBlock, second: ModularBlock) {
    const dx = Math.abs(first.localPos.x - second.localPos.x)
    const dy = Math.abs(first.localPos.y - second.localPos.y)
    return (dx === BLOCK_RES && dy === 0) || (dy === BLOCK_RES && dx === 0)
}

/**
 * Holds larger robot data, such as the supposed source block,
 * sum vars like total weight, and available modular parts
 */
export default class ModularRobot implements IGameFighter{
    scene: MainScene
    readonly id: number;
    team: RobotTeam
    public position: XY
    public proxyGlobalBlock: ModularBlock | null = null
    public blocks: ModularBlock[] = []
    public parts: ModularPart[] = []
    public movingDirectionRadians = 0
    public hasMoved = false

    public latestCpuPart: CpuPart | null = null
    public latestDrillPart: ModularPart | null = null
    public isDrilling = false
    private miningBlocked = false
    public guns: ModularPart[] = []
    public wheels: BaseWheelBlock[] = []
    public factoryBlocks: FactoryBlock[] = []
    public program: PythonFunctions | null = null
    public functions: RobotFunction[] | null = null

    private timeIdle = 0
    private lastIdlePosition: XY | null = null
    private lastIdleBody: Phaser.Physics.Arcade.Body | null = null
    private movementIdleSampleElapsedMs = 0

    goal: XY | null = null
    
    /** assetKey: count, for quick evaluation of abilities */
    private objectCounts: {[key:string]: number} = {}
    private weight = 0;
    private gasCost = 0;
    private stoneCost = 0;

    // Energy
    public baseEnergyUsePerMs = 0
    public maxCharge = 0
    public baseEnergyNeed = 1
    public maxSpeed = 0;
    private wheelCount = 0;
    
    storageSpace = 0;
    get storedGas() {
        return this.team === RobotTeams.player
            ? this.blocks.reduce((total, block) => total + block.storedGas, 0)
            : 0
    }
    set storedGas(amount: number) {
        this.setStoredResource("storedGas", amount)
    }
    get storedStone() {
        return this.team === RobotTeams.player
            ? this.blocks.reduce((total, block) => total + block.storedStone, 0)
            : 0
    }
    set storedStone(amount: number) {
        this.setStoredResource("storedStone", amount)
    }
    getFreeStorage() {
        if (this.team !== RobotTeams.player) return 0
        return this.blocks.reduce((total, block) => total + Math.max(
            0, block.blockType.storage - block.storedGas - block.storedStone
        ), 0)
    }
    cores = 0;
    canCreate = false;
    canSend = false; canReceive = false;

    /* use create(...) or createFromBlock(...) instead **/
    private constructor(scene: MainScene, position: XY, id?: number, team: RobotTeam = RobotTeams.player) {
        this.scene = scene
        this.id = generateId(id)
        this.position = position
        this.team = team
    }

    static create(
        scene: MainScene,
        x: number,
        y: number,
        blocktype: BlockDefinition = BlockDefinition.sleek,
        id?: number,
        team: RobotTeam = RobotTeams.player
    ) {
        let newRobot = new this(scene, xy(x,y), id, team)
        newRobot.addBlock(BlockBuilder.new(scene, xy(), blocktype, newRobot))
        newRobot.addEnemyCollider(scene.player)
        return newRobot
    }

    static createFromBlock(scene: MainScene, sourceBlock: ModularBlock) {
        return this.createFromBlocks(scene, [sourceBlock])
    }

    private static createFromBlocks(scene: MainScene, blocks: ModularBlock[]) {
        const anchor = blocks[0]
        const offset = anchor.localPos
        let newRobot = new this(scene, xy(anchor.image.x, anchor.image.y), undefined, anchor.robot.team)
        newRobot.movingDirectionRadians = anchor.robot.movingDirectionRadians
        newRobot.hasMoved = anchor.robot.hasMoved
        if (blocks.some(block => block.modularParts.some(part => part.assetKey === PART_CPU_NAME))) {
            newRobot.functions = copyRobotFunctions(anchor.robot.functions)
        }
        for (const block of blocks) {
            block.localPos = block.localPos.subtract(offset)
            newRobot.addBlock(block)
        }
        newRobot.reload()
        newRobot.addEnemyCollider(scene.player)
        return newRobot
    }
    
    /** Position is based on the source block */
    getPosition() {
        return this.position;
    }

    getHitboxes(): HPImage[] {
        return this.blocks.map(block => block.image)
    }

    equals(other:ModularRobot) {
        return other.id == this.id
    }

    /** drop resources and remove self from robot list */
    destroy(dropResources = true) {
        this.program?.cancel()
        for(const block of this.blocks) {
            block.destroy(dropResources)
        }
        this.blocks = []
        this.proxyGlobalBlock = null
        this.goal = null
        this.resetAbilities()
        this.scene.robots.robots = this.scene.robots.robots.filter(robot => robot !== this)
    }

    public absorb(robot: ModularRobot, offset: XY) {
        if (robot === this) return this

        this.functions = mergeRobotFunctions(this.functions, robot.functions)
        const blocks = robot.blocks
        robot.blocks = []
        robot.destroy()

        for (const block of blocks) {
            block.localPos = block.localPos.add(offset)
            this.addBlock(block)
        }
        return this.reload()
    }

    /** A broken block detaches, and any disconnected groups become separate robots. */
    takeDamage(damageAmount: number, target: any) {
        const block = target as ModularBlock
        if (!this.blocks.includes(block)) return
        block.hp = Math.max(0, block.hp - damageAmount)
        block.updateDamageTint()
        if (block.hp > 0) return

        if (this.blocks.length == 1) {
            this.destroy()
        } else {
            block.disconnect(this.scene, this.scene.robots, this)
        }
    }
    getHP(): number {
        return this.blocks.reduce((total, block) => total + block.hp, 0)
    }

    remove(block: ModularBlock) {
        this.blocks = this.blocks.filter(b => !b.equals(block))
        if (block instanceof WheelBlock) block.resetChassis()
        if(this.proxyGlobalBlock == block) {
            this.proxyGlobalBlock = this.blocks[0] ?? null
        }
        this.updateChassis()
        console.log("length after: " + this.blocks.length)
        return block
    }

    public splitDisconnected() {
        const unvisited = new Set(this.blocks)
        const components: ModularBlock[][] = []
        for (const start of this.blocks) {
            if (!unvisited.delete(start)) continue
            const connected = new Set([start])
            const queue = [start]
            for (let i = 0; i < queue.length; i++) {
                const current = queue[i]
                for (const block of unvisited) {
                    const dx = Math.abs(block.localPos.x - current.localPos.x)
                    const dy = Math.abs(block.localPos.y - current.localPos.y)
                    if ((dx == BLOCK_RES && dy == 0) || (dy == BLOCK_RES && dx == 0)) {
                        unvisited.delete(block)
                        connected.add(block)
                        queue.push(block)
                    }
                }
            }
            // Preserve storage fill/drain order rather than the traversal order.
            components.push(this.blocks.filter(block => connected.has(block)))
        }

        if (components.length == 0) {
            this.destroy()
            return
        }
        const retained = components.find(component =>
            this.proxyGlobalBlock != null && component.includes(this.proxyGlobalBlock)
        ) ?? components[0]
        this.blocks = retained
        this.proxyGlobalBlock = this.proxyGlobalBlock && retained.includes(this.proxyGlobalBlock)
            ? this.proxyGlobalBlock : retained[0]
        this.position = xy(this.proxyGlobalBlock.image.x, this.proxyGlobalBlock.image.y)
            .subtract(this.proxyGlobalBlock.localPos)

        for (const component of components) {
            if (component !== retained) {
                for (const block of component) block.expireFreshness()
                this.scene.robots.push(ModularRobot.createFromBlocks(this.scene, component))
            }
        }
        this.reload()
        if (!this.hasCpu()) {
            this.stopAfterCpuDisconnect()
        }
    }

    private stopAfterCpuDisconnect() {
        this.program?.cancel()
        this.functions = null
        this.goal = null
        this.stopDrilling()
        this.wheels.forEach(wheel => wheel.deactivate())
        for (const block of this.blocks) block.image.setVelocity(0, 0)
        this.scene.updateRobotSounds?.()
    }

    private setStoredResource(resource: "storedGas" | "storedStone", total: number) {
        if (this.team !== RobotTeams.player) {
            for (const block of this.blocks) block[resource] = 0
            return
        }
        const current = this.blocks.reduce((sum, block) => sum + block[resource], 0)
        if (total < 0 && current <= 0) this.scene.cancelAction()
        let change = Math.max(0, total) - current
        if (change > 0) {
            for (const block of this.blocks) {
                const free = Math.max(0, block.blockType.storage - block.storedGas - block.storedStone)
                const stored = Math.min(change, free)
                block[resource] += stored
                change -= stored
                if (change <= 0) break
            }
        } else {
            for (let i = this.blocks.length - 1; i >= 0 && change < 0; i--) {
                const block = this.blocks[i]
                const drained = Math.min(-change, block[resource])
                block[resource] -= drained
                change += drained
            }
        }
    }

    private resetAbilities() {
        this.stopDrilling()
        this.parts = []
        this.guns = []
        this.wheels = []
        this.factoryBlocks = []
        this.latestCpuPart = null
        this.latestDrillPart = null
        this.objectCounts = {}
        this.weight = 0
        this.storageSpace = 0
        this.gasCost = 0
        this.stoneCost = 0
        this.wheelCount = 0
        this.maxSpeed = 0
        this.maxCharge = 0
        this.cores = 0
        this.canCreate = false
        this.canSend = false; this.canReceive = false
    }

    canShoot() {
        return this.guns.length > 0 && this.hasCpu() &&
            (this.team !== RobotTeams.player || this.storedGas >= LASER_ENERGY_USE)
    }

    canMove() {
        return (this.wheels.length > 0)
    }

    shootLaser() {
        if (!this.canShoot()) return 0

        this.useEnergy(LASER_ENERGY_USE)
        this.guns.forEach(gun => gun.activate())
        this.guns.forEach(gun => gun.deactivate())
        return LASER_ENERGY_USE
    }

    useEnergy(energyAmount: number) {
        if (this.team !== RobotTeams.player) {
            this.storedGas = 0
            return
        }
        this.storedGas -= energyAmount
        if (this.storedGas < 0) {
            this.storedGas = 0
        }
    }

    getCalculatedEnergyUse(assumeMoving: boolean = false) {
        let energyUsePerMs = this.latestDrillPart?.getEnergyUse() ?? 0
        energyUsePerMs += this.guns[0]?.getEnergyUse() ?? 0 * this.guns.length
        for (const wheel of this.wheels) {
            energyUsePerMs += assumeMoving ? ENERGY_MS_PER_WHEEL : wheel.getEnergyUse()
        }
        return energyUsePerMs
    }

    /** Based on objectCounts, which goes off of object names */
    private evaluateAbilities() {
        this.canCreate = isBaseRobotConfiguration(this.blocks)
        for(const [name, count] of Object.entries(this.objectCounts)) {
            const blockType = BlockDefinition.fromAssetKey(name)
            if(blockType !== BlockDefinition.unknown) {
                this.weight += blockType.weight * count
                this.storageSpace += blockType.storage * count
                this.gasCost += blockType.gasCost * count
                this.stoneCost += blockType.stoneCost * count
            } else { //part
                let partType = PartDefinition.fromAssetKey(name)
                this.weight += partType.weight * count
                this.gasCost += partType.gasCost * count
                this.stoneCost += partType.stoneCost * count
            }
            switch(name) {
                case(FACTORY_BLOCK):
                    this.canCreate = true
                    break
                case(BlockDefinition.tread.assetKey):
                    this.wheelCount = 2 * count
                    break
                case(BLOCK_WHEEL_NAME):
                    this.wheelCount = 1 * count
                    break
                case(PART_BATTERY_NAME):
                    this.maxCharge = BATTERY_SIZE * count
                    break
                case(PART_CPU_NAME):
                    this.cores = count
                    break
                case(PART_DRILL_NAME):
                    break
                case(PART_GUN_NAME):
                    break
                case(PART_TRANSMITTER_NAME):
                    this.canSend = true
                    break
                case(PART_DISH_NAME):
                    this.canReceive = true
                    break
                default:
                    break
            }
        }
        this.calculateSpeed()
        this.propagateResistance()
    }

    private calculateSpeed() {
        this.maxSpeed = Math.max(0, (this.wheelCount * 120)/this.weight)
        if (this.wheelCount < 3) {
            this.maxSpeed = this.maxSpeed / (5-this.wheelCount)
        } else if (this.wheelCount == 3) {
            this.maxSpeed = this.maxSpeed / 2
        }
    }
    private propagateResistance() {
        if (this.wheels.length == 0 && this.blocks.length != 1){
            this.blocks.forEach(block => {
                block.image.setImmovable(true)
            });
        } 
        else {
            let massMult = 10
            const finalMass = Math.max(1, 
                (this.weight - this.maxSpeed))
            if(this.maxSpeed == 0 && this.blocks.length == 1 ) {
                massMult *= 3 
            }
            for(const block of this.blocks) {
                block.image.setImmovable(false)
                block.image.setMass(finalMass * massMult)
                block.image.setFriction(1,0)
            }
        }
    }

    closest(
        source: HPImage,
        targets: ModularBlock[]
    ) {
        let best = null;
        let bestDist = Infinity;

        for (const t of targets) {
            const dx = t.image.x - source.x;
            const dy = t.image.y - source.y;
            const d2 = dx * dx + dy * dy;

            if (d2 < bestDist) {
                bestDist = d2;
                best = t;
            }
        }
        return best;
    }

    public getCpuPart(): CpuPart | null {
        if (this.latestCpuPart == null) {
            for (const part of this.parts) {
                if (part.partType.assetKey == PART_CPU_NAME) {
                    this.latestCpuPart = part as CpuPart
                }
            }
        }
        return this.latestCpuPart
    }

    private addToObjectCounts(name:string){
        if (this.objectCounts[name] === undefined) {
            this.objectCounts[name] = 0
        }
        this.objectCounts[name]+=1
    }

    /** Recurses through blocks, gathering data as we go.
     * Collects all childIds and all blocks for allBlocks and objectCounts*/
    private recordBlockData() {
        for (const block of this.blocks) {
            this.addToObjectCounts(block.assetKey)
            this.registerBlock(block)

            //add to totals
            for (const part of block.modularParts) {
                this.registerPart(part)
                this.addToObjectCounts(part.assetKey)
            }
            
        }
    }

    private updateChassis() {
        for (const tread of this.blocks) {
            if (!(tread instanceof TreadBlock)) continue
            const anchor = tread.weldedToBlock
            const block = anchor
                ? this.blocks.includes(anchor) && areBlocksAdjacent(tread, anchor) ? anchor : null
                : this.blocks.find(other => other !== tread && areBlocksAdjacent(tread, other))
            if (block) tread.alignToBlock(block)
        }

        for (const wheel of this.blocks) {
            if (!(wheel instanceof WheelBlock)) continue
            wheel.resetChassis()
            for (const block of this.blocks) {
                if (block instanceof BaseWheelBlock) continue
                if (areBlocksAdjacent(block, wheel)) {
                    wheel.createChassis(GameGeometry.directionBetween(wheel.localPos, block.localPos))
                }
            }
        }
    }

    registerPart(part: ModularPart) {
        this.parts.push(part)
        switch (part.assetKey) {
            case PART_DRILL_NAME:
                this.latestDrillPart = part
                break
            case PART_CPU_NAME:
                this.latestCpuPart = part as CpuPart
                this.latestCpuPart.sourceRobot = this
                break
            case PART_GUN_NAME:
                this.guns.push(part)
            default:
                break
        }
    }

    registerBlock(block: ModularBlock) {
        if (block instanceof BaseWheelBlock) this.wheels.push(block)
        switch (block.assetKey) {
            case FACTORY_BLOCK:
                this.factoryBlocks.push(block as FactoryBlock)
                break
            default:
                break
        }
    }

    private recycleEnclosedWelders(): boolean {
        let removed = false
        for (const block of this.blocks) {
            const welders = block.modularParts.filter(part => part.assetKey === WELDER_PART)
            if (welders.length === 0 || !DIRECTION_OFFSETS.every(direction =>
                this.blocks.some(neighbor =>
                    neighbor.localPos.equals(block.localPos.add(direction.multiply(BLOCK_RES)))
                )
            )) continue
            for (const welder of welders) {
                if (!block.removePart(welder)) continue
                this.storedGas += welder.partType.gasCost
                this.storedStone += welder.partType.stoneCost
                removed = true
            }
        }
        return removed
    }

    /** Clears out: blocks, objectCounts.
     *  Re-traverses for them and evaluates the robot's abilities */
    public reload(): ModularRobot {
        this.recycleEnclosedWelders()
        this.resetAbilities()
        this.recordBlockData()
        this.updateChassis()
        this.evaluateAbilities()
        return this
    }

    public update(delta: number) {
        if (this.team !== RobotTeams.player) {
            this.storedGas = 0
            this.storedStone = 0
        }
        if (this.recycleEnclosedWelders()) this.reload()
        if(this.proxyGlobalBlock != null) {
            if(this.proxyGlobalBlock.image.body == undefined) {
                this.stopDrilling()
                return // this guy is in fact dead
            }
            if (this.getHP() <= 0) {
                this.stopDrilling()
                return
            }
        }
        this.program?.update(delta)
        if (this.blocks.length === 0) return
        this.syncBlockPositions()
        for (const block of this.blocks) {
            block.update(this.scene.animateScene)
        }
        this.mine(delta)

        this.moveToGoal()

        const energyUsePerMs = this.getCalculatedEnergyUse()
        this.useEnergy((energyUsePerMs * delta) / 1000)
    }

    public syncBlockPositions() {
        const proxy = this.proxyGlobalBlock
        if (!proxy?.image.body) return

        const proxyPosition = { x: proxy.image.x, y: proxy.image.y }
        const position = xy(
            proxyPosition.x - proxy.localPos.x,
            proxyPosition.y - proxy.localPos.y
        )
        if (position.x !== this.position.x || position.y !== this.position.y) {
            this.movingDirectionRadians = Phaser.Math.Angle.Between(this.position.x, this.position.y, position.x, position.y)
            this.hasMoved = true
        }
        this.position = position
        for (const block of this.blocks) {
            const position = proxyRelativePosition(proxyPosition, proxy.localPos, block.localPos)
            if (block === proxy || block.isHeldByPlayer) continue

            block.image.setPosition(position.x, position.y)
            const body = block.image.body
            if (body) {
                body.updateFromGameObject()
                body.velocity.set(proxy.image.body.velocity.x, proxy.image.body.velocity.y)
            }
        }

        for (const block of this.blocks) block.update(false)
    }

    move(x:number, y: number) {
        this.setGoal(xy(
            this.getPosition().x + metersToPixels(x),
            this.getPosition().y + metersToPixels(y)
        ))
    }

    place(xOffset:number, yOffset: number, factoryBlockIndex = 0): boolean {
        if(this.factoryBlocks.length -1 >= factoryBlockIndex) {
            let block = this.factoryBlocks[factoryBlockIndex]
            if (!block.setDirection(xOffset, yOffset)) {
                this.scene.cancelAction()
                return false
            }
            let response = block.print()
            return (response == PrintStrings.success)
        }
        this.scene.cancelAction()
        return false
    }

    selectBlock(blockName: string = "aluminum") {
        if (this.factoryBlocks.length === 0 || BlockDefinition.fromAssetKey(blockName) === BlockDefinition.unknown) {
            this.scene.cancelAction()
            return
        }
        for (const block of this.factoryBlocks) {
            block.selectBlock(blockName)
        }
    }

    wait(seconds: number) {

    }

    get isDriving() {
        return this.goal !== null &&
            (this.team !== RobotTeams.player || this.storedGas > 0) &&
            this.maxSpeed > 0
    }

    moveToGoal() {
        if (this.goal != null) {

            this.stepToPosition(this.goal)
            if (XY.distance(this.goal, this.position) < BLOCK_RES * 2) {
                this.goal = null
                this.timeIdle = 0
                this.wheels.forEach((wheel) => {wheel.deactivate()})
            }
        }
        const driving = this.isDriving
        for (const block of this.blocks) {
            const body = block.image.body
            if (body instanceof Phaser.Physics.Arcade.Body) body.allowDrag = !driving
        }
    }

    public updateMovementIdle(delta: number) {
        if (this.goal === null) {
            this.lastIdlePosition = null
            this.lastIdleBody = null
            this.timeIdle = 0
            this.movementIdleSampleElapsedMs = 0
            return
        }
        const body = this.proxyGlobalBlock?.image.body
        if (!(body instanceof Phaser.Physics.Arcade.Body) || !body.enable) {
            this.lastIdlePosition = null
            this.lastIdleBody = null
            this.timeIdle = 0
            this.movementIdleSampleElapsedMs = 0
            return
        }
        if (this.lastIdleBody !== body || this.lastIdlePosition === null) {
            this.lastIdleBody = body
            this.lastIdlePosition = xy(body.position.x, body.position.y)
            this.timeIdle = 0
            this.movementIdleSampleElapsedMs = 0
            return
        }

        const sampleInterval = GameConstants.game.robotMovementIdleCheckIntervalMs
        const sample = getMovementIdleSample(
            this.movementIdleSampleElapsedMs, delta, sampleInterval
        )
        this.movementIdleSampleElapsedMs = sample.remainderMs
        if (!sample.shouldSample) return
        const position = xy(body.position.x, body.position.y)
        this.timeIdle = accumulateMovementIdleMs(
            this.lastIdlePosition, position, this.timeIdle, sample.elapsedMs
        )
        this.lastIdlePosition = position
        if (this.timeIdle >= GameConstants.game.robotMovementIdleTimeoutMs) {
            this.goal = null
            this.timeIdle = 0
            this.lastIdlePosition = null
            this.lastIdleBody = null
            this.movementIdleSampleElapsedMs = 0
            this.wheels.forEach(wheel => wheel.deactivate())
        }
    }

    hasCpu(): boolean { 
        return (this.cores > 0)
    }

    hasDrill(): boolean {
        return this.latestDrillPart != null
    }

    hasCamera(): boolean {
        return this.parts.some(part => part.assetKey === PART_CAMERA_NAME)
    }

    canScan(): boolean {
        return this.team !== RobotTeams.player ||
            (this.hasCamera() && this.storedGas >= CAMERA_SCAN_ENERGY_USE)
    }

    scan(): ScannedObject[] {
        const camera = this.parts.find(part =>
            part.assetKey === PART_CAMERA_NAME &&
            part.image.active && part.image.visible && part.image.body?.enable
        )
        if ((this.team === RobotTeams.player && !camera) || !this.canScan()) {
            this.scene.cancelAction()
            return []
        }
        if (this.team === RobotTeams.player) this.useEnergy(CAMERA_SCAN_ENERGY_USE)
        const center = camera?.image.getPosition() ?? this.getPosition()
        return this.scene.scanArea(center, this).filter(object =>
            (object.x - center.x) ** 2 + (object.y - center.y) ** 2 <= CAMERA_SCAN_RADIUS ** 2
        )
    }

    moveTo(x: number, y: number) {
        this.setGoal(xy(x, y))
    }

    stop() {
        this.goal = null
        this.wheels.forEach(wheel => wheel.deactivate())
        for (const block of this.blocks) block.image.setVelocity(0, 0)
    }

    isAtWorldEdge() {
        const bounds = this.scene.worldCircle
        if (!bounds) return false
        return Math.hypot(
            this.position.x - bounds.x,
            this.position.y - bounds.y
        ) >= bounds.radius - BLOCK_RES
    }

    getNearestHostile(): ScannedObject | null {
        const position = this.getPosition()
        const inRange = (target: XY) =>
            (target.x - position.x) ** 2 + (target.y - position.y) ** 2 <= CAMERA_SCAN_RADIUS ** 2

        if (this.team === RobotTeams.enemy && areHostileTeams(this.team, RobotTeams.player)) {
            const playerPosition = this.scene.player.getPosition()
            if (inRange(playerPosition)) {
                return new ScannedObject("player", playerPosition.x, playerPosition.y)
            }
        }

        let nearest: ScannedObject | null = null
        let nearestDistance = Infinity
        for (const robot of this.scene.robots.robots) {
            if (robot === this || !areHostileTeams(this.team, robot.team)) continue
            const target = robot.getPosition()
            const distance = (target.x - position.x) ** 2 + (target.y - position.y) ** 2
            if (distance <= CAMERA_SCAN_RADIUS ** 2 && distance < nearestDistance) {
                nearest = new ScannedObject("robot", target.x, target.y)
                nearestDistance = distance
            }
        }
        return nearest
    }

    getUnavailableActions(): string[] {
        const available = {
            print: this.canCreate,
            shoot: this.guns.length > 0,
            weld: this.parts.some(part => part.assetKey === WELDER_PART),
            move: this.canMove(),
            mine: this.hasDrill(),
            scan: this.hasCamera(),
            "run code": this.hasCpu(),
            send: this.canSend,
            receive: this.canReceive,
            chat: this.hasDish()
        }
        return GameConstants.robotCapabilities.filter(action => !available[action])
    }

    hasDish(): boolean {
        return this.parts.some(part => part.assetKey === PART_DISH_NAME)
    }

    public getLastBlock(): ModularBlock | null {
        if (this.blocks.length == 0) return null
        return this.blocks[this.blocks.length-1]
    }

    public addPart(partType: PartDefinition) {
        this.getLastBlock()?.addPart(this.scene, partType, this)
        return this
    }
    public addBlockType(blockType: BlockDefinition, x: number = 0, y: number = 0) {
        const offset = xy(x*BLOCK_RES,y*BLOCK_RES)
        this.addBlock(BlockBuilder.new(this.scene, offset, blockType, this))
        return this
    }

    public canMine(): boolean {
        return this.getTouchingDrill() != null
    }

    private getTouchingDrill(): { drill: ModularPart, site: HPImage } | null {
        for (const drill of this.parts) {
            if (drill.assetKey !== PART_DRILL_NAME || drill.parentBlock.robot !== this ||
                !this.blocks.includes(drill.parentBlock) ||
                !drill.image.active || !drill.image.visible || !drill.image.body?.enable) continue
            const bounds = drill.image.getBounds()
            for (const site of this.scene.mineSites) {
                if (site.active && site.visible && site.body?.enable && !site.isDead() &&
                    Phaser.Geom.Intersects.RectangleToRectangle(bounds, site.getBounds())) {
                    return { drill, site }
                }
            }
        }
        return null
    }

    public mine(delta:number) {
        const contact = this.getTouchingDrill()
        if (contact && (this.team !== RobotTeams.player || canContinueMining(
            this.storedStone + this.storedGas,
            this.storageSpace,
            this.getFreeStorage(),
            this.isDrilling
        ))) {
            const { drill, site } = contact
            const minedAmount = this.team !== RobotTeams.player
                ? (MINING_RATE_MS * delta) / 1000
                : Math.min(
                    (MINING_RATE_MS * delta) / 1000,
                    this.getFreeStorage(),
                    Math.max(0, this.storageSpace - this.storedStone - this.storedGas)
                )
            if (minedAmount > 1e-9) {
                this.miningBlocked = false
                this.latestDrillPart?.deactivate()
                this.latestDrillPart = drill
                drill.activate()
                if (this.team === RobotTeams.player) {
                    this.storedGas += minedAmount * GAS_MINE_RATE
                    this.storedStone += minedAmount * STONE_MINE_RATE
                }
                site.takeDamage(minedAmount)
                this.isDrilling = true
            } else {
                if (!this.miningBlocked) this.scene.cancelAction()
                this.miningBlocked = true
                this.stopDrilling()
            }
        } else {
            this.miningBlocked = false
            this.stopDrilling()
        }
    }

    private stopDrilling() {
        this.isDrilling = false
        this.latestDrillPart?.deactivate()
    }

    /** Deep copy a robot. */
    public deepCopy(newX: number | null = null, newY: number | null = null) {
        const sourcePosition = this.getPosition()

        const newRobot = ModularRobot.create(
            this.scene,
            newX ?? sourcePosition.x,
            newY ?? sourcePosition.y,
            BlockDefinition.sleek,
            undefined,
            this.team
        )

        for (const block of this.blocks) {
            let newBlock = BlockBuilder.new(this.scene, block.localPos, block.blockType, newRobot)
            for (const part of block.modularParts) {
                newBlock.addPart(this.scene, part.partType, newRobot)
            }
            newRobot.addBlock(newBlock)
        }
        return newRobot.reload()
    }

    /** Adds a block using an offset in this robot's local grid. */
    public addBlock(block:ModularBlock) {
        block.robot = this
        if (this.team !== RobotTeams.player) {
            block.storedGas = 0
            block.storedStone = 0
        }
        block.image.setPosition(
            this.position.x + block.localPos.x,
            this.position.y + block.localPos.y
        )
        block.image.body?.updateFromGameObject()
        const velocity = this.proxyGlobalBlock?.image.body?.velocity
        if (velocity) block.image.setVelocity(velocity.x, velocity.y)
        for (const part of block.modularParts) {
            if (part instanceof CpuPart) part.sourceRobot = this
            part.update(false)
        }
        block.updateFreshness()

        if(this.blocks.length == 0) {
            this.proxyGlobalBlock = block
        }
        this.blocks.push(block)
        this.updateChassis()
        this.scene.uiCamera.ignore(block.image)
        this.scene.robots?.registerBlocks(this)
        return this
    }

    public addCollider(scene: MainScene, offender: HPImage | Phaser.Physics.Arcade.Image) {
        scene.physics.add.collider(offender, this.blocks[0].image)
    }

    public addEnemyCollider(offender: HPImage | Phaser.Physics.Arcade.Image) {
        if (this.blocks.length == 0) return this
        for (const block of this.blocks) {
            block.addEnemyCollider(this.scene, offender)
        }
        return this
    }
    
    public weld() {
        if (!this.scene.robots.connectWeldingBlocks(this)) this.scene.cancelAction()
    }

    public setGoal(goalPosition: XY) {
        if (!this.canMove() || (this.team === RobotTeams.player && this.storedGas <= 0)) {
            this.scene.cancelAction()
        }
        this.goal = goalPosition
        this.timeIdle = 0
        const proxy = this.proxyGlobalBlock
        const body = proxy?.image.body
        this.lastIdleBody = body instanceof Phaser.Physics.Arcade.Body ? body : null
        this.lastIdlePosition = this.lastIdleBody
            ? xy(this.lastIdleBody.position.x, this.lastIdleBody.position.y)
            : null
        this.movementIdleSampleElapsedMs = 0
    }
    
    private stepToPosition(targetPosition: XY) {
        if (this.team !== RobotTeams.player || this.storedGas != 0) {

            this.wheels.forEach((wheel) => wheel.activate())

            let angle = Phaser.Math.Angle.Between(
                this.position.x,
                this.position.y,
                targetPosition.x,
                targetPosition.y
            )

            this.blocks.forEach(block => {
                block.image.setVelocity(
                    Math.cos(angle) * this.maxSpeed,
                    Math.sin(angle) * this.maxSpeed)
            })
        } 
    }

    public getMeterRange() {
        if (this.team !== RobotTeams.player) return 0
        if (this.storedGas <= 0 || this.maxSpeed <= 0) return 0
        const drivingEnergyPerSecond = this.getCalculatedEnergyUse(true)
        const speedMetersPerSecond = this.maxSpeed / BLOCK_RES
        return (this.storedGas / drivingEnergyPerSecond) * speedMetersPerSecond
    }

    public aim(target: XY) {
        if (!this.hasCpu()) return
        for (const gun of this.guns) {
            gun.rotate(
                Phaser.Math.Angle.Between(
                    gun.image.x, gun.image.y,
                    target.x, target.y
                ) + (Phaser.Math.PI_OVER_2) // so things are drawn pointing up
            )
        }
    }

}