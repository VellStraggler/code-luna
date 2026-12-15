import type * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import ModularRobot from "../bots/ModularRobot"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import type ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import { BLOCK_RES, PIXELS_PER_METER, PLAYER_GRAB_RANGE_METERS } from "./constants"
import GameGeometry from "./GameGeometry"
import type HPImage from "./HPImage"
import { xy } from "./XY"
import { SoundAssets } from "./AssetManifest"
import { RobotTeams } from "./RobotTeam"

export function weldAtPointer(scene: MainScene, source: HPImage, pointer: Phaser.Input.Pointer) {
    console.log(source.getPosition() + " as player, clicked at: " + pointer.worldX + ", " + pointer.worldY)
    if (GameGeometry.distanceFromPointer(source, pointer) > BLOCK_RES * 6) {
        scene.cancelAction()
        return
    }

    const nearestBlocks: ModularBlock[] = []
    for (const robot of scene.robots) {
        let nearestBlock: ModularBlock | null = null
        let nearestDistance = BLOCK_RES * 2
        for (const block of robot.blocks) {
            const distanceToClick = GameGeometry.distanceBetween(
                block.image.getPosition(), xy(pointer.worldX, pointer.worldY)
            )
            if (distanceToClick < nearestDistance) {
                nearestBlock = block
                nearestDistance = distanceToClick
            }
        }
        if (nearestBlock) nearestBlocks.push(nearestBlock)
    }

    const clickPosition = xy(pointer.worldX, pointer.worldY)
    nearestBlocks.sort((a, b) =>
        GameGeometry.distanceBetween(a.image.getPosition(), clickPosition)
            - GameGeometry.distanceBetween(b.image.getPosition(), clickPosition))

    if (nearestBlocks.length >= 2) {
        if (!nearestBlocks[0].connectRobotAt(nearestBlocks[1])) scene.cancelAction()
    } else if (nearestBlocks.length === 1) {
        const block = nearestBlocks[0]
        if (block.hp < block.maxHP && block.image.getBounds().contains(clickPosition.x, clickPosition.y)) {
            block.resetHP()
            scene.playSpatialSound(SoundAssets.weld, block.image.getPosition())
        } else scene.cancelAction()
    } else scene.cancelAction()
}

export function summonFactoryBlock(scene: MainScene, source: HPImage, pointer: Phaser.Input.Pointer) {
    if (GameGeometry.distanceFromPointer(source, pointer) > BLOCK_RES * 6) {
        scene.cancelAction()
        return
    }
    if (scene.mainStats.getStone() >= 1) {
        scene.mainStats.incStone(-1)
        const x = Math.round(pointer.worldX / BLOCK_RES) * BLOCK_RES
        const y = Math.round(pointer.worldY / BLOCK_RES) * BLOCK_RES
        scene.robots.push(ModularRobot.create(scene, x, y, BlockDefinition.factory, undefined, RobotTeams.player)
            .addEnemyCollider(scene.player))
        scene.playSpatialSound(SoundAssets.place, xy(x, y))
    } else scene.cancelAction()
}

export function grabFreeBlockAtPointer(
    scene: MainScene,
    source: HPImage,
    pointer: Phaser.Input.Pointer
): ModularBlock | null {
    const sourcePosition = source.getPosition()
    const clickPosition = xy(pointer.worldX, pointer.worldY)
    const maxDistance = PLAYER_GRAB_RANGE_METERS * PIXELS_PER_METER
    let nearest: ModularBlock | null = null
    let nearestDistance = Infinity

    for (const robot of scene.robots) {
        if (robot.blocks.length !== 1) continue
        const block = robot.blocks[0]
        if (!block.image.active || !block.image.getBounds().contains(clickPosition.x, clickPosition.y)) continue
        const distance = GameGeometry.distanceBetween(sourcePosition, block.image.getPosition())
        if (distance <= maxDistance && distance < nearestDistance) {
            nearest = block
            nearestDistance = distance
        }
    }

    return nearest
}

export function weldDroppedBlock(scene: MainScene, block: ModularBlock) {
    const candidates: ModularBlock[] = []
    for (const robot of scene.robots) {
        if (robot === block.robot) continue
        for (const other of robot.blocks) {
            const dx = Math.abs(block.image.x - other.image.x)
            const dy = Math.abs(block.image.y - other.image.y)
            const adjacent = (Math.abs(dx - BLOCK_RES) <= 2 && dy < BLOCK_RES / 2) ||
                (Math.abs(dy - BLOCK_RES) <= 2 && dx < BLOCK_RES / 2)
            if (adjacent) candidates.push(other)
        }
    }

    candidates.sort((a, b) =>
        GameGeometry.distanceBetween(a.image.getPosition(), block.image.getPosition()) -
        GameGeometry.distanceBetween(b.image.getPosition(), block.image.getPosition()))
    return candidates.some(other => other.connectRobotAt(block))
}
