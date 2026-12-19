import { CAMERA_FOLLOW_OFFSET } from "./constants"
import { xy, XY } from "./XY"

type CameraTransition = {
    once: (event: string, callback: () => void) => unknown
    pan: (x: number, y: number, duration: number, ease: string, force: boolean) => unknown
}

export function transitionCameraToFollowTarget(
    camera: CameraTransition,
    target: XY,
    duration: number,
    onComplete: () => void
) {
    camera.once("camerapancomplete", onComplete)
    camera.pan(target.x, target.y, duration, "Sine.easeInOut", true)
}

export function cameraFollowOffset(
    velocityX: number,
    velocityY: number,
    previousOffset: XY = xy()
): XY {
    const speed = Math.hypot(velocityX, velocityY)
    if (speed === 0) return previousOffset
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

export function isOutsideWorldCircle(
    position: XY,
    circleCenter: XY,
    radius: number,
    objectRadius = 0
): boolean {
    return Math.hypot(position.x - circleCenter.x, position.y - circleCenter.y) > radius + objectRadius
}

export function staticScreenToObjectPosition(screenPosition: XY, zoom: number, viewport: XY): XY {
    return xy(
        viewport.x / 2 + (screenPosition.x - viewport.x / 2) / zoom,
        viewport.y / 2 + (screenPosition.y - viewport.y / 2) / zoom
    )
}
