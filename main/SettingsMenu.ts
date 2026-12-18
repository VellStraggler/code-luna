import * as Phaser from "phaser"
import { WINDOW, WINDOW_HALF } from "./constants"
import MyColors from "./MyColors"
import { addMenuTitle, addMenuButton } from "./MenuUI"
import {
    loadSettings,
    saveSettings,
    type GameSettings
} from "./Settings"

export default class SettingsMenu extends Phaser.Scene {
    constructor() {
        super("SettingsMenu")
    }

    create(data: { returnScene?: string, sandbox?: boolean } = {}) {
        let settings = loadSettings()
        this.add.rectangle(WINDOW_HALF.x, WINDOW_HALF.y, WINDOW.x, WINDOW.y, MyColors.black, 0.8)
            .setInteractive()
        addMenuTitle(this, "Settings")

        const back = () => {
            if (data.returnScene === "PauseMenu") {
                this.scene.start("PauseMenu", { sandbox: data.sandbox })
            } else {
                this.scene.start("MainMenu")
            }
        }

        this.addSettingCheckbox(WINDOW_HALF.y, "Silly audio", settings.sillyAudio, value => {
            settings = { ...settings, sillyAudio: value }
        })
        this.addSettingCheckbox(WINDOW_HALF.y + 52, "Game hints", settings.gameHints, value => {
            settings = { ...settings, gameHints: value }
        })
        this.addVolumeSlider(WINDOW_HALF.y + 108, "Music volume", settings.musicVolume, value => {
            settings = { ...settings, musicVolume: value }
        })
        this.addVolumeSlider(WINDOW_HALF.y + 170, "Gameplay volume", settings.gameplayVolume, value => {
            settings = { ...settings, gameplayVolume: value }
        })
        addMenuButton(this, "Back", WINDOW_HALF.y + 240, back)
        this.events.once("shutdown", () => saveSettings(settings))
    }

    private addSettingCheckbox(y: number, label: string, initial: boolean, onChange: (value: boolean) => void) {
        let checked = initial
        const text = this.add.text(WINDOW_HALF.x - 150, y, "", {
            fontFamily: "monospace",
            fontSize: "18px",
            color: MyColors.toCssHex(MyColors.white)
        }).setOrigin(0, 0.5)
        const render = () => text.setText(`[${checked ? "X" : " "}] ${label}`)
        render()
        text.setInteractive()
        text.on("pointerdown", () => {
            checked = !checked
            render()
            onChange(checked)
        })
    }

    private addVolumeSlider(
        y: number,
        label: string,
        initial: number,
        onChange: (value: number) => void
    ) {
        const text = this.add.text(WINDOW_HALF.x - 150, y - 12, `${label}: ${initial}`, {
            fontFamily: "monospace",
            fontSize: "18px",
            color: MyColors.toCssHex(MyColors.white)
        }).setOrigin(0, 0.5)
        const track = this.add.rectangle(WINDOW_HALF.x, y + 14, 300, 6, MyColors.white)
        track.setInteractive()
        const handle = this.add.circle(
            WINDOW_HALF.x - 150 + 300 * initial / 100,
            y + 14,
            8,
            MyColors.green
        ).setInteractive()
        const update = (pointer: Phaser.Input.Pointer) => {
            const bounds = track.getBounds()
            const volume = Math.max(0, Math.min(100,
                Math.round((pointer.x - bounds.left) / bounds.width * 100)
            ))
            handle.x = bounds.left + bounds.width * volume / 100
            text.setText(`${label}: ${volume}`)
            onChange(volume)
        }
        track.on("pointerdown", update)
        handle.on("pointerdown", update)
    }
}
