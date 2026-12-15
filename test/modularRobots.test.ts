import { describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobots from "../bots/ModularRobots"

describe("automatic block welding", () => {
    it("connects a fresh intact block to an old intact block", () => {
        const freshRobot: any = { blocks: [] }
        const oldRobot: any = { blocks: [] }
        const fresh = {
            robot: freshRobot,
            isFresh: true,
            hp: 2,
            maxHP: 2,
            image: { x: 0, y: 0 },
            canAutoConnectTo: vi.fn(() => true)
        }
        const old = {
            robot: oldRobot,
            hp: 2,
            maxHP: 2,
            image: { x: 16, y: 0 },
            connectRobotAt: vi.fn(() => true)
        }
        freshRobot.blocks.push(fresh)
        oldRobot.blocks.push(old)
        const robots: any = Object.create(ModularRobots.prototype)
        robots.robots = [freshRobot, oldRobot]

        robots.connectFreshBlocks()

        expect(old.connectRobotAt).toHaveBeenCalledExactlyOnceWith(fresh)
    })

    it("does not connect a damaged block to an old intact block", () => {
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

        expect(intact.connectRobotAt).not.toHaveBeenCalled()
    })

    it("does not connect a fresh intact block to a damaged block", () => {
        const freshRobot: any = { blocks: [] }
        const damagedRobot: any = { blocks: [] }
        const fresh = {
            robot: freshRobot,
            isFresh: true,
            hp: 2,
            maxHP: 2,
            image: { x: 0, y: 0 },
            canAutoConnectTo: vi.fn(() => true)
        }
        const damaged = {
            robot: damagedRobot,
            hp: 1,
            maxHP: 2,
            image: { x: 16, y: 0 },
            connectRobotAt: vi.fn(() => true)
        }
        freshRobot.blocks.push(fresh)
        damagedRobot.blocks.push(damaged)
        const robots: any = Object.create(ModularRobots.prototype)
        robots.robots = [freshRobot, damagedRobot]

        robots.connectFreshBlocks()

        expect(damaged.connectRobotAt).not.toHaveBeenCalled()
    })
})
