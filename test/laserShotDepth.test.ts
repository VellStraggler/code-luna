import { describe, expect, it, vi } from "vitest"
import { xy } from "../main/XY"

vi.mock("../bots/ModularRobot", () => ({ default: class {} }))

import LaserShot from "../bots/LaserShot"

describe("laser depth", () => {
    it("matches its world y in the robot visual layer as it moves", () => {
        const image = {
            depth: 0,
            y: 20,
            body: {
                setCircle: vi.fn(),
                setVelocity: vi.fn()
            },
            setDepth(depth: number) { this.depth = depth; return this },
            setRotation: vi.fn(),
            destroy: vi.fn()
        }
        const scene: any = {
            add: { rectangle: vi.fn(() => image) },
            robotVisualLayer: { add: vi.fn() },
            uiCamera: { ignore: vi.fn() },
            physics: { add: { existing: vi.fn(), collider: vi.fn() } },
            playerBase: {},
            playSpatialSound: vi.fn(),
            lasers: []
        }

        const laser = new LaserShot(
            scene, {} as any, [], xy(100, 50), xy(10, 20)
        )

        expect(image.depth).toBe(20)
        expect(scene.robotVisualLayer.add).toHaveBeenCalledWith(image)

        image.y = -30
        laser.update(16)

        expect(image.depth).toBe(-30)
    })
})
