import * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import GameConstants from "./constants"
import { isRectangleInsideCircle, type CircularWorldBounds } from "./WorldBoundary"
import { ImageAssets } from "./AssetManifest"
import { triggerHint } from "./Hints"

const ROCK_HINT_KEY = "sharp-rocks"
const ROCK_HINT = "[hint] You've been cut by sharp rocks. Use a robot to push you across rocky terrain instead."

export function triggerRockHint(scene: MainScene) {
    triggerHint(scene.chat, ROCK_HINT_KEY, ROCK_HINT)
}

export function createGroundRocks(
    scene: MainScene,
    ground: Phaser.GameObjects.TileSprite,
    clearAreas: { x: number, y: number }[],
    circle?: CircularWorldBounds
) {
    const bounds = ground.getBounds()
    const tileWidth = ground.frame.width
    const tileHeight = ground.frame.height
    const random = new Phaser.Math.RandomDataGenerator([String(GameConstants.ground.rockSeed)])
    const rocks = scene.physics.add.staticGroup()
    const clearance = GameConstants.ground.rockSpawnClearance

    for (let y = bounds.top; y + tileHeight <= bounds.bottom; y += tileHeight) {
        for (let x = bounds.left; x + tileWidth <= bounds.right; x += tileWidth) {
            const selected = random.frac() < GameConstants.ground.rockTileChance
            const nearSpawn = clearAreas.some(point => {
                const dx = Math.max(x - point.x, 0, point.x - (x + tileWidth))
                const dy = Math.max(y - point.y, 0, point.y - (y + tileHeight))
                return dx * dx + dy * dy < clearance * clearance
            })
            if (!selected || nearSpawn || (circle && !isRectangleInsideCircle(x, y, tileWidth, tileHeight, circle))) continue

            const rock = rocks.create(
                x + tileWidth / 2, y + tileHeight / 2, ImageAssets.misc.rocksTileOverlay.key
            )
                .setDepth(ground.depth + 1)
            scene.addWorldObject(rock)
        }
    }
    return rocks
}

export function damagePlayerOnGroundRocks(
    scene: MainScene, rocks: Phaser.Physics.Arcade.StaticGroup, walking: boolean, delta: number
) {
    const chance = GameConstants.ground.rockDamageChance
    if (!walking || delta <= 0 || chance <= 0 || !scene.physics.overlap(scene.player, rocks)) return
    if (Math.random() < chance) {
        scene.player.takeDamage(GameConstants.ground.rockDamagePerSecond *
            Math.max(delta, 100) / 1000)
        triggerRockHint(scene)
        scene.cancelPlayerMovement()
    }
}
