type DrawDepthObject = { y?: number, depth: number, setDepth(depth: number): unknown }

export function setDrawDepthFromY(object: DrawDepthObject, y = object.y ?? 0) {
    if (object.depth !== y) object.setDepth(y)
}
