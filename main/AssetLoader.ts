import type * as Phaser from "phaser"
import { AUDIO_ASSET_NAMES, BASIC_ASSET_NAMES, BLOCK_NAMES, F0, F1, TWO_FRAME_ASSETS } from "./constants"

export function audioAssetUrl(baseUrl: string, asset: string) {
    return `${baseUrl}assets/audio/${asset}.mp3`
}

export function loadAssets(loader: Phaser.Loader.LoaderPlugin, baseUrl: string) {
    const imagePrefix = `${baseUrl}assets/`
    for (const asset of BASIC_ASSET_NAMES) {
        loader.image(asset, `${imagePrefix}${asset}.png`)
    }
    for (const asset of BLOCK_NAMES) {
        loader.image(asset, `${imagePrefix}block/${asset}.png`)
    }
    for (const asset of TWO_FRAME_ASSETS) {
        for (const frame of [F0, F1]) {
            loader.image(asset + frame, `${imagePrefix}${asset}${frame}.png`)
        }
    }
    for (const asset of AUDIO_ASSET_NAMES) {
        loader.audio(asset, audioAssetUrl(baseUrl, asset))
    }
}
