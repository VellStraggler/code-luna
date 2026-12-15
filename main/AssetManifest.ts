export type ImageAsset = { key: string, frames?: 2 }

export const ImageAssets = {
    blocks: {
        aluminum: { key: "block/aluminum" },
        factory: { key: "block/factory" },
        frame: { key: "block/frame" },
        sleek: { key: "block/sleek" },
        steel: { key: "block/steel" },
        storage: { key: "block/storage" },
        tread: { key: "block/tread", frames: 2 },
        wheel: { key: "block/wheel", frames: 2 }
    },
    icons: {
        cosmorite: { key: "icons/cosmorite" },
        cosmoriteOre: { key: "icons/cosmorite-ore" },
        lunestone: { key: "icons/lunestone" },
        refinedCosmorite: { key: "icons/refined-cosmorite" }
    },
    parts: {
        battery: { key: "part/battery" },
        camera: { key: "part/camera" },
        cpu: { key: "part/cpu" },
        drill: { key: "part/drill", frames: 2 },
        gun: { key: "part/gun" },
        radioTransmitter: { key: "part/radio-transmitter" },
        receivingDish: { key: "part/receiving-dish" },
        solarPanel: { key: "part/solar-panel" },
        welder: { key: "part/welder", frames: 2 }
    },
    player: {
        down: { key: "player/down", frames: 2 },
        left: { key: "player/left", frames: 2 },
        right: { key: "player/right", frames: 2 },
        up: { key: "player/up", frames: 2 }
    },
    tools: {
        laser: { key: "tools/laser-tool" },
        welder: { key: "tools/weld-tool" }
    },
    other: {
        boxShadow: { key: "other/box-shadow" },
        closedBook: { key: "other/closed-book" },
        earth: { key: "other/earth" },
        hole: { key: "other/hole" },
        moon: { key: "other/moon" },
        null: { key: "other/null" },
        openBook: { key: "other/open-book" },
        rocket: { key: "other/rocket" },
        rocksTileOverlay: { key: "other/rocks-tile-overlay" },
        structureBase: { key: "other/structure-base" },
        structureBaseOpen: { key: "other/structure-base-open" },
        structureBaseOpenFrame1: { key: "other/structure-base-open-f1" },
        structureBaseOld: { key: "other/structure-base-old" },
        tileGround: { key: "other/tile-ground" },
        weld: { key: "other/weld" },
        wheelChassis: { key: "other/wheel-chassis" }
    }
} as const satisfies Record<string, Record<string, ImageAsset>>

export const SoundAssets = {
    cancelled: "cancelled",
    deselect: "deselect",
    drilling: "drilling",
    laser: "laser",
    pain: "pain",
    place: "place",
    print: "print",
    robotMove: "robotMove",
    select: "select",
    walking: "walking",
    weld: "weld"
} as const

export type SoundAssetKey = typeof SoundAssets[keyof typeof SoundAssets]

const animatedImageAssetKeys = new Set(
    [...imageAssetEntries()].filter(asset => asset.frames === 2).map(asset => asset.key)
)

export function* imageAssetEntries(
    collection: Record<string, unknown> = ImageAssets
): Generator<ImageAsset> {
    for (const value of Object.values(collection)) {
        if (typeof value !== "object" || value === null) continue
        if ("key" in value && typeof value.key === "string") {
            yield value as ImageAsset
        } else {
            yield* imageAssetEntries(value as Record<string, unknown>)
        }
    }
}

export function isAnimatedImageAsset(key: string) {
    return animatedImageAssetKeys.has(key)
}
