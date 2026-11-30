import * as Phaser from "phaser"
import GameConstants, { WINDOW, WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"
import RobotCache from "./RobotCache"

const SUN_RADIUS = 80
const SUN_TRAVEL_MS = 5000
const SUN_HIDDEN_MS = 5000
const MOON_RADIUS = WINDOW_HALF.x
const MOON_Y = WINDOW.y - WINDOW.y * 0.4 + MOON_RADIUS
const SHADOW_RADIUS = MOON_RADIUS * 0.9
// Raise the tangency points into the visible part of the moon.
const SHADOW_Y_OFFSET = (MOON_RADIUS - SHADOW_RADIUS) / 2
const SHADOW_X_OFFSET = Math.sqrt((MOON_RADIUS - SHADOW_RADIUS) ** 2 - SHADOW_Y_OFFSET ** 2)
const STAR_RADIUS = 1
const STAR_SPEED = 8
const STAR_TRAVEL_DISTANCE = WINDOW.x + 2 * STAR_RADIUS
const STAR_LOOP_DISTANCE = STAR_TRAVEL_DISTANCE + STAR_SPEED * SUN_HIDDEN_MS / 1000
const BUTTON_HEIGHT = 44
const PLANET_RADIUS = 12

export default class MainMenu extends Phaser.Scene {
    private starting = false
    private sun!: Phaser.GameObjects.Arc
    private planet!: Phaser.GameObjects.Arc
    private moonShadow!: Phaser.GameObjects.Arc
    private sunElapsed = 0
    private stars: { circle: Phaser.GameObjects.Arc, offset: number }[] = []
    private starPosition = 0

    constructor() {
        super("MainMenu")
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
        this.add.circle(WINDOW_HALF.x, MOON_Y, MOON_RADIUS, 0x888888)
        this.moonShadow = this.add.circle(
            WINDOW_HALF.x + SHADOW_X_OFFSET, MOON_Y - SHADOW_Y_OFFSET, SHADOW_RADIUS, 0x222222
        )
        this.planet = this.add.circle(WINDOW.x * 0.8, WINDOW_HALF.y + BUTTON_HEIGHT, PLANET_RADIUS, MyColors.blue)
        this.sunElapsed = 0
        this.sun = this.add.circle(-SUN_RADIUS, WINDOW_HALF.y, SUN_RADIUS, MyColors.white).setDepth(-1)
        this.add.text(WINDOW_HALF.x, WINDOW_HALF.y - 100, "Code Luna", {
            fontFamily: "monospace",
            fontSize: "48px",
            color: MyColors.toCssHex(MyColors.white),
            fontStyle: "bold"
        }).setOrigin(0.5)
        this.add.text(WINDOW.x - 10, WINDOW.y - 10, "made by Soulwell Studios © 2026", {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.buttonFontSize}px`,
            color: MyColors.toCssHex(MyColors.white)
        }).setOrigin(1, 1)

        const warning = this.add.text(WINDOW_HALF.x, WINDOW_HALF.y + 130, "", {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.buttonFontSize}px`,
            color: MyColors.toCssHex(MyColors.warning),
            align: "center",
            wordWrap: { width: 360 }
        }).setOrigin(0.5)
        const summary = RobotCache.summary()
        if (summary) {
            const progress = Number(summary.gasToShip.toFixed(GameConstants.toolbar.statPrecision))
            this.button(
                `Continue (${progress}/${GameConstants.game.gasQuota}, ${summary.robots} robots)`,
                WINDOW_HALF.y,
                () => this.start()
            )
        }

        this.button("Start New", WINDOW_HALF.y + (summary ? 60 : 0), () => {
            if (this.starting) return
            try {
                RobotCache.clear()
            } catch {
                warning.setText("Could not clear saved progress. Check browser storage.")
                return
            }
            this.start()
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
        const distance = Math.hypot(this.sun.x - this.planet.x, this.sun.y - this.planet.y)
        const darkness = visible ? Math.max(0, Math.min(1, (SUN_RADIUS + PLANET_RADIUS - distance) / (2 * PLANET_RADIUS))) : 0
        const brightness = 1 - darkness
        const color = (Math.round(((MyColors.blue >> 16) & 0xff) * brightness) << 16) |
            (Math.round(((MyColors.blue >> 8) & 0xff) * brightness) << 8) |
            Math.round((MyColors.blue & 0xff) * brightness)
        this.planet.setFillStyle(color)
        if (visible) {
            this.moonShadow.x = WINDOW_HALF.x + SHADOW_X_OFFSET * (1 - 2 * this.sunElapsed / SUN_TRAVEL_MS)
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
            this.moonShadow.setRadius(MOON_RADIUS - (MOON_RADIUS - SHADOW_RADIUS) * remaining)
        }
    }

    private start() {
        if (this.starting) return
        this.starting = true
        this.scene.start("MainScene")
    }

    private button(label: string, y: number, onClick: () => void) {
        const background = this.add.rectangle(WINDOW_HALF.x, y, 360, BUTTON_HEIGHT, MyColors.green, 0.6)
            .setStrokeStyle(1, MyColors.white)
        this.add.text(WINDOW_HALF.x, y, label, {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.defaultFontSize}px`,
            color: MyColors.toCssHex(MyColors.white),
            fontStyle: "bold"
        }).setOrigin(0.5)
        background.setInteractive({ useHandCursor: true })
            .on("pointerover", () => background.setStrokeStyle(3, MyColors.white))
            .on("pointerout", () => background.setStrokeStyle(1, MyColors.white))
            .on("pointerdown", onClick)
    }
}
