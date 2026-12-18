import { describe, expect, it, vi } from "vitest"
import GameConstants, { BLOCK_RES, Dirs, PART_NULL_NAME, PART_QR_NAME } from "../main/constants"
import { xy } from "../main/XY"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))
vi.mock("../bots/parts-and-blocks/ModularBlock", () => ({ default: class {} }))
vi.mock("../bots/parts-and-blocks/CpuPart", () => ({ GuiState: { closed: 0 } }))
vi.mock("../bots/ModularRobot", () => ({ default: { create: vi.fn() } }))

import ModularRobot from "../bots/ModularRobot"
import ModularRobots from "../bots/ModularRobots"
import FactoryBlock, { PrintStrings } from "../bots/parts-and-blocks/FactoryBlock"
import { ModularPart } from "../bots/parts-and-blocks/ModularPart"
import { PartDefinition } from "../bots/parts-and-blocks/PartDefinition"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { RobotTeams } from "../main/RobotTeam"

function printParts(parts: PartDefinition[], partLimit = 4, selectedBlock: any = { partLimit, gasCost: 0, stoneCost: 0 }) {
    const block: any = {
        modularParts: [],
        addPart(_scene: unknown, type: PartDefinition) {
            const part = Object.create(ModularPart.prototype)
            part.assetKey = type.assetKey
            part.partType = type
            part.localPos = xy()
            part.parentBlock = this
            this.modularParts.push(part)
        },
        update: vi.fn()
    }
    vi.mocked(ModularRobot.create).mockReturnValue({ blocks: [block], reload: vi.fn() } as any)
    const factory: any = Object.create(FactoryBlock.prototype)
    factory.image = { active: true, getPosition: () => xy(10, 20) }
    factory.robot = { blocks: [factory] }
    factory.localPos = xy()
    factory.selectedBlock = selectedBlock
    factory.selectedParts = new Set(parts)
    factory.outputDirection = Dirs.down
    factory.fromUser = true
    factory.getPrintPlacement = () => ({ position: xy(), retreat: null })
    factory.scene = {
        cancelAction: vi.fn(),
        mainStats: { getGas: () => 100, getStone: () => 100, incGas: vi.fn(), incStone: vi.fn() },
        robots: { push: vi.fn(), connectFreshBlocks: vi.fn() },
        sound: { play: vi.fn() },
        playSpatialSound: vi.fn()
    }
    return { result: factory.print(), block, sound: factory.scene.sound, playSpatialSound: factory.scene.playSpatialSound }
}

describe("factory part layout", () => {
    it("centers the tutorial CPU and places the drill above its block", () => {
        const block: any = { modularParts: [], update: vi.fn() }
        const robot: any = {
            blocks: [block],
            addPart(partType: PartDefinition) {
                const part = Object.create(ModularPart.prototype)
                part.partType = partType
                part.assetKey = partType.assetKey
                part.localPos = xy()
                part.parentBlock = block
                block.modularParts.push(part)
                return this
            },
            addBlockType: vi.fn(function (this: any) { return this }),
            reload: vi.fn(function (this: any) { return this })
        }
        const scene = {}
        vi.mocked(ModularRobot.create).mockReturnValue(robot)
        const robots: any = Object.create(ModularRobots.prototype)
        robots.scene = scene
        robots.push = vi.fn()

        robots.createTutorialRobot(100, 200)

        const [cpu, drill] = block.modularParts
        expect(cpu.localPos).toEqual(xy())
        expect(drill.localPos).toEqual(xy())
        expect(drill.partType.offset).toEqual(xy(0, -BLOCK_RES))
        expect(robot.addBlockType).toHaveBeenCalledWith(BlockDefinition.wheel, 0, -1)
        expect(robot.functions).toEqual([
            { name: "goRight", body: "move(6, 0)", expanded: true },
            { name: "goLeft", body: "move(-6, 0)", expanded: true }
        ])
        expect(ModularRobot.create).toHaveBeenCalledWith(
            scene, 100, 200, BlockDefinition.aluminum, undefined, RobotTeams.player
        )
    })

    it("keeps the QR part's saved identity separate from its placeholder texture", () => {
        expect(PartDefinition.partQR.assetKey).toBe(PART_QR_NAME)
        expect(PartDefinition.partQR.textureKey).toBe(PART_NULL_NAME)
        expect(PartDefinition.fromAssetKey(PART_QR_NAME)).toBe(PartDefinition.partQR)
        expect(PartDefinition.fromAssetKey("part-qr")).toBe(PartDefinition.partQR)
        expect(PartDefinition.fromAssetKey(PART_NULL_NAME)).toBe(PartDefinition.unknown)
    })

    it("plays the print sound after printing", () => {
        const { result, playSpatialSound } = printParts([])
        expect(result).toBe(PrintStrings.success)
        expect(playSpatialSound).toHaveBeenCalledWith("print", xy(10, 20))
    })

    it.each([
        [PartDefinition.partDrill, PartDefinition.partCpu],
        [PartDefinition.partCpu, PartDefinition.partDrill]
    ])("centers the CPU alongside the drill regardless of selection order", (...parts) => {
        const { result, block } = printParts(parts)
        expect(result).toBe(PrintStrings.success)
        const drill = block.modularParts.find((part: ModularPart) => part.partType === PartDefinition.partDrill)
        const cpu = block.modularParts.find((part: ModularPart) => part.partType === PartDefinition.partCpu)
        expect(cpu.localPos).toEqual(xy())
        expect(drill.localPos).toEqual(xy())
        drill.parentBlock = { image: { x: 0, y: 0 } }
        expect(drill.getPositionAtRotation(0)).toEqual(xy(0, -BLOCK_RES))
    })

    it("centers the CPU and keeps other parts off-center when a drill is present", () => {
        const { block } = printParts([PartDefinition.partDrill, PartDefinition.partCpu, PartDefinition.partBattery])
        const drill = block.modularParts.find((part: ModularPart) => part.partType === PartDefinition.partDrill)
        const cpu = block.modularParts.find((part: ModularPart) => part.partType === PartDefinition.partCpu)
        const battery = block.modularParts.find((part: ModularPart) => part.partType === PartDefinition.partBattery)
        expect(drill.localPos).toEqual(xy())
        expect(cpu.localPos).toEqual(xy())
        expect(battery.localPos).not.toEqual(xy())

        expect(block.modularParts.map((part: ModularPart) => part.localPos)).toEqual([
            xy(), xy(), xy(BLOCK_RES / 4, 0)
        ])
        const withoutDrill = printParts([PartDefinition.partCpu, PartDefinition.partBattery])
        expect(withoutDrill.block.modularParts.map((part: ModularPart) => part.localPos)).toEqual([
            xy(), xy(BLOCK_RES / 4, 0)
        ])
    })

    it("keeps the CPU centered when robot builders assign side slots", () => {
        const block: any = { modularParts: [] }
        const cpu = Object.create(ModularPart.prototype)
        cpu.assetKey = PartDefinition.partCpu.assetKey
        cpu.parentBlock = block
        const gun = Object.create(ModularPart.prototype)
        gun.assetKey = PartDefinition.partGun.assetKey
        gun.parentBlock = block
        block.modularParts.push(cpu, gun)

        cpu.assignPosition(2, 0)
        gun.assignPosition(2, 1)

        expect(cpu.localPos).toEqual(xy())
        expect(gun.localPos).toEqual(xy(0.25, 0))
    })

    it("leaves the center slot for the CPU when a builder assigns three slots", () => {
        const block: any = { modularParts: [] }
        const battery = Object.create(ModularPart.prototype)
        battery.assetKey = PartDefinition.partBattery.assetKey
        battery.parentBlock = block
        const cpu = Object.create(ModularPart.prototype)
        cpu.assetKey = PartDefinition.partCpu.assetKey
        cpu.parentBlock = block
        const gun = Object.create(ModularPart.prototype)
        gun.assetKey = PartDefinition.partGun.assetKey
        gun.parentBlock = block
        block.modularParts.push(battery, cpu, gun)

        battery.assignPosition(3, 0)
        cpu.assignPosition(3, 1)
        gun.assignPosition(3, 2)

        expect(cpu.localPos).toEqual(xy())
        expect(battery.localPos).not.toEqual(xy())
        expect(gun.localPos).not.toEqual(xy())
    })

    it("handles a drill alone without changing the factory part limit", () => {
        expect(printParts([PartDefinition.partDrill]).block.modularParts[0].localPos).toEqual(xy())
        expect(printParts([PartDefinition.partDrill, PartDefinition.partCpu], 1).result)
            .toBe(PrintStrings.tooManyParts(1))
    })

    it("does not print when no block is selected", () => {
        vi.mocked(ModularRobot.create).mockClear()
        const { result, sound } = printParts([], 0, null)
        expect(result).toBe(GameConstants.text.factoryNoBlockSelected)
        expect(ModularRobot.create).not.toHaveBeenCalled()
        expect(sound.play).not.toHaveBeenCalled()
    })
})
