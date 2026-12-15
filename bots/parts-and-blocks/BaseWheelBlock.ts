// Created by David Wells on 12/15/2026
import { Dirs, ENERGY_MS_PER_WHEEL } from "../../main/constants"
import ModularBlock from "./ModularBlock"

const QUARTER_TURNS_FROM_DOWN: Record<Dirs, number> = {
    [Dirs.down]: 0,
    [Dirs.left]: 1,
    [Dirs.up]: 2,
    [Dirs.right]: 3
}

export default abstract class BaseWheelBlock extends ModularBlock {
    override getEnergyUse() {
        return this.isActive ? ENERGY_MS_PER_WHEEL : 0
    }

    protected rotationForDirection(direction: Dirs, baseDirection = Dirs.down) {
        const quarterTurns = (
            QUARTER_TURNS_FROM_DOWN[direction] - QUARTER_TURNS_FROM_DOWN[baseDirection] + 4
        ) % 4
        return quarterTurns * Math.PI / 2
    }
}
