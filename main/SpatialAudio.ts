import { BLOCK_RES } from "./constants"

export const SPATIAL_SOUND_FULL_VOLUME_DISTANCE = BLOCK_RES * 8
export const SPATIAL_SOUND_SILENT_DISTANCE = BLOCK_RES * 20
export const SPATIAL_SOUND_MAX_DISTANCE = BLOCK_RES * 50

export function shouldAttemptSpatialSound(distance: number): boolean {
    return distance < SPATIAL_SOUND_MAX_DISTANCE
}

export function spatialSoundVolume(distance: number, cameraZoom: number, maxZoom: number, fullVolume = 1): number {
    const distanceVolume = distance <= SPATIAL_SOUND_FULL_VOLUME_DISTANCE
        ? 1
        : Math.max(0, (SPATIAL_SOUND_SILENT_DISTANCE - distance) /
            (SPATIAL_SOUND_SILENT_DISTANCE - SPATIAL_SOUND_FULL_VOLUME_DISTANCE))
    const zoomVolume = Math.max(0, Math.min(1, cameraZoom / maxZoom))
    return fullVolume * distanceVolume * zoomVolume
}
