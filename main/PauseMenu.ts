import * as Phaser from "phaser"
import { WINDOW, WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"
import { addMenuButton, addMenuTitle } from "./MenuUI"

export default class PauseMenu extends Phaser.Scene {
    constructor() {
        super("PauseMenu")
    }

    create(data: { sandbox?: boolean } = {}) {
        this.add.rectangle(WINDOW_HALF.x, WINDOW_HALF.y, WINDOW.x, WINDOW.y, MyColors.black, 0.8)
            .setInteractive()
        addMenuTitle(this, "Paused")
        if (data.sandbox) {
            addMenuButton(this, "Reset", WINDOW_HALF.y - 60, () => {
                this.scene.stop("MainScene")
                this.scene.start("MainScene", { sandbox: true })
            })
        }
        addMenuButton(this, "Main Menu", WINDOW_HALF.y, () => {
            this.scene.stop("MainScene")
            this.scene.start("MainMenu")
        })
        addMenuButton(this, "Return to game", WINDOW_HALF.y + 60, () => this.returnToGame())
        addMenuButton(this, "Settings", WINDOW_HALF.y + 120, () => {
            this.scene.start("SettingsMenu", {
                returnScene: "PauseMenu",
                sandbox: data.sandbox
            })
        })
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

}
