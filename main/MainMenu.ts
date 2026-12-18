import * as Phaser from "phaser"
import GameConstants, { WINDOW, WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"
import RobotCache from "./RobotCache"
import { addMenuButton, addMenuTitle } from "./MenuUI"
import { ImageAssets } from "./AssetManifest"
import { loadImageAsset } from "./AssetLoader"

const SUN_RADIUS = 80
const SUN_TRAVEL_MS = 5000
const SUN_HIDDEN_MS = 5000
const MOON_RADIUS = WINDOW_HALF.x
const MOON_Y = WINDOW.y - WINDOW.y * 0.4 + MOON_RADIUS
const MOON_TEXTURE_SIZE = 256
const MOON_TEXTURE_BOUNDS = { left: 32, top: 29, right: 224, bottom: 221 }
const MOON_TEXTURE_VISIBLE_WIDTH = MOON_TEXTURE_BOUNDS.right - MOON_TEXTURE_BOUNDS.left
const MOON_TEXTURE_VISIBLE_HEIGHT = MOON_TEXTURE_BOUNDS.bottom - MOON_TEXTURE_BOUNDS.top
const MOON_TEXTURE_SCALE = 2 * MOON_RADIUS /
    ((MOON_TEXTURE_VISIBLE_WIDTH + MOON_TEXTURE_VISIBLE_HEIGHT) / 2)
const MOON_TEXTURE_EDGE_INSET = 4
const MOON_EDGE_DIAMETER_ADJUSTMENT = 2
const MOON_EDGE_RADIUS = (MOON_TEXTURE_VISIBLE_WIDTH / 2 - MOON_TEXTURE_EDGE_INSET) * MOON_TEXTURE_SCALE +
    MOON_EDGE_DIAMETER_ADJUSTMENT / 2
const MOON_EDGE_STROKE_WIDTH = 11
const MOON_INNER_RADIUS = MOON_EDGE_RADIUS - MOON_EDGE_STROKE_WIDTH / 2
const MOON_TEXTURE_CENTER_X = (MOON_TEXTURE_BOUNDS.left + MOON_TEXTURE_BOUNDS.right) / 2
const MOON_TEXTURE_CENTER_Y = (MOON_TEXTURE_BOUNDS.top + MOON_TEXTURE_BOUNDS.bottom) / 2
const SHADOW_RADIUS = MOON_INNER_RADIUS * 0.9
// Raise the tangency points into the visible part of the moon.
const SHADOW_Y_OFFSET = (MOON_INNER_RADIUS - SHADOW_RADIUS) / 2
const SHADOW_X_OFFSET = Math.sqrt((MOON_INNER_RADIUS - SHADOW_RADIUS) ** 2 - SHADOW_Y_OFFSET ** 2)
const STAR_RADIUS = 1
const STAR_SPEED = 8
const STAR_TRAVEL_DISTANCE = WINDOW.x + 2 * STAR_RADIUS
const STAR_LOOP_DISTANCE = STAR_TRAVEL_DISTANCE + STAR_SPEED * SUN_HIDDEN_MS / 1000
const BUTTON_HEIGHT = 44
const PLANET_RADIUS = 12
const EARTH_EDGE_STROKE_WIDTH = 1

export default class MainMenu extends Phaser.Scene {
    private starting = false
    private sun!: Phaser.GameObjects.Arc
    private earth!: Phaser.GameObjects.Image
    private moonShadow!: Phaser.GameObjects.Arc
    private sunElapsed = 0
    private stars: { circle: Phaser.GameObjects.Arc, offset: number }[] = []
    private starPosition = 0

    constructor() {
        super("MainMenu")
    }

    preload() {
        loadImageAsset(this.load, import.meta.env.BASE_URL, ImageAssets.misc.moon)
        loadImageAsset(this.load, import.meta.env.BASE_URL, ImageAssets.misc.earth)
    }

    create() {
        this.starting = false
        const movementControls = document.getElementById("movement-controls")
        if (movementControls) movementControls.hidden = true
        this.cameras.main.setBackgroundColor(MyColors.black)
        this.starPosition = 0
        this.stars = []
        for (let i = 0; i < 100; i++) {
            const offset = Math.random() * STAR_TRAVEL_DISTANCE
            const circle = this.add.circle(
                WINDOW.x + STAR_RADIUS - offset, Math.random() * WINDOW.y, STAR_RADIUS, MyColors.white
            ).setDepth(-2)
            this.stars.push({ circle, offset })
        }
        const moon = this.add.image(
            WINDOW_HALF.x + (MOON_TEXTURE_SIZE / 2 - MOON_TEXTURE_CENTER_X) * MOON_TEXTURE_SCALE,
            MOON_Y + (MOON_TEXTURE_SIZE / 2 - MOON_TEXTURE_CENTER_Y) * MOON_TEXTURE_SCALE,
            ImageAssets.misc.moon.key
        ).setScale(MOON_TEXTURE_SCALE)
        this.add.circle(WINDOW_HALF.x, MOON_Y, MOON_EDGE_RADIUS, MyColors.black, 0)
            .setStrokeStyle(MOON_EDGE_STROKE_WIDTH, MyColors.black)
        this.moonShadow = this.add.circle(
            WINDOW_HALF.x + SHADOW_X_OFFSET, MOON_Y - SHADOW_Y_OFFSET, SHADOW_RADIUS, MyColors.black, 0.8
        )
        const planetX = WINDOW.x * 0.8
        const planetY = WINDOW_HALF.y + BUTTON_HEIGHT
        this.earth = this.add.image(planetX, planetY, ImageAssets.misc.earth.key)
            .setDisplaySize(PLANET_RADIUS * 2, PLANET_RADIUS * 2)
        this.add.circle(planetX, planetY, PLANET_RADIUS, MyColors.black, 0)
            .setStrokeStyle(EARTH_EDGE_STROKE_WIDTH, MyColors.black)
        this.sunElapsed = 0
        this.sun = this.add.circle(-SUN_RADIUS, WINDOW_HALF.y, SUN_RADIUS, MyColors.white).setDepth(-1)
        addMenuTitle(this, "Code Luna")
        this.add.text(WINDOW.x - 10, WINDOW.y - 10, "made by Soulwell Studios © 2026", {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.buttonFontSize}px`,
            color: MyColors.toCssHex(MyColors.white)
        }).setOrigin(1, 1)

        const warning = this.add.text(WINDOW_HALF.x, WINDOW_HALF.y + 160, "", {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.buttonFontSize}px`,
            color: MyColors.toCssHex(MyColors.warning),
            align: "center",
            wordWrap: { width: 360 }
        }).setOrigin(0.5)
        const summary = RobotCache.summary()
        if (summary) {
            const progress = Number(summary.gasToShip.toFixed(GameConstants.toolbar.statPrecision))
            addMenuButton(this,
                `Continue (${progress}/${GameConstants.game.gasQuota}, ${summary.robots} robots)`,
                WINDOW_HALF.y,
                () => this.start("MainScene", { sandbox: false })
            )
        }

        addMenuButton(this, "Start New", WINDOW_HALF.y + (summary ? 60 : 0), () => {
            if (this.starting) return
            try {
                RobotCache.clear()
            } catch {
                warning.setText("Could not clear saved progress. Check browser storage.")
                return
            }
            this.start("MainScene", { sandbox: false })
        })

        addMenuButton(this, "Sandbox mode", WINDOW_HALF.y + (summary ? 120 : 60), () => {
            if (this.starting) return
            this.start("MainScene", { sandbox: true })
        })
        addMenuButton(this, "Settings", WINDOW_HALF.y + (summary ? 180 : 120), () => {
            if (this.starting) return
            this.scene.start("SettingsMenu", { returnScene: "MainMenu" })
        })

    }

    update(_time: number, delta: number) {
        this.starPosition = (this.starPosition + STAR_SPEED * delta / 1000) % STAR_LOOP_DISTANCE
        for (const { circle, offset } of this.stars) {
            const position = (this.starPosition + offset) % STAR_LOOP_DISTANCE
            circle.x = WINDOW.x + STAR_RADIUS - position
            circle.setVisible(position < STAR_TRAVEL_DISTANCE)
        }
        this.sunElapsed = (this.sunElapsed + delta) % (SUN_TRAVEL_MS + SUN_HIDDEN_MS)
        const visible = this.sunElapsed < SUN_TRAVEL_MS
        this.sun.setVisible(visible)
        this.sun.x = visible
            ? -SUN_RADIUS + (WINDOW.x + 2 * SUN_RADIUS) * this.sunElapsed / SUN_TRAVEL_MS
            : WINDOW.x + SUN_RADIUS
        const distance = Math.hypot(this.sun.x - this.earth.x, this.sun.y - this.earth.y)
        const darkness = visible ? Math.max(0, Math.min(1, (SUN_RADIUS + PLANET_RADIUS - distance) / (2 * PLANET_RADIUS))) : 0
        const brightness = 1 - darkness
        const earthBrightness = Math.round(255 * brightness)
        this.earth.setTint((earthBrightness << 16) | (earthBrightness << 8) | earthBrightness)
        if (visible) {
            this.moonShadow.x = WINDOW_HALF.x +
                SHADOW_X_OFFSET * (1 - 2 * this.sunElapsed / SUN_TRAVEL_MS)
            this.moonShadow.y = MOON_Y - SHADOW_Y_OFFSET
            if (this.moonShadow.radius !== SHADOW_RADIUS) this.moonShadow.setRadius(SHADOW_RADIUS)
        } else {
            const progress = (this.sunElapsed - SUN_TRAVEL_MS) / SUN_HIDDEN_MS
            const halfProgress = (progress % 0.5) * 2
            const eased = halfProgress * halfProgress * (3 - 2 * halfProgress)
            const offset = progress < 0.5 ? eased - 1 : eased
            const remaining = Math.abs(offset)
            this.moonShadow.x = WINDOW_HALF.x + SHADOW_X_OFFSET * offset
            this.moonShadow.y = MOON_Y - SHADOW_Y_OFFSET * remaining
            this.moonShadow.setRadius(MOON_INNER_RADIUS - (MOON_INNER_RADIUS - SHADOW_RADIUS) * remaining)
        }
    }

    private start(scene = "MainScene", data?: object) {
        if (this.starting) return
        this.starting = true
        if (data === undefined) this.scene.start(scene)
        else this.scene.start(scene, data)
    }

}
