import type * as Phaser from "phaser"
import GameConstants, { WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"

export function addMenuTitle(scene: Phaser.Scene, title: string, fontSize = 48) {
    return scene.add.text(WINDOW_HALF.x, WINDOW_HALF.y - 100, title, {
        fontFamily: "monospace",
        fontSize: `${fontSize}px`,
        color: MyColors.toCssHex(MyColors.white),
        fontStyle: "bold"
    }).setOrigin(0.5)
}

export function addMenuButton(scene: Phaser.Scene, label: string, y: number, onClick: () => void) {
    const background = scene.add.rectangle(WINDOW_HALF.x, y, 360, 44, MyColors.green, 0.6)
        .setStrokeStyle(1, MyColors.white)
    scene.add.text(WINDOW_HALF.x, y, label, {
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
