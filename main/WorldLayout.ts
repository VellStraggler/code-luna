import GameConstants, { BASE_POS } from "./constants"
import { isRectangleInsideCircle, type CircularWorldBounds } from "./WorldBoundary"
import { xy } from "./XY"

type Bounds = { left: number, right: number, top: number, bottom: number }

export function startingPositions(bounds: Bounds, debug: boolean, baseHeight: number, sandbox = false) {
    const base = debug ? BASE_POS : xy((bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2)
    return {
        base,
        player: debug
            ? xy(GameConstants.game.initialPlayerX, GameConstants.game.initialPlayerY)
            : xy(base.x, base.y + baseHeight / 2 + GameConstants.player.bodyHeight / 2 + 1),
        mineralCount: sandbox
            ? GameConstants.game.sandboxMineralDepositCount
            : debug ? 1 : GameConstants.game.mineralDepositCount,
        starterRobot: debug
    }
}

export function meteoriteMinimumCenterDistance(siteIndex: number) {
    return siteIndex > 0 && siteIndex < GameConstants.game.mineralDepositCount
        ? GameConstants.game.meteoriteCenterExclusionRadius
        : undefined
}

export function randomMineralPosition(
    bounds: Bounds,
    width: number,
    height: number,
    circle?: CircularWorldBounds,
    minimumCenterDistance?: number
) {
    const halfWidth = Math.min(width / 2, (bounds.right - bounds.left) / 2)
    const halfHeight = Math.min(height / 2, (bounds.bottom - bounds.top) / 2)
    let position
    do {
        position = xy(
            bounds.left + halfWidth + Math.random() * (bounds.right - bounds.left - 2 * halfWidth),
            bounds.top + halfHeight + Math.random() * (bounds.bottom - bounds.top - 2 * halfHeight)
        )
    } while (circle && (
        !isRectangleInsideCircle(
            position.x - halfWidth, position.y - halfHeight, halfWidth * 2, halfHeight * 2, circle
        ) ||
        (minimumCenterDistance !== undefined &&
            Math.hypot(position.x - circle.x, position.y - circle.y) < minimumCenterDistance)
    ))
    return position
}
