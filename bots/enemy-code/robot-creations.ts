import type MainScene from "../../CodeLuna"
import ModularRobot from "../ModularRobot"
import { BlockDefinition } from "../parts-and-blocks/BlockDefinition"
import { PartDefinition } from "../parts-and-blocks/PartDefinition"
import PythonFunctions, { type RobotFunction } from "../../main/PythonFunctions"
import { BLOCK_RES, PART_GUN_NAME, PART_CPU_NAME, PART_DRILL_NAME } from "../../main/constants"
import { RobotTeams } from "../../main/RobotTeam"
import easyStationaryData from "./easy-stationary.json?raw"
import easyWandererData from "./easy-wanderer.json?raw"
import easyFighterData from "./easy-fighter.json?raw"
import mediumFighterData from "./medium-fighter.json?raw"

type EnemyProgramData = { entry: string, functions: RobotFunction[] }
export type EnemyRobotKind = "easy-stationary" | "easy-wanderer" | "easy-fighter" | "medium-fighter"

const programs: Record<EnemyRobotKind, string> = {
    "easy-stationary": easyStationaryData,
    "easy-wanderer": easyWandererData,
    "easy-fighter": easyFighterData,
    "medium-fighter": mediumFighterData
}

function installTwoParts(
    robot: ModularRobot,
    firstAsset: string,
    secondAsset: string
) {
    const block = robot.blocks[0]
    block.addPart(robot.scene, PartDefinition.fromAssetKey(firstAsset), robot)
    block.addPart(robot.scene, PartDefinition.fromAssetKey(secondAsset), robot)
    for (const [index, part] of block.modularParts.entries()) {
        part.assignPosition(2, index)
        part.localPos = part.localPos.multiply(BLOCK_RES)
        part.update(false)
    }
}

export function createEnemyRobot(
    scene: MainScene,
    kind: EnemyRobotKind,
    x: number,
    y: number
) {
    const robot = ModularRobot.create(
        scene, x, y, BlockDefinition.aluminum, undefined, RobotTeams.enemy
    )
    installTwoParts(
        robot,
        PART_CPU_NAME,
        kind === "easy-wanderer" ? PART_DRILL_NAME : PART_GUN_NAME
    )
    if (kind !== "easy-stationary") {
        robot.addBlockType(BlockDefinition.tread, -1, 0)
        robot.addBlockType(BlockDefinition.tread, 1, 0)
    }
    robot.reload()
    for (const block of robot.blocks) block.update(false)

    const definition = JSON.parse(programs[kind]) as EnemyProgramData
    robot.functions = definition.functions.map(fn => ({ ...fn, expanded: true }))
    robot.program = new PythonFunctions(scene, robot)
    robot.program.run(robot.functions, definition.entry, message => {
        console.error(`Enemy robot ${kind} stopped: ${message}`)
    })
    scene.robots.push(robot)
    return robot
}
