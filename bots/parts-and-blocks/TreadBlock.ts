// Created by David Wells on 12/15/2026
import MainScene from "../../CodeLuna"
import GameGeometry from "../../main/GameGeometry"
import { Dirs } from "../../main/constants"
import { XY } from "../../main/XY"
import ModularRobot from "../ModularRobot"
import { BlockDefinition } from "./BlockDefinition"
import BaseWheelBlock from "./BaseWheelBlock"
import ModularBlock from "./ModularBlock"

export default class TreadBlock extends BaseWheelBlock {
    private weldedTo: ModularBlock | null = null

    constructor(scene: MainScene, position: XY, robot: ModularRobot) {
        super(scene, position, BlockDefinition.tread, robot)
    }

    get weldedToBlock() {
        return this.weldedTo
    }

    override canWeldTo(other: ModularBlock) {
        return this.weldedTo === null || this.weldedTo === other
    }

    override registerWeld(other: ModularBlock) {
        this.weldedTo ??= other
    }

    alignToBlock(block: ModularBlock) {
        if (!this.canWeldTo(block)) return false
        this.registerWeld(block)
        const direction = GameGeometry.directionBetween(this.localPos, block.localPos)
        this.image.setRotation(this.rotationForDirection(direction, Dirs.right))
        this.updateFreshness()
        return true
    }
}
