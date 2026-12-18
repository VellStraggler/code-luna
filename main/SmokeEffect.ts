import type MainScene from "../CodeLuna"
import GameConstants from "./constants"
import { ImageAssets } from "./AssetManifest"

export default function createSmokeEffect(scene: MainScene, x: number, y: number) {
    const smoke = scene.add.image(x, y, ImageAssets.effects.smoke.key)
        .setScale(1)
        .setAlpha(1)
        .setDepth(y)
    scene.addWorldObject(smoke)
    scene.tweens.add({
        targets: smoke,
        alpha: 0,
        scaleX: GameConstants.game.smokeEndScale,
        scaleY: GameConstants.game.smokeEndScale,
        duration: GameConstants.game.smokeLifetimeMs,
        ease: "Linear",
        onComplete: () => smoke.destroy()
    })
    return smoke
}

export function createSmokeBurst(scene: MainScene, x: number, y: number) {
    return GameConstants.game.smokeCloudOffsets.map(offset =>
        createSmokeEffect(
            scene,
            x + offset * GameConstants.game.smokeCloudSpacingPixels,
            y
        )
    )
}
