export function moonOverlayAlpha(zoom: number, minZoom: number, fadeStartZoom: number) {
    if (zoom >= fadeStartZoom) return 0
    if (zoom <= minZoom) return 1
    return (fadeStartZoom - zoom) / (fadeStartZoom - minZoom)
}
