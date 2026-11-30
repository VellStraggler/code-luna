import * as Phaser from "phaser"
import { WINDOW, WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"
import { addMenuButton, addMenuTitle } from "./MenuUI"

export default class QuotaMenu extends Phaser.Scene {
    constructor() {
        super("QuotaMenu")
    }

    create() {
        this.add.rectangle(WINDOW_HALF.x, WINDOW_HALF.y, WINDOW.x, WINDOW.y, MyColors.black, 0.8)
            .setInteractive()
        addMenuTitle(this, "You have fulfilled your purpose.", 32)
        addMenuButton(this, "Continue", WINDOW_HALF.y, () => {
            this.scene.resume("MainScene")
            this.scene.stop()
        })
        addMenuButton(this, "End Game", WINDOW_HALF.y + 60, () => {
            this.scene.stop("MainScene")
            this.scene.start("MainMenu")
        })
    }
}
