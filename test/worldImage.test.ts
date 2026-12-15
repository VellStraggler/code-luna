import { describe, expect, it, vi } from "vitest"
import type MainScene from "../CodeLuna"
import WorldImage from "../main/WorldImage"
import { setDrawDepthFromY } from "../main/WorldDepth"

describe("world image facade", () => {
    it("keeps the Phaser image private and exposes only the used world operations", () => {
        const nativeImage = {
            x: 10,
            y: 20,
            active: true,
            visible: true,
            depth: 0,
            texture: { key: "icons/lunestone" },
            setScale: vi.fn(),
            setPosition(x: number, y: number) { this.x = x; this.y = y; return this },
            setDepth(depth: number) { this.depth = depth; return this },
            getBounds: vi.fn(() => ({ x: 10, y: 20 })),
            destroy: vi.fn()
        }
        const scene = {
            add: { image: vi.fn(() => nativeImage) },
            addWorldObject: vi.fn()
        } as unknown as MainScene
        const image = new WorldImage(scene, 10, 20, "icons/lunestone")

        expect(scene.addWorldObject).toHaveBeenCalledExactlyOnceWith(nativeImage)
        expect(image.textureKey).toBe("icons/lunestone")
        expect("setInteractive" in image).toBe(false)
        image.setPosition(30, 40).setDepth(40)
        expect(nativeImage.depth).toBe(40)
        expect(image.getBounds()).toEqual({ x: 10, y: 20 })
        image.destroy()
        expect(nativeImage.destroy).toHaveBeenCalledOnce()
    })

    it("centralizes Y-based depth updates without redundant writes", () => {
        const image = {
            y: 50,
            depth: 0,
            setDepth(depth: number) { this.depth = depth }
        }
        const setDepth = vi.spyOn(image, "setDepth")

        setDrawDepthFromY(image)
        setDrawDepthFromY(image)

        expect(image.depth).toBe(50)
        expect(setDepth).toHaveBeenCalledExactlyOnceWith(50)
    })
})
