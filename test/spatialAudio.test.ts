import { describe, expect, it } from "vitest"
import {
    shouldAttemptSpatialSound,
    spatialSoundVolume,
    SPATIAL_SOUND_FULL_VOLUME_DISTANCE,
    SPATIAL_SOUND_MAX_DISTANCE,
    SPATIAL_SOUND_SILENT_DISTANCE
} from "../main/SpatialAudio"

describe("spatial sound falloff", () => {
    it("uses configured full volume nearby at maximum zoom", () => {
        expect(spatialSoundVolume(SPATIAL_SOUND_FULL_VOLUME_DISTANCE, 3, 3, 0.5)).toBe(0.5)
        expect(spatialSoundVolume(0, 3, 3, 0.1)).toBe(0.1)
    })

    it("fades to silence by 20 block resolutions and skips playback at 50", () => {
        expect(spatialSoundVolume(SPATIAL_SOUND_SILENT_DISTANCE, 3, 3)).toBe(0)
        expect(shouldAttemptSpatialSound(SPATIAL_SOUND_SILENT_DISTANCE)).toBe(true)
        expect(shouldAttemptSpatialSound(SPATIAL_SOUND_MAX_DISTANCE)).toBe(false)
    })

    it("scales volume with distance and camera zoom", () => {
        expect(spatialSoundVolume(
            (SPATIAL_SOUND_FULL_VOLUME_DISTANCE + SPATIAL_SOUND_SILENT_DISTANCE) / 2,
            3,
            3
        )).toBe(0.5)
        expect(spatialSoundVolume(SPATIAL_SOUND_FULL_VOLUME_DISTANCE, 1.5, 3)).toBe(0.5)
    })
})
