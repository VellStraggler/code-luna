export default class ScannedObject {
    constructor(
        public readonly name: string,
        public readonly x: number,
        public readonly y: number
    ) {}
}

export type ScannedObjectData = { name: string, x: number, y: number }

export function isScannedObjectData(value: unknown): value is ScannedObjectData {
    if (typeof value !== "object" || value === null) return false
    const object = value as Record<string, unknown>
    return typeof object.name === "string" &&
        typeof object.x === "number" && Number.isFinite(object.x) &&
        typeof object.y === "number" && Number.isFinite(object.y)
}

export function objectsWithinRadius(
    center: { x: number, y: number },
    radius: number,
    candidates: ScannedObjectData[]
): ScannedObject[] {
    const radiusSquared = radius * radius
    return candidates
        .filter(object => (object.x - center.x) ** 2 + (object.y - center.y) ** 2 <= radiusSquared)
        .map(object => new ScannedObject(object.name, object.x, object.y))
}
