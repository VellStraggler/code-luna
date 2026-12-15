import { describe, expect, it, vi } from "vitest"
import { audioAssetUrl, loadAssets } from "../main/AssetLoader"
import { AUDIO_ASSET_NAMES, BLOCK_NAMES, TWO_FRAME_ASSETS } from "../main/constants"

describe("asset loading", () => {
    it("loads each audio name as an mp3 under the configured base URL", () => {
        const loader = { image: vi.fn(), audio: vi.fn() }
        loadAssets(loader as any, "/game/")

        expect(loader.audio).toHaveBeenCalledTimes(AUDIO_ASSET_NAMES.length)
        for (const asset of AUDIO_ASSET_NAMES) {
            expect(loader.audio).toHaveBeenCalledWith(asset, `/game/assets/audio/${asset}.mp3`)
        }
        expect(loader.audio).toHaveBeenCalledWith("print", "/game/assets/audio/print.mp3")
        expect(audioAssetUrl("/game/", "pain")).toBe("/game/assets/audio/pain.mp3")
    })

    it("preserves image paths for basic, block, and animated assets", () => {
        const loader = { image: vi.fn(), audio: vi.fn() }
        loadAssets(loader as any, "/game/")

        expect(loader.image).toHaveBeenCalledWith("tile-ground", "/game/assets/tile-ground.png")
        expect(loader.image).toHaveBeenCalledWith("rocks-tile-overlay", "/game/assets/rocks-tile-overlay.png")
        expect(loader.image).toHaveBeenCalledWith("factory", "/game/assets/block/factory.png")
        expect(loader.image).toHaveBeenCalledWith("player/down-f0", "/game/assets/player/down-f0.png")
        expect(loader.image).toHaveBeenCalledWith("player/down-f1", "/game/assets/player/down-f1.png")
        expect(loader.image).toHaveBeenCalledWith("block/tread-f0", "/game/assets/block/tread-f0.png")
        expect(loader.image).toHaveBeenCalledWith("block/tread-f1", "/game/assets/block/tread-f1.png")
        expect(BLOCK_NAMES).not.toContain("tread")
        expect(TWO_FRAME_ASSETS).toContain("block/tread")
    })
})
