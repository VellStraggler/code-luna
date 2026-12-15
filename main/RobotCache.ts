import type MainScene from "../CodeLuna"
import ModularRobot from "../bots/ModularRobot"
import ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import FactoryBlock from "../bots/parts-and-blocks/FactoryBlock"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { PartDefinition } from "../bots/parts-and-blocks/PartDefinition"
import GameConstants, { BLOCK_RES, Dirs } from "./constants"
import { isRectangleInsideCircle } from "./WorldBoundary"
import { xy } from "./XY"
import PythonFunctions, { isProgramSnapshot, type ProgramSnapshot } from "./PythonFunctions"
import { RobotTeams, type RobotTeam } from "./RobotTeam"

type Point = { x: number, y: number }
// Keep these saved field names so existing local saves remain readable.
type SavedMainStats = { lunestone: number, cosmoriteGas: number, gasToShip: number }
type BlockReference = { robot: number, block: number }
type SavedPart = { type: string, position: Point, rotation: number }
type SavedFactory = { block: string | null, parts: string[], direction: Dirs, fromUser: boolean }
type SavedBlock = {
    // Resource field names are part of the existing local-save format.
    type: string, position: Point, hp: number, cosmorite: number, lunestone: number,
    age: number, printedBy: BlockReference | null, parts: SavedPart[], factory: SavedFactory | null
}
type SavedRobot = {
    id?: number
    team?: RobotTeam
    position: Point, direction: number, hasMoved: boolean, proxy: number,
    blocks: SavedBlock[],
    functions: {
        name: string, body: string, expanded: boolean, parameters?: string[]
    }[] | null
    goal?: Point | null
    program?: ProgramSnapshot | null
}
type Save = {
    version: typeof GameConstants.persistence.version
    robots: SavedRobot[]
    mineralSites?: Point[]
    player?: { position: Point }
    mainStats?: SavedMainStats
}

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)
const point = (value: any): value is Point => value != null && finite(value.x) && finite(value.y)
const blockType = (name: unknown) => typeof name === "string" &&
    (name === BlockDefinition.unknown.assetKey || BlockDefinition.fromAssetKey(name) !== BlockDefinition.unknown)
const partType = (name: unknown) => typeof name === "string" &&
    (name === PartDefinition.unknown.assetKey || PartDefinition.fromAssetKey(name) !== PartDefinition.unknown)

function validSave(value: any): value is Save {
    if (!value || value.version !== GameConstants.persistence.version || !Array.isArray(value.robots)) return false
    const ids = value.robots.flatMap((robot: any) => robot?.id === undefined ? [] : [robot.id])
    if (ids.some((id: number) =>
        !Number.isSafeInteger(id) || id < 0 || id === Number.MAX_SAFE_INTEGER) ||
        new Set(ids).size !== ids.length) return false
    if (value.mineralSites !== undefined &&
        (!Array.isArray(value.mineralSites) || !value.mineralSites.every(point))) return false
    const hasPlayer = Object.hasOwn(value, "player")
    const hasStats = Object.hasOwn(value, "mainStats")
    if (hasPlayer !== hasStats) return false
    if (hasPlayer && (!point(value.player?.position) ||
        !value.mainStats || !finite(value.mainStats.lunestone) || value.mainStats.lunestone < 0 ||
        !finite(value.mainStats.cosmoriteGas) || value.mainStats.cosmoriteGas < 0 ||
        !finite(value.mainStats.gasToShip) || value.mainStats.gasToShip < 0)) return false
    return value.robots.every((robot: any) =>
        robot && point(robot.position) && finite(robot.direction) && typeof robot.hasMoved === "boolean" &&
        (robot.team === undefined || Object.values(RobotTeams).includes(robot.team)) &&
        Array.isArray(robot.blocks) && robot.blocks.length > 0 &&
        Number.isInteger(robot.proxy) && robot.proxy >= 0 && robot.proxy < robot.blocks.length &&
        (robot.goal === undefined || robot.goal === null || point(robot.goal)) &&
        (robot.program === undefined || robot.program === null || isProgramSnapshot(robot.program)) &&
        (robot.functions === null || (Array.isArray(robot.functions) && robot.functions.every((fn: any) =>
            fn && typeof fn.name === "string" && typeof fn.body === "string" &&
            typeof fn.expanded === "boolean" &&
            (fn.parameters === undefined ||
                (Array.isArray(fn.parameters) && fn.parameters.every((parameter: unknown) =>
                    typeof parameter === "string" && /^[A-Za-z_]\w*$/.test(parameter))))))) &&
        robot.blocks.every((block: any) =>
            block && blockType(block.type) && point(block.position) &&
            finite(block.hp) && block.hp > 0 && finite(block.cosmorite) && block.cosmorite >= 0 &&
            finite(block.lunestone) && block.lunestone >= 0 && finite(block.age) && block.age >= 0 &&
            (block.printedBy === null || (block.printedBy &&
                Number.isInteger(block.printedBy.robot) && Number.isInteger(block.printedBy.block) &&
                block.printedBy.robot >= 0 && block.printedBy.block >= 0 &&
                block.printedBy.robot < value.robots.length &&
                block.printedBy.block < value.robots[block.printedBy.robot]?.blocks?.length)) &&
            Array.isArray(block.parts) &&
            block.parts.length <= GameConstants.persistence.maxPartsPerBlock &&
            block.parts.every((part: any) =>
                part && partType(part.type) && point(part.position) && finite(part.rotation)) &&
            (block.factory === null || (block.type === BlockDefinition.factory.assetKey &&
                block.factory && (block.factory.block === null || blockType(block.factory.block)) &&
                Array.isArray(block.factory.parts) &&
                block.factory.parts.every(partType) && Object.values(Dirs).includes(block.factory.direction) &&
                typeof block.factory.fromUser === "boolean"))
        )
    )
}

export default class RobotCache {
    private enabled = true

    constructor(
        private scene: MainScene,
        private warn: () => void,
        private storageKey = GameConstants.persistence.storageKey
    ) {}

    static summary(): { gasToShip: number, robots: number } | null {
        try {
            const raw = localStorage.getItem(GameConstants.persistence.storageKey)
            if (raw === null) return null
            const save: unknown = JSON.parse(raw)
            if (!validSave(save)) return null
            const stats = save.mainStats
            if (stats && stats.lunestone === GameConstants.game.initialResourceAmount &&
                stats.cosmoriteGas === GameConstants.game.initialResourceAmount && stats.gasToShip === 0) return null
            return { gasToShip: save.mainStats?.gasToShip ?? 0, robots: save.robots.length }
        } catch {
            return null
        }
    }

    static clear() {
        localStorage.removeItem(GameConstants.persistence.storageKey)
    }

    load(): boolean {
        let save: Save
        try {
            const raw = localStorage.getItem(this.storageKey)
            if (raw === null) return false
            const data: unknown = JSON.parse(raw)
            if (!validSave(data)) throw new Error(GameConstants.errors.invalidRobotSave)
            save = data
        } catch (error) {
            this.disable(error)
            return false
        }

        const restored: ModularRobot[] = []
        try {
            for (const saved of save.robots) {
                const first = saved.blocks[0]
                const robot = ModularRobot.create(
                    this.scene, saved.position.x, saved.position.y, BlockDefinition.fromAssetKey(first.type),
                    saved.id, saved.team ?? RobotTeams.player
                )
                restored.push(robot)
                robot.movingDirectionRadians = saved.direction
                robot.hasMoved = saved.hasMoved
                robot.functions = saved.functions?.map(fn => ({ ...fn })) ?? null
                for (const [index, data] of saved.blocks.entries()) {
                    if (index > 0) robot.addBlockType(BlockDefinition.fromAssetKey(data.type), data.position.x / BLOCK_RES, data.position.y / BLOCK_RES)
                    const block = robot.blocks[index]
                    block.localPos = xy(data.position.x, data.position.y)
                    block.image.setPosition(
                        robot.position.x + block.localPos.x,
                        robot.position.y + block.localPos.y
                    )
                    block.image.body?.updateFromGameObject()
                    for (const part of data.parts) {
                        block.addPart(this.scene, PartDefinition.fromAssetKey(part.type), robot)
                        const added = block.modularParts[block.modularParts.length - 1]
                        added.localPos = xy(part.position.x, part.position.y)
                        added.image.setRotation(part.rotation)
                    }
                    block.storedGas = robot.team === RobotTeams.player ? data.cosmorite : 0
                    block.storedStone = robot.team === RobotTeams.player ? data.lunestone : 0
                    block.hp = data.hp
                    block.createdAt = this.scene.time.now - data.age
                    if (block instanceof FactoryBlock && data.factory) {
                        block.selectedBlock = data.factory.block
                            ? BlockDefinition.fromAssetKey(data.factory.block)
                            : null
                        block.selectedParts = new Set(data.factory.parts.map(name => PartDefinition.fromAssetKey(name)))
                        block.outputDirection = data.factory.direction
                        block.fromUser = data.factory.fromUser
                    }
                    block.updateDamageTint()
                    block.updateFreshness()
                }
                robot.proxyGlobalBlock = robot.blocks[saved.proxy]
                robot.reload()
                robot.goal = saved.goal ? xy(saved.goal.x, saved.goal.y) : null
                for (const block of robot.blocks) block.update(false)
                robot.addEnemyCollider(this.scene.player)
                this.scene.robots.push(robot)
            }
            for (const [robotIndex, saved] of save.robots.entries()) {
                for (const [blockIndex, data] of saved.blocks.entries()) {
                    if (data.printedBy) {
                        restored[robotIndex].blocks[blockIndex].printedBy =
                            restored[data.printedBy.robot].blocks[data.printedBy.block]
                    }
                }
                if (saved.program) {
                    const robot = restored[robotIndex]
                    const entry = saved.program.entry
                    robot.program = new PythonFunctions(this.scene, robot)
                    robot.program.restore(saved.program, message => {
                        this.scene.cancelAction()
                        const definition = robot.functions?.find(fn => fn.name === entry)
                        if (definition && robot.functions) {
                            definition.error = message
                            robot.functions = [...robot.functions]
                        }
                    })
                }
            }
            if (save.player && save.mainStats) {
                const { x, y } = save.player.position
                this.scene.player.setPosition(x, y)
                this.scene.player.body?.reset(x, y)
                this.scene.mainStats.restore({
                    stone: save.mainStats.lunestone,
                    gas: save.mainStats.cosmoriteGas,
                    gasToShip: save.mainStats.gasToShip
                })
            }
            for (const [index, position] of (save.mineralSites ?? []).entries()) {
                const site = this.scene.mineSites[index]
                if (!site) continue
                const circle = this.scene.worldCircle
                let restoredPosition = position
                if (circle && !isRectangleInsideCircle(
                    position.x - site.displayWidth / 2,
                    position.y - site.displayHeight / 2,
                    site.displayWidth,
                    site.displayHeight,
                    circle
                )) {
                    site.randomTeleport()
                    restoredPosition = { x: site.x, y: site.y }
                } else {
                    site.setPosition(position.x, position.y)
                }
                site.body?.reset(restoredPosition.x, restoredPosition.y)
            }
            return true
        } catch (error) {
            for (const robot of restored) robot.destroy(false)
            this.disable(error)
            return false
        }
    }

    save() {
        if (!this.enabled) return
        try {
            const robots = this.scene.robots.robots
            const stats = this.scene.mainStats.snapshot()
            const references = new Map<ModularBlock, BlockReference>()
            robots.forEach((robot, robotIndex) => robot.blocks.forEach((block, blockIndex) =>
                references.set(block, { robot: robotIndex, block: blockIndex })))
            const save: Save = {
                version: GameConstants.persistence.version,
                player: { position: { x: this.scene.player.x, y: this.scene.player.y } },
                mainStats: {
                    lunestone: stats.stone,
                    cosmoriteGas: stats.gas,
                    gasToShip: this.scene.mainStats.gasToShip
                },
                mineralSites: this.scene.mineSites.map(site => ({ x: site.x, y: site.y })),
                robots: robots.map(robot => ({
                    id: robot.id,
                    team: robot.team,
                    position: { x: robot.position.x, y: robot.position.y },
                    direction: robot.movingDirectionRadians,
                    hasMoved: robot.hasMoved,
                    proxy: Math.max(0, robot.blocks.indexOf(robot.proxyGlobalBlock!)),
                    goal: robot.goal ? { x: robot.goal.x, y: robot.goal.y } : null,
                    program: robot.program?.snapshot() ?? null,
                    functions: robot.functions?.map(({ name, body, expanded, parameters }) => ({
                        name, body, expanded, ...(parameters ? { parameters: [...parameters] } : {})
                    })) ?? null,
                    blocks: robot.blocks.map(block => ({
                        type: block.blockType.assetKey,
                        position: { x: block.localPos.x, y: block.localPos.y },
                        hp: block.hp,
                        cosmorite: robot.team === RobotTeams.player ? block.storedGas : 0,
                        lunestone: robot.team === RobotTeams.player ? block.storedStone : 0,
                        age: Math.max(0, this.scene.time.now - block.createdAt),
                        printedBy: block.printedBy ? references.get(block.printedBy) ?? null : null,
                        parts: block.modularParts.map(part => ({
                            type: part.partType.assetKey,
                            position: { x: part.localPos.x, y: part.localPos.y },
                            rotation: part.image.rotation
                        })),
                        factory: block instanceof FactoryBlock ? {
                            block: block.selectedBlock?.assetKey ?? null,
                            parts: [...block.selectedParts].map(part => part.assetKey),
                            direction: block.outputDirection,
                            fromUser: block.fromUser
                        } : null
                    }))
                }))
            }
            if (!validSave(save)) throw new Error(GameConstants.errors.robotSaveInvalid)
            localStorage.setItem(this.storageKey, JSON.stringify(save))
        } catch (error) {
            this.disable(error)
        }
    }

    private disable(error: unknown) {
        this.enabled = false
        console.warn(GameConstants.errors.robotCacheUnavailable, error)
        this.warn()
    }
}
