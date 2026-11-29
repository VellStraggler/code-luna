import * as Phaser from "phaser"
import GameConstants, { WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"
import RobotCache from "./RobotCache"

export default class MainMenu extends Phaser.Scene {
    private starting = false

    constructor() {
        super("MainMenu")
    }

    create() {
        this.starting = false
        this.add.text(WINDOW_HALF.x, WINDOW_HALF.y - 100, "Code Luna", {
            fontFamily: "monospace",
            fontSize: "48px",
            color: MyColors.toCssHex(MyColors.white),
            fontStyle: "bold"
        }).setOrigin(0.5)

        const warning = this.add.text(WINDOW_HALF.x, WINDOW_HALF.y + 130, "", {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.buttonFontSize}px`,
            color: MyColors.toCssHex(MyColors.warning),
            align: "center",
            wordWrap: { width: 360 }
        }).setOrigin(0.5)
        this.button("Start New", WINDOW_HALF.y, () => {
            if (this.starting) return
            try {
                RobotCache.clear()
            } catch {
                warning.setText("Could not clear saved progress. Check browser storage.")
                return
            }
            this.start()
        })

        const summary = RobotCache.summary()
        const gas = summary?.gasToShip ?? 0
        const robots = summary?.robots ?? 0
        const progress = Number(gas.toFixed(GameConstants.toolbar.statPrecision))
        this.button(
            `Continue (${progress}/${GameConstants.game.gasQuota}, ${robots} robots)`,
            WINDOW_HALF.y + 60,
            () => this.start(),
            summary !== null
        )
    }

    private start() {
        if (this.starting) return
        this.starting = true
        this.scene.start("MainScene")
    }

    private button(label: string, y: number, onClick: () => void, enabled = true) {
        const background = this.add.rectangle(WINDOW_HALF.x, y, 360, 44, MyColors.green, 0.6)
            .setStrokeStyle(1, MyColors.white)
        const text = this.add.text(WINDOW_HALF.x, y, label, {
            fontFamily: "monospace",
            fontSize: `${GameConstants.ui.defaultFontSize}px`,
            color: MyColors.toCssHex(MyColors.white),
            fontStyle: "bold"
        }).setOrigin(0.5)
        if (enabled) {
            background.setInteractive({ useHandCursor: true })
                .on("pointerover", () => background.setStrokeStyle(3, MyColors.white))
                .on("pointerout", () => background.setStrokeStyle(1, MyColors.white))
                .on("pointerdown", onClick)
        } else {
            background.setAlpha(0.3)
            text.setAlpha(0.3)
        }
    }
}
