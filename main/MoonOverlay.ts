export function moonOverlayAlpha(zoom: number, fullOpacityZoom: number, fadeStartZoom: number) {
    if (zoom >= fadeStartZoom) return 0
    if (zoom <= fullOpacityZoom) return 1
    return (fadeStartZoom - zoom) / (fadeStartZoom - fullOpacityZoom)
}
