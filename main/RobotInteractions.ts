import type * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import ModularRobot from "../bots/ModularRobot"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import type ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import { BLOCK_RES } from "./constants"
import GameGeometry from "./GameGeometry"
import type HPImage from "./HPImage"
import { xy } from "./XY"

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
            scene.sound.play("weld")
        } else scene.cancelAction()
    } else scene.cancelAction()
}

export function summonFactoryBlock(scene: MainScene, source: HPImage, pointer: Phaser.Input.Pointer) {
    if (GameGeometry.distanceFromPointer(source, pointer) > BLOCK_RES * 6) {
        scene.cancelAction()
        return
    }
    if (scene.mainStats.getLunestone() >= 1) {
        scene.mainStats.incLunestone(-1)
        const x = Math.round(pointer.worldX / BLOCK_RES) * BLOCK_RES
        const y = Math.round(pointer.worldY / BLOCK_RES) * BLOCK_RES
        scene.robots.push(ModularRobot.create(scene, x, y, BlockDefinition.factory)
            .addEnemyCollider(scene.player))
        scene.sound.play("place")
    } else scene.cancelAction()
}
