export type CircularWorldBounds = { x: number, y: number, radius: number }
export type WorldPoint = { x: number, y: number }

export function clampPointToCircle(point: WorldPoint, circle: CircularWorldBounds, inset = 0): WorldPoint {
    const dx = point.x - circle.x
    const dy = point.y - circle.y
    const distance = Math.hypot(dx, dy)
    const radius = Math.max(0, circle.radius - inset)
    if (distance <= radius || distance === 0) return point
    const scale = radius / distance
    return { x: circle.x + dx * scale, y: circle.y + dy * scale }
}

export function isRectangleInsideCircle(
    x: number, y: number, width: number, height: number, circle: CircularWorldBounds
): boolean {
    const halfWidth = width / 2
    const halfHeight = height / 2
    return Math.hypot(x + halfWidth - circle.x, y + halfHeight - circle.y) +
        Math.hypot(halfWidth, halfHeight) <= circle.radius
}
