import type MainScene from "../CodeLuna"

const CHUNK_TILES = 16

export function randomizeGroundTiles(scene: MainScene, ground: Phaser.GameObjects.TileSprite) {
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
            const texture = scene.textures.createCanvas(key, width, height)
            if (!texture) continue
            textures.push(key)
            const context = texture.getContext()
            context.imageSmoothingEnabled = false
            for (let tileY = 0; tileY < height; tileY += tileHeight) {
                for (let tileX = 0; tileX < width; tileX += tileWidth) {
                    context.save()
                    context.translate(tileX + tileWidth / 2, tileY + tileHeight / 2)
                    context.rotate(Math.floor(Math.random() * 4) * Math.PI / 2)
                    context.drawImage(source, frame.cutX, frame.cutY, tileWidth, tileHeight,
                        -tileWidth / 2, -tileHeight / 2, tileWidth, tileHeight)
                    context.restore()
                }
            }
            texture.refresh()
            const chunk = scene.add.image(x, y, key).setOrigin(0).setDepth(ground.depth)
            scene.addWorldObject(chunk)
        }
    }

    scene.events.once("shutdown", () => {
        for (const key of textures) scene.textures.remove(key)
    })
}
