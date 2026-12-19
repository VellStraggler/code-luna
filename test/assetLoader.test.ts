import { describe, expect, it, vi } from "vitest"
import { audioAssetUrl, loadAssets } from "../main/AssetLoader"
import { ImageAssets, SoundAssets, imageAssetEntries } from "../main/AssetManifest"

describe("asset loading", () => {
    it("loads each audio name as an mp3 under the configured base URL", () => {
        const loader = { image: vi.fn(), audio: vi.fn() }
        loadAssets(loader as any, "/game/")

        expect(loader.audio).toHaveBeenCalledTimes(Object.values(SoundAssets).length)
        for (const asset of Object.values(SoundAssets)) {
            expect(loader.audio).toHaveBeenCalledWith(asset, `/game/assets/audio/${asset}.mp3`)
        }
        expect(loader.audio).toHaveBeenCalledWith("print", "/game/assets/audio/print.mp3")
        expect(audioAssetUrl("/game/", "pain")).toBe("/game/assets/audio/pain.mp3")
    })

    it("preserves image paths for basic, block, and animated assets", () => {
        const loader = { image: vi.fn(), audio: vi.fn() }
        loadAssets(loader as any, "/game/")

        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.misc.tileGround.key, "/game/assets/misc/tile-ground.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.misc.rocksTileOverlay.key, "/game/assets/misc/rocks-tile-overlay.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.blocks.factory.key, "/game/assets/block/factory.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.tools.laser.key, "/game/assets/tools/laser-tool.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.tools.welder.key, "/game/assets/tools/weld-tool.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.tools.welderHeld.key, "/game/assets/tools/weld-tool-held.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.tools.closedBook.key, "/game/assets/tools/closed-book.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.tools.openBook.key, "/game/assets/tools/open-book.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.effects.boxShadow.key, "/game/assets/effects/box-shadow.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.effects.smoke.key, "/game/assets/effects/smoke.png"
        )
        expect(loader.image).toHaveBeenCalledWith(
            ImageAssets.effects.weld.key, "/game/assets/effects/weld.png"
        )
        expect(loader.image).toHaveBeenCalledWith("player/down-f0", "/game/assets/player/down-f0.png")
        expect(loader.image).toHaveBeenCalledWith("player/down-f1", "/game/assets/player/down-f1.png")
        expect(loader.image).toHaveBeenCalledWith("block/tread-f0", "/game/assets/block/tread-f0.png")
        expect(loader.image).toHaveBeenCalledWith("block/tread-f1", "/game/assets/block/tread-f1.png")
        const entries = [...imageAssetEntries()]
        expect(new Set(entries.map(asset => asset.key)).size).toBe(entries.length)
        expect(entries.find(asset => asset.key === ImageAssets.blocks.tread.key)?.frames).toBe(2)
        expect(loader.image).toHaveBeenCalledTimes(entries.reduce(
            (total, asset) => total + (asset.frames === 2 ? 2 : 1), 0
        ))
    })
})
