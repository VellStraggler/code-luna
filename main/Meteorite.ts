import * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import GameConstants from "./constants"
import HPImage from "./HPImage"
import { ImageAssets } from "./AssetManifest"
import type { XY } from "./XY"

export default class Meteorite extends HPImage {
    private elapsedMs = 0
    private crashSiteY?: number

    constructor(
        scene: MainScene,
        private readonly start: XY,
        private readonly landing: XY,
        private readonly onImpact: () => void
    ) {
        super(scene, start.x, start.y, ImageAssets.misc.meteorite.key, true, true)
        this.crashSiteY = landing.y
        this.setDepth(Number.MAX_SAFE_INTEGER - 1)
        this.updateShadow()
    }

    override updateShadow() {
        super.updateShadow()
        if (this.crashSiteY !== undefined && this.shadow) {
            this.shadow.setPosition(this.shadow.x, this.crashSiteY)
        }
    }

    public update(delta: number) {
        this.elapsedMs = Math.min(
            GameConstants.game.meteoriteFlightDurationMs,
            this.elapsedMs + delta
        )
        const progress = this.elapsedMs / GameConstants.game.meteoriteFlightDurationMs
        this.setPosition(
            Phaser.Math.Linear(this.start.x, this.landing.x, progress),
            Phaser.Math.Linear(this.start.y, this.landing.y, progress)
        )
        if (progress < 1) return true

        this.onImpact()
        this.destroy()
        return false
    }
}
