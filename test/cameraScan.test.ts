import { describe, expect, it, vi } from "vitest"
vi.mock("phaser", () => ({}))
vi.mock("../main/HPImage", () => ({ default: class {} }))

import ModularRobot from "../bots/ModularRobot"
import { CAMERA_SCAN_ENERGY_USE, CAMERA_SCAN_RADIUS } from "../main/constants"
import ScannedObject, { objectsWithinRadius } from "../main/ScannedObject"
import { RobotTeams } from "../main/RobotTeam"
import { xy } from "../main/XY"

describe("camera scan results", () => {
    it("includes objects on the scan boundary and excludes objects beyond it", () => {
        const center = xy(100, 100)
        const boundary = { name: "crystal", x: 100 + CAMERA_SCAN_RADIUS, y: 100 }
        const outside = { name: "base", x: 101 + CAMERA_SCAN_RADIUS, y: 100 }

        expect(objectsWithinRadius(center, CAMERA_SCAN_RADIUS, [boundary, outside])).toEqual([
            new ScannedObject(boundary.name, boundary.x, boundary.y)
        ])
    })

    it("charges half a laser shot and scans from the camera's position", () => {
        const found = [new ScannedObject("base", 10, 20)]
        const camera = {
            assetKey: "part/camera",
            image: { active: true, visible: true, body: { enable: true }, x: 0, y: 0,
                getPosition: () => xy(0, 0) }
        }
        const robot = {
            team: RobotTeams.player,
            parts: [camera],
            canScan: () => true,
            useEnergy: vi.fn(),
            scene: { scanArea: vi.fn(() => found), cancelAction: vi.fn() }
        }

        const result = ModularRobot.prototype.scan.call(robot as never)

        expect(robot.useEnergy).toHaveBeenCalledExactlyOnceWith(CAMERA_SCAN_ENERGY_USE)
        expect(robot.scene.scanArea).toHaveBeenCalledExactlyOnceWith(xy(0, 0), robot)
        expect(result).toEqual(found)
    })

    it("cancels a scan attempt when no camera is installed", () => {
        const robot = {
            team: RobotTeams.player,
            parts: [],
            canScan: () => false,
            scene: { cancelAction: vi.fn() }
        }

        expect(ModularRobot.prototype.scan.call(robot as never)).toEqual([])
        expect(robot.scene.cancelAction).toHaveBeenCalledOnce()
    })

    it("reports unavailable actions from installed robot parts", () => {
        const robot = {
            canCreate: false,
            guns: [],
            parts: [],
            canMove: () => false,
            hasDrill: () => false,
            hasCamera: () => false,
            hasCpu: () => false,
            canSend: false,
            canReceive: false,
            hasDish: () => false
        }

        expect(ModularRobot.prototype.getUnavailableActions.call(robot as never)).toEqual([
            "print", "shoot", "weld", "move", "mine", "scan", "run code", "chat"
        ])

        const equippedRobot = {
            canCreate: true,
            guns: [{}],
            parts: [{ assetKey: "part/welder" }],
            canMove: () => true,
            hasDrill: () => true,
            hasCamera: () => true,
            hasCpu: () => true,
            canSend: true,
            canReceive: true,
            hasDish: () => true
        }
        expect(ModularRobot.prototype.getUnavailableActions.call(equippedRobot as never)).toEqual([])
    })
})
