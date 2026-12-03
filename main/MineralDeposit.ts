import type MainScene from "../CodeLuna"
import { GAS_ORE } from "./constants"
import HPImage from "./HPImage"
import type { XY } from "./XY"

export default class MineralDeposit extends HPImage {
    constructor(scene: MainScene, x: number, y: number, private readonly nextPosition: () => XY) {
        super(scene, x, y, GAS_ORE, false)
    }

    override randomTeleport() {
        const position = this.nextPosition()
        this.setPosition(position.x, position.y)
    }
}
