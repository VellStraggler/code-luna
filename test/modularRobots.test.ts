import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobots from "../bots/ModularRobots"

describe("automatic block welding", () => {
    it("connects an old damaged block to an old intact block", () => {
        const damagedRobot: any = { blocks: [] }
        const intactRobot: any = { blocks: [] }
        const damaged = {
            robot: damagedRobot,
            isFresh: false,
            hp: 1,
            maxHP: 2,
            image: { x: 0, y: 0 },
            canAutoConnectTo: vi.fn(() => true)
        }
        const intact = {
            robot: intactRobot,
            isFresh: false,
            hp: 2,
            maxHP: 2,
            image: { x: 16, y: 0 },
            connectRobotAt: vi.fn(() => true)
        }
        damagedRobot.blocks.push(damaged)
        intactRobot.blocks.push(intact)
        const robots: any = Object.create(ModularRobots.prototype)
        robots.robots = [damagedRobot, intactRobot]

        robots.connectFreshBlocks()

        expect(intact.connectRobotAt).toHaveBeenCalledExactlyOnceWith(damaged)
    })
})
