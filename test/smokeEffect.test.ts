import { describe, expect, it, vi } from "vitest"
import createSmokeEffect, { createSmokeBurst } from "../main/SmokeEffect"
import GameConstants from "../main/constants"
import { ImageAssets } from "../main/AssetManifest"

describe("smoke effect", () => {
    it("fades and scales up over three seconds, then destroys itself", () => {
        const smoke: any = {
            setScale: vi.fn(() => smoke),
            setAlpha: vi.fn(() => smoke),
            setDepth: vi.fn(() => smoke),
            destroy: vi.fn()
        }
        const scene: any = {
            add: { image: vi.fn(() => smoke) },
            addWorldObject: vi.fn(),
            tweens: { add: vi.fn() }
        }

        createSmokeEffect(scene, 120, 80)

        expect(scene.add.image).toHaveBeenCalledWith(120, 80, ImageAssets.effects.smoke.key)
        expect(smoke.setScale).toHaveBeenCalledWith(1)
        const tween = scene.tweens.add.mock.calls[0][0]
        expect(tween).toMatchObject({
            targets: smoke,
            alpha: 0,
            scaleX: GameConstants.game.smokeEndScale,
            scaleY: GameConstants.game.smokeEndScale,
            duration: GameConstants.game.smokeLifetimeMs
        })
        tween.onComplete()
        expect(smoke.destroy).toHaveBeenCalledOnce()
    })

    it("creates two additional smoke clouds on each side of the burst center", () => {
        const images: any[] = []
        const scene: any = {
            add: {
                image: vi.fn((x: number, y: number) => {
                    const smoke: any = {
                        x,
                        y,
                        setScale: () => smoke,
                        setAlpha: () => smoke,
                        setDepth: () => smoke,
                        destroy: vi.fn()
                    }
                    images.push(smoke)
                    return smoke
                })
            },
            addWorldObject: vi.fn(),
            tweens: { add: vi.fn() }
        }

        createSmokeBurst(scene, 100, 200)

        expect(images.map(({ x, y }) => [x, y])).toEqual([
            [68, 200], [84, 200], [100, 200], [116, 200], [132, 200]
        ])
        expect(scene.tweens.add).toHaveBeenCalledTimes(5)
    })
})
