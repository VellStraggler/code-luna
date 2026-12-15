import type * as Phaser from "phaser"
import { F0, F1 } from "./constants"
import { imageAssetEntries, SoundAssets, type ImageAsset, type SoundAssetKey } from "./AssetManifest"

export function audioAssetUrl(baseUrl: string, asset: SoundAssetKey) {
    return `${baseUrl}assets/audio/${asset}.mp3`
}

export function loadImageAsset(loader: Phaser.Loader.LoaderPlugin, baseUrl: string, asset: ImageAsset) {
    const frames = asset.frames === 2 ? [F0, F1] : [""]
    for (const frame of frames) {
        loader.image(asset.key + frame, `${baseUrl}assets/${asset.key}${frame}.png`)
    }
}

export function loadAssets(loader: Phaser.Loader.LoaderPlugin, baseUrl: string) {
    for (const asset of imageAssetEntries()) loadImageAsset(loader, baseUrl, asset)
    for (const asset of Object.values(SoundAssets)) {
        loader.audio(asset, audioAssetUrl(baseUrl, asset))
    }
}
