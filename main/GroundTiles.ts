import type MainScene from "../CodeLuna"
import type { CircularWorldBounds } from "./WorldBoundary"

const CHUNK_TILES = 16
const CHUNK_PADDING = 2

export function randomizeGroundTiles(
    scene: MainScene,
    ground: Phaser.GameObjects.TileSprite,
    circle?: CircularWorldBounds
) {
    const bounds = ground.getBounds()
    const frame = ground.frame
    const tileWidth = frame.width
    const tileHeight = frame.height
    const source = frame.source.image as CanvasImageSource
    const chunkWidth = tileWidth * CHUNK_TILES
    const chunkHeight = tileHeight * CHUNK_TILES
    const textures: string[] = []

    for (let y = bounds.top; y < bounds.bottom; y += chunkHeight) {
        for (let x = bounds.left; x < bounds.right; x += chunkWidth) {
            const width = Math.min(chunkWidth, bounds.right - x)
            const height = Math.min(chunkHeight, bounds.bottom - y)
            const key = `ground-tiles-${textures.length}`
            const texture = scene.textures.createCanvas(
                key, width + CHUNK_PADDING * 2, height + CHUNK_PADDING * 2
            )
            if (!texture) continue
            textures.push(key)
            const context = texture.getContext()
            context.imageSmoothingEnabled = false
            if (circle) {
                context.save()
                context.beginPath()
                context.arc(
                    circle.x - x + CHUNK_PADDING,
                    circle.y - y + CHUNK_PADDING,
                    circle.radius,
                    0,
                    Math.PI * 2
                )
                context.clip()
            }
            for (let tileY = -CHUNK_PADDING; tileY < height + CHUNK_PADDING; tileY += tileHeight) {
                for (let tileX = -CHUNK_PADDING; tileX < width + CHUNK_PADDING; tileX += tileWidth) {
                    context.save()
                    context.translate(
                        tileX + tileWidth / 2 + CHUNK_PADDING,
                        tileY + tileHeight / 2 + CHUNK_PADDING
                    )
                    context.rotate(Math.floor(Math.random() * 4) * Math.PI / 2)
                    context.drawImage(source, frame.cutX, frame.cutY, tileWidth, tileHeight,
                        -tileWidth / 2, -tileHeight / 2, tileWidth, tileHeight)
                    context.restore()
                }
            }
            if (circle) context.restore()
            texture.refresh()
            const chunk = scene.add.image(
                x - CHUNK_PADDING, y - CHUNK_PADDING, key
            ).setOrigin(0).setDepth(ground.depth)
            scene.addWorldObject(chunk)
        }
    }

    scene.events.once("shutdown", () => {
        for (const key of textures) scene.textures.remove(key)
    })
}
