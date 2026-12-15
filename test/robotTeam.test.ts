import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import { RobotTeams } from "../main/RobotTeam"
import { xy } from "../main/XY"

describe("robot teams", () => {
    it("prefers the player over closer hostile robots", () => {
        const closerRobot = { team: RobotTeams.player, getPosition: () => xy(20, 0) }
        const robot = {
            team: RobotTeams.enemy,
            position: xy(),
            getPosition: () => xy(),
            scene: {
                player: { getPosition: () => xy(100, 0) },
                robots: { robots: [closerRobot] }
            }
        }

        expect(ModularRobot.prototype.getNearestHostile.call(robot as never)).toEqual({
            name: "player",
            x: 100,
            y: 0
        })
    })

    it("keeps non-player robots at zero storage and lets them operate without stored energy", () => {
        const block = { storedGas: 5, storedStone: 3, blockType: { storage: 10 } }
        const robot = Object.assign(Object.create(ModularRobot.prototype), {
            team: RobotTeams.enemy,
            blocks: [block],
            guns: [{}],
            hasCpu: () => true
        }) as ModularRobot

        robot.storedGas = 20
        robot.storedStone = 20

        expect(robot.storedGas).toBe(0)
        expect(robot.storedStone).toBe(0)
        expect(robot.getFreeStorage()).toBe(0)
        expect(robot.canShoot()).toBe(true)
        expect(block.storedGas).toBe(0)
        expect(block.storedStone).toBe(0)
    })
})
