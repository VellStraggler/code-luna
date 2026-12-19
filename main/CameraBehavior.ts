import { CAMERA_FOLLOW_OFFSET } from "./constants"
import { xy, XY } from "./XY"

export function cameraFollowOffset(velocityX: number, velocityY: number): XY {
    const speed = Math.hypot(velocityX, velocityY)
    if (speed === 0) return xy()
    return xy(
        velocityX === 0 ? 0 : -velocityX / speed * CAMERA_FOLLOW_OFFSET,
        velocityY === 0 ? 0 : -velocityY / speed * CAMERA_FOLLOW_OFFSET
    )
}

export function worldToStaticScreenPosition(
    worldPosition: XY,
    cameraCenter: XY,
    zoom: number,
    viewport: XY
): XY {
    return xy(
        viewport.x / 2 + (worldPosition.x - cameraCenter.x) * zoom,
        viewport.y / 2 + (worldPosition.y - cameraCenter.y) * zoom
    )
}
