import * as Phaser from "phaser"
import GameConstants, { WINDOW, WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"

export default class PauseMenu extends Phaser.Scene {
    constructor() {
        super("PauseMenu")
    }

    create() {
        this.add.rectangle(WINDOW_HALF.x, WINDOW_HALF.y, WINDOW.x, WINDOW.y, MyColors.black, 0.8)
            .setInteractive()
        this.add.text(WINDOW_HALF.x, WINDOW_HALF.y - 100, "Paused", {
            fontFamily: "monospace",
            fontSize: "48px",
            color: MyColors.toCssHex(MyColors.white),
            fontStyle: "bold"
        }).setOrigin(0.5)
        this.button("Main Menu", WINDOW_HALF.y, () => {
            this.scene.stop("MainScene")
            this.scene.start("MainMenu")
        })
        this.button("Return to game", WINDOW_HALF.y + 60, () => this.returnToGame())
        const onEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || event.repeat || event.isComposing) return
            event.preventDefault()
            event.stopImmediatePropagation()
            this.returnToGame()
        }
        window.addEventListener("keydown", onEscape, true)
        this.events.once("shutdown", () => window.removeEventListener("keydown", onEscape, true))
    }

    private returnToGame() {
        this.scene.resume("MainScene")
        this.scene.stop()
    }

    private button(label: string, y: number, onClick: () => void) {
        const background = this.add.rectangle(WINDOW_HALF.x, y, 360, 44, MyColors.green, 0.6)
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
