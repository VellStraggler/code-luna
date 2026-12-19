import { describe, expect, it, vi } from "vitest"
import {
    cameraFollowOffset,
    isOutsideWorldCircle,
    staticScreenToObjectPosition,
    transitionCameraToFollowTarget,
    worldToStaticScreenPosition
} from "../main/CameraBehavior"
import { CAMERA_FOLLOW_OFFSET, WINDOW } from "../main/constants"
import { xy } from "../main/XY"

describe("camera behavior", () => {
    it("pan-transitions to the follow target before starting follow", () => {
        let complete = () => {}
        const camera = {
            once: vi.fn((event: string, callback: () => void) => {
                expect(event).toBe("camerapancomplete")
                complete = callback
            }),
            pan: vi.fn()
        }
        const onComplete = vi.fn()

        transitionCameraToFollowTarget(camera, xy(120, 240), 500, onComplete)

        expect(camera.pan).toHaveBeenCalledWith(120, 240, 500, "Sine.easeInOut", true)
        complete()
        expect(onComplete).toHaveBeenCalledOnce()
    })

    it("offsets the view ahead of horizontal and vertical movement", () => {
        expect(cameraFollowOffset(1, 0)).toEqual(xy(-CAMERA_FOLLOW_OFFSET, 0))
        expect(cameraFollowOffset(0, 1)).toEqual(xy(0, -CAMERA_FOLLOW_OFFSET))
        expect(cameraFollowOffset(0, 0)).toEqual(xy())
    })

    it("keeps the previous offset after movement stops", () => {
        const movingOffset = cameraFollowOffset(1, 0)
        expect(cameraFollowOffset(0, 0, movingOffset)).toEqual(movingOffset)
    })

    it("keeps diagonal follow offset at the configured distance", () => {
        const offset = cameraFollowOffset(1, 1)
        expect(Math.hypot(offset.x, offset.y)).toBeCloseTo(CAMERA_FOLLOW_OFFSET)
        expect(offset.x).toBeCloseTo(offset.y)
    })

    it("projects world positions onto the screen at the zoomed-out scale", () => {
        expect(worldToStaticScreenPosition(
            xy(1100, 1900), xy(1000, 2000), 0.1, WINDOW
        )).toEqual(xy(WINDOW.x / 2 + 10, WINDOW.y / 2 - 10))
    })

    it("converts fixed screen positions to zoom-correct object positions", () => {
        expect(staticScreenToObjectPosition(xy(600, 100), 0.1, WINDOW)).toEqual(xy(2400, -1700))
    })

    it("keeps background stars outside the map circle at the reference zoom", () => {
        expect(isOutsideWorldCircle(xy(700, 300), xy(400, 300), 250, 24)).toBe(true)
        expect(isOutsideWorldCircle(xy(650, 300), xy(400, 300), 250, 24)).toBe(false)
    })
})
