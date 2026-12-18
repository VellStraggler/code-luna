import * as Phaser from "phaser"
import type MainScene from "../CodeLuna"
import GameConstants, { GUI_DEPTH, SANDBOX_GAME_SPEEDS, WINDOW } from "./constants"
import MyColors from "./MyColors"

const PANEL_WIDTH = 244
const PANEL_HEIGHT = 68
const PANEL_MARGIN = 10
const PANEL_HORIZONTAL_PADDING = 16
const PANEL_VERTICAL_PADDING = 6
const TRACK_OFFSET_Y = 34
const LABEL_OFFSET_Y = 48

export default class GameSpeedSlider {
    private readonly options = [...SANDBOX_GAME_SPEEDS]
    private readonly trackLeft: number
    private readonly trackWidth: number
    private readonly handle: Phaser.GameObjects.Arc
    private readonly labels: Phaser.GameObjects.Text[]
    private selectedIndex = SANDBOX_GAME_SPEEDS.indexOf(1)
    private dragging = false

    constructor(private readonly scene: MainScene, onChange: (speed: typeof SANDBOX_GAME_SPEEDS[number]) => void) {
        const x = WINDOW.x - PANEL_WIDTH - PANEL_MARGIN
        const y = WINDOW.y - PANEL_HEIGHT - PANEL_MARGIN
        const centerX = x + PANEL_WIDTH / 2
        const trackY = y + TRACK_OFFSET_Y
        this.trackLeft = x + PANEL_HORIZONTAL_PADDING
        this.trackWidth = PANEL_WIDTH - PANEL_HORIZONTAL_PADDING * 2

        const panel = scene.add.rectangle(centerX, y + PANEL_HEIGHT / 2, PANEL_WIDTH, PANEL_HEIGHT, MyColors.green, 0.7)
            .setStrokeStyle(1, MyColors.white)
            .setScrollFactor(0)
            .setDepth(GUI_DEPTH)
        const title = scene.add.text(
            x + PANEL_HORIZONTAL_PADDING,
            y + PANEL_VERTICAL_PADDING,
            "Game speed",
            {
                fontFamily: "monospace",
                fontSize: `${GameConstants.ui.compactFontSize}px`,
                color: MyColors.toCssHex(MyColors.white)
            }
        ).setScrollFactor(0).setDepth(GUI_DEPTH)
        const value = scene.add.text(
            x + PANEL_WIDTH - PANEL_HORIZONTAL_PADDING,
            y + PANEL_VERTICAL_PADDING,
            "",
            {
                fontFamily: "monospace",
                fontSize: `${GameConstants.ui.compactFontSize}px`,
                color: MyColors.toCssHex(MyColors.white)
            }
        ).setOrigin(1, 0).setScrollFactor(0).setDepth(GUI_DEPTH)

        const rail = scene.add.rectangle(centerX, trackY, this.trackWidth - 8, 2, MyColors.white)
            .setScrollFactor(0)
            .setDepth(GUI_DEPTH + 1)
        const hitArea = scene.add.rectangle(centerX, trackY, this.trackWidth, 20, MyColors.white, 0)
            .setScrollFactor(0)
            .setDepth(GUI_DEPTH + 2)
            .setInteractive({ useHandCursor: true })
        const markers = this.options.map((_speed, index) =>
            scene.add.circle(this.getOptionX(index), trackY, 3, MyColors.white)
                .setScrollFactor(0)
                .setDepth(GUI_DEPTH + 2)
        )
        this.handle = scene.add.circle(this.getOptionX(this.selectedIndex), trackY, 6, MyColors.darkGreen)
            .setStrokeStyle(2, MyColors.white)
            .setScrollFactor(0)
            .setDepth(GUI_DEPTH + 3)

        this.labels = this.options.map((speed, index) =>
            scene.add.text(this.getOptionX(index), y + LABEL_OFFSET_Y, String(speed), {
                fontFamily: "monospace",
                fontSize: "10px",
                color: MyColors.toCssHex(MyColors.white),
                align: "center"
            }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(GUI_DEPTH + 2)
        )

        const selectAt = (pointer: Phaser.Input.Pointer) => {
            const index = this.nearestIndex(pointer.x)
            this.selectedIndex = index
            this.handle.setPosition(this.getOptionX(index), trackY)
            value.setText(`${this.options[index]}x`)
            onChange(this.options[index])
        }
        hitArea.on("pointerdown", (
            pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData
        ) => {
            event.stopPropagation()
            this.dragging = true
            selectAt(pointer)
        })
        const onPointerMove = (pointer: Phaser.Input.Pointer) => {
            if (this.dragging) selectAt(pointer)
        }
        const stopDragging = () => { this.dragging = false }
        scene.input.on("pointermove", onPointerMove)
        scene.input.on("pointerup", stopDragging)
        scene.input.on("pointerupoutside", stopDragging)
        scene.input.on("pointercancel", stopDragging)
        scene.events.once("shutdown", () => {
            scene.input.off("pointermove", onPointerMove)
            scene.input.off("pointerup", stopDragging)
            scene.input.off("pointerupoutside", stopDragging)
            scene.input.off("pointercancel", stopDragging)
        })

        value.setText(`${this.options[this.selectedIndex]}x`)
        this.gameObjects = [panel, rail, title, value, hitArea, ...markers, this.handle, ...this.labels]
    }

    private readonly gameObjects: Phaser.GameObjects.GameObject[]

    getGameObjects() {
        return this.gameObjects
    }

    private getOptionX(index: number) {
        return this.trackLeft + this.trackWidth * index / (this.options.length - 1)
    }

    private nearestIndex(x: number) {
        return Math.max(0, Math.min(this.options.length - 1,
            Math.round((x - this.trackLeft) / this.trackWidth * (this.options.length - 1))))
    }
}
