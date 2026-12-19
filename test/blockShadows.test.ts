import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("phaser", () => {
    class Image {
        x: number
        y: number
        texture: { key: string }
        frame = { name: "__BASE" }
        width: number
        height: number
        scaleX = 1
        scaleY = 1
        alpha = 1
        rotation = 0
        visible = true
        depth = 0
        originX = 0.5
        originY = 0.5
        isTinted = false
        tintTopLeft = 0xffffff
        parentContainer: any = null
        displayList: any = null

        constructor(_scene: unknown, x: number, y: number, texture: string) {
            this.x = x
            this.y = y
            this.texture = { key: texture }
            this.width = this.height = texture === "effects/box-shadow" ? 32 : 16
        }
        get displayWidth() { return this.width * this.scaleX }
        get displayHeight() { return this.height * this.scaleY }
        setTint(tint: number) { this.isTinted = true; this.tintTopLeft = tint; return this }
        clearTint() { this.isTinted = false; return this }
        setTintMode() { return this }
        setAlpha(alpha: number) { this.alpha = alpha; return this }
        setDepth(depth: number) { this.depth = depth; return this }
        setBodySize() { return this }
        setDrag() { return this }
        setPosition(x: number, y: number) { this.x = x; this.y = y; return this }
        setScale(x: number, y = x) { this.scaleX = x; this.scaleY = y; return this }
        setOrigin(x: number, y: number) { this.originX = x; this.originY = y; return this }
        setTexture(key: string, frame = "__BASE") { this.texture = { key }; this.frame = { name: frame }; return this }
        setRotation(rotation: number) { this.rotation = rotation; return this }
        setVisible(visible: boolean) { this.visible = visible; return this }
        destroy() {}
    }
    return {
        Physics: { Arcade: { Image } },
        Math: { Linear: (start: number, end: number, progress: number) => start + (end - start) * progress },
        Display: { Color: { GetColor: (r: number, g: number, b: number) => (r << 16) | (g << 8) | b } },
        TintModes: { FILL: 1 }
    }
})
vi.mock("../bots/ModularRobot", () => ({ default: class {} }))

import ModularBlock from "../bots/parts-and-blocks/ModularBlock"
import Meteorite from "../main/Meteorite"
import MineralDeposit from "../main/MineralDeposit"
import WheelBlock from "../bots/parts-and-blocks/WheelBlock"
import BaseWheelBlock from "../bots/parts-and-blocks/BaseWheelBlock"
import TreadBlock from "../bots/parts-and-blocks/TreadBlock"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { PartDefinition } from "../bots/parts-and-blocks/PartDefinition"
import GameConstants, {
    BLOCK_DEPTH,
    BLOCK_FRESHNESS_MS,
    BOX_SHADOW_CORNER_OFFSET,
    DRILL_DEPTH,
    ENERGY_MS_PER_WHEEL,
    LASER_DAMAGE
} from "../main/constants"
import MyColors from "../main/MyColors"
import { xy } from "../main/XY"
import { ImageAssets } from "../main/AssetManifest"

afterEach(() => vi.restoreAllMocks())

function createScene() {
    const shadows: any[] = []
    const layers: any[] = []
    const images: any[] = []
    const group = (children: any[] = [], container = false): any => ({
        children, x: 0, y: 0, scaleX: 1, scaleY: 1, depth: 0, visible: true,
        add(objects: any | any[]) {
            for (const object of Array.isArray(objects) ? objects : [objects]) {
                this.children.push(object)
                if (container) object.parentContainer = this
                else object.displayList = this
            }
            return this
        },
        setDepth(depth: number) { this.depth = depth; return this },
        setPosition(x: number, y: number) { this.x = x; this.y = y; return this },
        setScale(x: number, y: number) { this.scaleX = x; this.scaleY = y; return this },
        setVisible(visible: boolean) { this.visible = visible; return this },
        destroy: vi.fn()
    })
    const rectangle = {
        setVisible() { return this }, setDepth() { return this },
        setOrigin() { return this }, setPosition() { return this }, destroy: vi.fn()
    }
    const worldLayer = group()
    const scene: any = {
        physics: { add: {
            image(x: number, y: number, key: string) {
                const shadow = new PhaserImage(scene, x, y, key)
                shadows.push(shadow)
                return shadow
            },
            existing: vi.fn()
        } },
        add: {
            existing: vi.fn(),
            rectangle: () => rectangle,
            layer() { const layer = group(); layers.push(layer); return layer },
            image(x: number, y: number, key: string) {
                const image = new PhaserImage(scene, x, y, key)
                images.push(image)
                return image
            },
            container(_x: number, _y: number, children: any[]) {
                const result = group([], true)
                result.add(children)
                return result
            }
        },
        worldLayer,
        robotVisualLayer: group().setDepth(BLOCK_DEPTH + 1),
        uiCamera: { ignore: vi.fn() },
        addWorldObject: vi.fn((object: any) => worldLayer.add(object)),
        time: { now: 0 }
    }
    return { scene, shadows, layers, images }
}

import { Physics } from "phaser"
const PhaserImage = Physics.Arcade.Image

describe("block shadows", () => {
    it("preserves each block type's laser hit count", () => {
        const { scene } = createScene()
        const blockTypes = [
            BlockDefinition.aluminum,
            BlockDefinition.steel,
            BlockDefinition.wheel,
            BlockDefinition.frame,
            BlockDefinition.storage,
            BlockDefinition.tread,
            BlockDefinition.factory,
            BlockDefinition.sleek,
            BlockDefinition.unknown
        ]

        for (const blockType of blockTypes) {
            const block = new ModularBlock(scene, xy(), blockType, { getPosition: () => xy() } as any)
            expect(block.hp).toBe(block.maxHP)
            expect(Math.ceil(block.maxHP / LASER_DAMAGE)).toBe(Math.max(1, blockType.strength))
        }
    })

    it("separates gas and stone drops while preserving their amounts", () => {
        const { scene } = createScene()
        scene.resourceDrops = []
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(100, 200) } as any)
        block.dropResources()
        const [gas, stone] = scene.resourceDrops
        expect(gas.image.textureKey).toBe(ImageAssets.icons.cosmorite.key)
        expect(stone.image.textureKey).toBe(ImageAssets.icons.lunestone.key)
        expect([gas.image.x, gas.image.y]).toEqual([92, 200])
        expect([stone.image.x, stone.image.y]).toEqual([108, 200])
        expect(gas.amount).toBeCloseTo(1.05)
        expect(stone.amount).toBe(1)
        block.dropResources()
        expect(scene.resourceDrops).toHaveLength(2)
    })

    it("keeps a single resource drop centered", () => {
        const { scene } = createScene()
        scene.resourceDrops = []
        const block = new ModularBlock(scene, xy(), BlockDefinition.aluminum, { getPosition: () => xy(100, 200) } as any)
        block.storedGas = 0
        block.dropResources()
        expect(scene.resourceDrops).toHaveLength(1)
        expect(scene.resourceDrops[0].image.textureKey).toBe(ImageAssets.icons.lunestone.key)
        expect([scene.resourceDrops[0].image.x, scene.resourceDrops[0].image.y]).toEqual([100, 200])
    })

    it("expires block freshness when a detached block is reset", () => {
        vi.spyOn(ModularBlock.prototype, "resetHP").mockImplementation(() => {})
        const { scene } = createScene()
        const block = new ModularBlock(
            scene, xy(), BlockDefinition.aluminum, { getPosition: () => xy() } as any
        )

        expect(block.isFresh).toBe(true)
        block.expireFreshness()
        expect(block.isFresh).toBe(false)
    })

    it("keeps the meteorite shadow at the crash site's y-level until impact", () => {
        const { scene, shadows } = createScene()
        const onImpact = vi.fn()
        const meteorite = new Meteorite(scene, xy(0, 0), xy(100, 300), onImpact)
        const shadow = shadows[0]

        meteorite.update(1000)
        expect(meteorite.x).toBeCloseTo(100 / 3)
        expect(meteorite.y).toBe(100)
        expect(shadow.y).toBe(300)
        expect(onImpact).not.toHaveBeenCalled()

        expect(meteorite.update(2000)).toBe(false)
        expect(onImpact).toHaveBeenCalledOnce()
    })

    it("respawns a depleted mineral deposit at its next world position", () => {
        const { scene } = createScene()
        const nextPosition = vi.fn(() => xy(-500, 300))
        const deposit = new MineralDeposit(scene, 10, 20, nextPosition)
        deposit.takeDamage(100)
        expect([deposit.x, deposit.y]).toEqual([-500, 300])
        expect(deposit.isDead()).toBe(false)
        expect(nextPosition).toHaveBeenCalledOnce()
    })

    it("anchors the box shadow to the block's bottom left and keeps it when textures change", () => {
        vi.spyOn(ModularBlock.prototype, "resetHP").mockImplementation(() => {})
        vi.spyOn(ModularBlock.prototype, "updateFreshness").mockImplementation(() => {})
        const { scene, shadows } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(100, 200) } as any)
        const shadow = shadows[0]
        expect(shadow.texture.key).toBe(ImageAssets.effects.boxShadow.key)
        expect(shadow.alpha).toBe(0.3)
        expect([shadow.x, shadow.y]).toEqual([108 + BOX_SHADOW_CORNER_OFFSET.x, 192 + BOX_SHADOW_CORNER_OFFSET.y])
        block.image.setPosition(120, 220)
        block.image.setTexture("aluminum")
        expect(shadow.texture.key).toBe(ImageAssets.effects.boxShadow.key)
        expect([shadow.x, shadow.y]).toEqual([128 + BOX_SHADOW_CORNER_OFFSET.x, 212 + BOX_SHADOW_CORNER_OFFSET.y])
        block.image.setScale(2)
        expect([shadow.x, shadow.y]).toEqual([136 + BOX_SHADOW_CORNER_OFFSET.x, 204 + BOX_SHADOW_CORNER_OFFSET.y])
    })

    it("lifts and shrinks the shadow while a block is held, then restores it", () => {
        vi.spyOn(ModularBlock.prototype, "resetHP").mockImplementation(() => {})
        vi.spyOn(ModularBlock.prototype, "updateFreshness").mockImplementation(() => {})
        const { scene, shadows } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(100, 200) } as any)
        const shadow = shadows[0]
        const initialPosition = [shadow.x, shadow.y]
        const initialScale = [shadow.scaleX, shadow.scaleY]

        block.image.setHeldAppearance(true)
        expect(shadow.scaleX).toBeCloseTo(initialScale[0] * GameConstants.player.heldShadowScale)
        expect(shadow.scaleY).toBeCloseTo(initialScale[1] * GameConstants.player.heldShadowScale)
        expect(shadow.x - initialPosition[0]).toBe(GameConstants.player.heldShadowOffset.x)
        expect(shadow.y - initialPosition[1]).toBe(GameConstants.player.heldShadowOffset.y)

        block.image.setHeldAppearance(false)
        expect(shadow.scaleX).toBe(initialScale[0])
        expect(shadow.scaleY).toBe(initialScale[1])
        expect([shadow.x, shadow.y]).toEqual(initialPosition)
    })

    it("retains the original animated sprite shadow for wheels", () => {
        vi.spyOn(ModularBlock.prototype, "resetHP").mockImplementation(() => {})
        vi.spyOn(ModularBlock.prototype, "updateFreshness").mockImplementation(() => {})
        const { scene, shadows } = createScene()
        const wheel = new WheelBlock(scene, xy(), { getPosition: () => xy(100, 200) } as any)
        const shadow = shadows[0]
        expect(shadow.texture.key).toBe(wheel.image.texture.key)
        expect([shadow.x, shadow.y]).toEqual([104, 198])
        wheel.image.setTexture("block/wheel-f0")
        expect(shadow.texture.key).toBe("block/wheel-f0")
        wheel.image.setRotation(Math.PI / 2)
        expect(shadow.rotation).toBe(Math.PI / 2)
        ;(wheel as any).updateVisuals()
        const visuals = (wheel as any).visuals
        expect(wheel.image.alpha).toBe(1)
        expect(visuals.faces).toEqual([wheel.image])
        expect(visuals.layer.children).toContain(wheel.image)
        expect(wheel.image.texture.key).toBe("block/wheel-f0")
        expect(wheel.image.rotation).toBe(Math.PI / 2)
    })

    it("uses the shared animated wheel behavior without chassis or rotation for treads", () => {
        const { scene, images } = createScene()
        const robot = {
            getPosition: () => xy(100, 200),
            hasCpu: () => false,
            movingDirectionRadians: Math.PI / 2
        }
        const tread = new TreadBlock(scene, xy(), robot as any)

        expect(tread).toBeInstanceOf(BaseWheelBlock)
        expect(tread.maxFrame).toBe(1)
        expect(tread.image.texture.key).toBe("block/tread-f1")
        expect(BlockDefinition.fromAssetKey("tread")).toBe(BlockDefinition.tread)
        expect((tread as any).visuals.faces).toEqual([tread.image])
        tread.activate()
        expect(tread.getEnergyUse()).toBe(ENERGY_MS_PER_WHEEL)
        tread.image.body = { velocity: { length: () => 0 } } as any
        tread.image.updateShadow = vi.fn()
        const setRotation = vi.spyOn(tread.image, "setRotation")

        tread.update()

        expect(setRotation).not.toHaveBeenCalled()
        expect(images.some(image => image.texture.key === ImageAssets.misc.wheelChassis.key)).toBe(false)
    })
})

describe("3D block visuals", () => {
    it("keeps the physics image black behind both faces as the block moves", () => {
        vi.spyOn(ModularBlock.prototype, "resetHP").mockImplementation(() => {})
        vi.spyOn(ModularBlock.prototype, "updateFreshness").mockImplementation(() => {})
        const { scene, layers } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(100, 200) } as any)
        const { front, top } = (block as any).visuals
        expect(block.image.alpha).toBe(1)
        expect(block.image.tintTopLeft).toBe(MyColors.black)
        expect(block.image.displayList).toBe(layers[0])
        expect(block.image.depth).toBeLessThan(front.parentContainer.depth)
        expect(front.parentContainer.scaleY).toBe(0.4)
        expect(top.parentContainer.scaleY).toBe(1)
        expect(front.parentContainer.y).toBe(208)
        expect(top.parentContainer.y).toBeCloseTo(201.6)
        expect(layers[0].depth).toBe(200)
        front.height = 10
        block.image.setPosition(120, 250)
        ;(block as any).updateVisuals()
        expect(front.parentContainer.y).toBe(258)
        expect(top.parentContainer.y).toBe(254)
        expect(layers[0].depth).toBe(250)
    })

    it("sorts block layers by world y regardless of creation order", () => {
        vi.spyOn(ModularBlock.prototype, "resetHP").mockImplementation(() => {})
        vi.spyOn(ModularBlock.prototype, "updateFreshness").mockImplementation(() => {})
        const { scene, layers } = createScene()
        new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(0, 100) } as any)
        new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(0, -100) } as any)
        expect(layers[0].depth).toBeGreaterThan(layers[1].depth)
        expect(scene.robotVisualLayer.children).toEqual(layers)
    })

    it("applies freshness to the dark background and both faces, then cleans them up", () => {
        const { scene, images, layers } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy() } as any)
        const { front, top } = (block as any).visuals
        const overlays = images.slice(2)
        expect(overlays).toHaveLength(3)
        const [backgroundOverlay, frontOverlay, topOverlay] = overlays
        expect(backgroundOverlay.displayList).toBe(layers[0])
        expect(backgroundOverlay.depth).toBeGreaterThan(block.image.depth)
        expect(backgroundOverlay.depth).toBeLessThan(front.parentContainer.depth)
        expect(frontOverlay.parentContainer).toBe(front.parentContainer)
        expect(topOverlay.parentContainer).toBe(top.parentContainer)
        expect(overlays[0].alpha).toBeGreaterThan(0)
        const initialAlpha = backgroundOverlay.alpha
        scene.time.now = BLOCK_FRESHNESS_MS / 2
        block.image.setPosition(30, 40).setRotation(1).setScale(2)
        block.updateFreshness()
        expect([backgroundOverlay.x, backgroundOverlay.y]).toEqual([30, 40])
        expect(backgroundOverlay.rotation).toBe(1)
        expect(backgroundOverlay.scaleX).toBe(2)
        expect(backgroundOverlay.alpha).toBeLessThan(initialAlpha)
        expect(backgroundOverlay.alpha).toBe(frontOverlay.alpha)
        const destroyOverlays = overlays.map(image => vi.spyOn(image, "destroy"))
        block.hp = block.maxHP / 2
        block.updateDamageTint()
        expect(front.tintTopLeft).toBe(0xff8080)
        expect(top.tintTopLeft).toBe(0xff8080)
        expect(block.image.tintTopLeft).toBe(MyColors.black)
        block.resetHP()
        expect(front.isTinted).toBe(false)
        expect(block.image.tintTopLeft).toBe(MyColors.black)
        block.destroy(false)
        expect(destroyOverlays.every(destroy => destroy.mock.calls.length === 1)).toBe(true)
        expect(layers[0].destroy).toHaveBeenCalledOnce()
    })

    it("removes the background freshness overlay when the block is no longer fresh", () => {
        const { scene } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy() } as any)
        const overlay = (block as any).freshnessImages.get(block.image)
        const destroy = vi.spyOn(overlay, "destroy")
        scene.time.now = BLOCK_FRESHNESS_MS
        block.updateFreshness()
        expect(destroy).toHaveBeenCalledOnce()
        expect((block as any).freshnessImages.size).toBe(0)
    })

    it("centers part visuals on the top face without moving their physics images", () => {
        const { scene } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(100, 200) } as any)
        block.addPart(scene, PartDefinition.partBattery)
        const part = block.modularParts[0]
        const visuals = (block as any).visuals
        const visual = visuals.partImage(part.image)
        expect(part.image.alpha).toBe(0)
        expect(visual).not.toBe(part.image)
        expect(part.image.y).toBe(200)
        expect(visual.y).toBeCloseTo(193.6)
        expect(visual.y).toBeCloseTo(visuals.top.parentContainer.y + visuals.top.y * visuals.top.parentContainer.scaleY)
        expect(visual.x).toBe(100)

        block.image.setScale(2)
        part.image.setPosition(104, 203)
        part.image.setTexture(ImageAssets.parts.cpu.key)
        part.image.setRotation(Math.PI / 2)
        block.updateFreshness()
        expect(part.image.y).toBe(203)
        expect(visual.x).toBe(104)
        expect(visual.y).toBeCloseTo(190.2)
        expect(visual.y - (part.image.y - block.image.y))
            .toBeCloseTo(visuals.top.parentContainer.y + visuals.top.y * visuals.top.parentContainer.scaleY)
        expect(visuals.top.parentContainer.scaleY).toBe(block.image.scaleY)
        expect(visual.texture.key).toBe(ImageAssets.parts.cpu.key)
        expect(visual.rotation).toBe(Math.PI / 2)

        block.hp = block.maxHP / 2
        block.updateDamageTint()
        expect(visual.tintTopLeft).toBe(part.image.tintTopLeft)
        const destroy = vi.spyOn(visual, "destroy")
        expect(block.removePart(part)).toBe(true)
        expect(destroy).toHaveBeenCalledOnce()
    })

    it("keeps wheel parts at their original positions and appearance", () => {
        const { scene } = createScene()
        const wheel = new WheelBlock(scene, xy(), { getPosition: () => xy(100, 200) } as any)
        wheel.addPart(scene, PartDefinition.partBattery)
        const part = wheel.modularParts[0]
        const visuals = (wheel as any).visuals
        expect(visuals.partImage(part.image)).toBe(part.image)
        expect(part.image.alpha).toBe(1)
        expect([part.image.x, part.image.y]).toEqual([100, 200])
    })

    it("renders the drill above every block and swivels it around the top face", () => {
        const { scene } = createScene()
        const block = new ModularBlock(scene, xy(), BlockDefinition.steel, { getPosition: () => xy(100, 200) } as any)
        block.addPart(scene, PartDefinition.partDrill)
        const drill = block.modularParts[0]
        const visual = (block as any).visuals.partImage(drill.image)
        const overlay = (block as any).freshnessImages.get(visual)
        expect(visual.displayList).toBe(scene.worldLayer)
        expect(visual.depth).toBe(DRILL_DEPTH)
        expect(visual.depth).toBeGreaterThan(scene.robotVisualLayer.depth)
        expect(overlay.displayList).toBe(scene.worldLayer)
        expect(overlay.depth).toBeGreaterThan(visual.depth)

        drill.rotate(0)
        expect(visual.x).toBeCloseTo(100)
        expect(visual.y).toBeCloseTo(193.6 - 16)
        scene.getNearestMineSite = vi.fn(() => ({ x: 200, y: 200 }))
        drill.update(false)
        block.updateFreshness()
        expect(visual.x).toBeCloseTo(116)
        expect(visual.y).toBeCloseTo(193.6)
        expect(drill.image.y).toBeCloseTo(200)
        expect(overlay.x).toBeCloseTo(visual.x)
        expect(overlay.y).toBeCloseTo(visual.y)
        block.image.setScale(2).setPosition(120, 250)
        drill.rotate(Math.PI / 2)
        expect(visual.x).toBeCloseTo(136)
        expect(visual.y).toBeCloseTo(237.2)

        const destroyVisual = vi.spyOn(visual, "destroy")
        block.destroy(false)
        expect(destroyVisual).toHaveBeenCalledOnce()
    })

    it("keeps drills on wheels above other blocks without changing the wheel appearance", () => {
        const { scene } = createScene()
        const wheel = new WheelBlock(scene, xy(), { getPosition: () => xy(100, 200) } as any)
        wheel.addPart(scene, PartDefinition.partDrill)
        const drill = wheel.modularParts[0]
        expect((wheel as any).visuals.partImage(drill.image)).toBe(drill.image)
        expect(drill.image.displayList).toBe(scene.worldLayer)
        expect(drill.image.depth).toBe(DRILL_DEPTH)
        drill.rotate(Math.PI / 2)
        expect(drill.image.x).toBeCloseTo(116)
        expect(drill.image.y).toBeCloseTo(200)
    })
})
