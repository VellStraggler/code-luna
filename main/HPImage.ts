import * as Phaser from 'phaser'
import GameConstants, { BOX_SHADOW_CORNER_OFFSET, F0, F1, HP_BAR_BG_COLOR, HP_BAR_DEPTH, HP_BAR_DISPLAY_TIME_MS, HP_BAR_FG_COLOR, HP_BG_HEIGHT, HP_BG_WIDTH, HP_FG_HEIGHT, HP_FG_WIDTH, HP_HALF_HEIGHT, HP_X_OFFSET, HP_Y_OFFSET, LASER_ENERGY_USE, SHADOW_DEPTH, SHADOW_OFFSET, STARTING_HEALTH, TELEPORT_RANGE } from './constants.ts'
import { xy, XY } from './XY.ts'
import MainScene from '../CodeLuna.ts'
import IGameFighter from '../bots/contracts/IGameFighter.ts'
import MyColors from './MyColors.ts'
import { ImageAssets, isAnimatedImageAsset } from './AssetManifest.ts'

/** Provides a health bar and associated functionality. */
export default class HPImage extends Phaser.Physics.Arcade.Image implements IGameFighter {
    private hp: number = 0
    private hpBarBG!: Phaser.GameObjects.Rectangle
    private hpBar!: Phaser.GameObjects.Rectangle
    private hpDispTimer: Phaser.Time.TimerEvent | null = null
    public isOverlapped: boolean = false
    public isAnimated: boolean = false
    public readonly textureless: boolean
    public isFrameOne: boolean = false
    protected shadow: Phaser.Physics.Arcade.Image | null
    private readonly useBoxShadow: boolean
    private heldAppearance = false
    private shadowScaleX = 1
    private shadowScaleY = 1
    scene: MainScene
    
    constructor(scene: MainScene, x: number, y:number, 
        texture:string = "__UNDEFINED", hasShadow: boolean = true, useBoxShadow: boolean = false
    ) {
        super(scene, x, y, texture)
        this.textureless = (texture == "__UNDEFINED")
        this.useBoxShadow = useBoxShadow
        
        if (hasShadow) {
            this.shadow = scene.physics.add.image(
                x, y, useBoxShadow ? ImageAssets.effects.boxShadow.key : texture
            )
                .setTint(MyColors.black)
                .setAlpha(0.3)
                .setDepth(SHADOW_DEPTH)
            scene.uiCamera.ignore(this.shadow)
            scene.addWorldObject(this.shadow)
            this.updateShadow()
        } else {
            this.shadow = null
        }
        scene.add.existing(this)
        scene.physics.add.existing(this)
        scene.addWorldObject(this)
        this.scene = scene
        
        /// Health Bar ///
        this.hp = STARTING_HEALTH
        this.hpBarBG = scene.add.rectangle(
            x,   
            y - HP_Y_OFFSET,
            HP_BG_WIDTH,
            HP_BG_HEIGHT, 
            HP_BAR_BG_COLOR)
        this.hpBar =   scene.add.rectangle(
            x - HP_X_OFFSET,
            y - HP_Y_OFFSET - HP_HALF_HEIGHT,
            HP_FG_WIDTH,
            HP_FG_HEIGHT, 
            HP_BAR_FG_COLOR)
        for(var bar of [this.hpBarBG, this.hpBar]) {
            bar.setVisible(false)
            bar.setDepth(HP_BAR_DEPTH)
            scene.uiCamera.ignore(bar)
        }
        this.hpBar.setOrigin(0,0) //top-left for easy math
        scene.addWorldObject(this.hpBarBG)
        scene.addWorldObject(this.hpBar)
    }

    updateShadow() {
        if (this.shadow != undefined) {
            const shadowScale = this.heldAppearance ? GameConstants.player.heldShadowScale : 1
            this.shadow.setScale(this.shadowScaleX * shadowScale, this.shadowScaleY * shadowScale)
            const shadowWidth = this.shadow.displayWidth / shadowScale
            const shadowHeight = this.shadow.displayHeight / shadowScale
            const offsetX = this.heldAppearance ? GameConstants.player.heldShadowOffset.x : 0
            const offsetY = this.heldAppearance ? GameConstants.player.heldShadowOffset.y : 0
            if (this.useBoxShadow) {
                this.shadow.x = this.x + (shadowWidth - this.displayWidth) / 2 +
                    BOX_SHADOW_CORNER_OFFSET.x + offsetX
                this.shadow.y = this.y + (this.displayHeight - shadowHeight) / 2 +
                    BOX_SHADOW_CORNER_OFFSET.y + offsetY
            } else {
                this.shadow.x = this.x + SHADOW_OFFSET.x + offsetX
                this.shadow.y = this.y + SHADOW_OFFSET.y + offsetY
            }
        }
    }

    setHeldAppearance(held: boolean) {
        if (held === this.heldAppearance) return this
        if (held && this.shadow) {
            this.shadowScaleX = this.shadow.scaleX
            this.shadowScaleY = this.shadow.scaleY
        }
        this.heldAppearance = held
        this.updateShadow()
        return this
    }

    getHitboxes(): HPImage[] {
        return [this]
    }

    barVisible(isVisible: boolean = true) {
        this.hpBarBG.setVisible(isVisible)
        this.hpBar.setVisible(isVisible)
    }

    override setVisible(value: boolean) {
        super.setVisible(value)
        this.shadow?.setVisible(value)
        return this
    }

    override destroy() {
        this.hpBar.destroy()
        this.hpBarBG.destroy()
        this.shadow?.destroy()
        super.destroy()
    }

    
    canShoot(): boolean { return this.scene.mainStats.getGas() >= LASER_ENERGY_USE }
    shootLaser(): number {
        if (this.canShoot()) {
            this.scene.mainStats.drainGas(LASER_ENERGY_USE)
            return LASER_ENERGY_USE
        }return 0
    }

    /** Displays the sprite's health bar for exactly one second*/
    showHPOnlyNow(ms:number = HP_BAR_DISPLAY_TIME_MS) {
        this.hpBar.setSize(HP_FG_WIDTH * (this.hp/STARTING_HEALTH), HP_FG_HEIGHT)
        this.barVisible()
        this.hpDispTimer?.remove(false)
        this.hpDispTimer = this.scene.time.delayedCall(ms, () => {
            this.hpDispTimer = null
            this.barVisible(false)
        })
    }
    getPosition() {
        const center = this.getCenter()
        return xy(center.x, center.y)
    }
    getHP() {
        return this.hp
    }

    takeDamage(damageAmount: number) {
        if(!this.visible) {
            return
        }
        this.hp = Math.max(0,this.hp - damageAmount)
        if (this.isDead()) {
            this.onDeath()
        } else {   
            this.showHPOnlyNow()
        }
    }
    protected onDeath() {
        this.respawn()
        this.randomTeleport()
    }
    isDead() {
        return (this.hp <= 0)
    }

    respawn() {
        this.setVisible(true)
        this.hp = STARTING_HEALTH
    }
    randomTeleport(bounds: number = TELEPORT_RANGE) {
        let x = Math.random() * bounds
        let y = Math.random() * bounds
        this.setPosition(x, y)
    }

    override setVelocity(x:number, y:number | undefined) {
        super.setVelocity(x,y)
        if (y == undefined) y = x
        for (const bar of [this.hpBarBG, this.hpBar]) {
            let body = bar.body as Phaser.Physics.Arcade.Body
            body?.setVelocity(x,y)
        }
        this.updateShadow()
        this.updateHPBar()
        return this
    }
    override setPosition(x:number, y:number) {
        super.setPosition(x,y)
        this.updateShadow()
        this.updateHPBar()
        return this
    }

    override setRotation(radians: number) {
        super.setRotation(radians)
        this.shadow?.setRotation(radians)
        return this
    }

    updateHPBar() {
        this.hpBarBG?.setPosition(this.x, this.y-HP_Y_OFFSET)
        this.hpBar?.setPosition(this.x-HP_X_OFFSET, this.y-HP_Y_OFFSET-HP_HALF_HEIGHT)
    }

    override setScale(scale: number) {
        super.setScale(scale)
        this.shadowScaleX = scale
        this.shadowScaleY = scale
        this.shadow?.setScale(scale)
        this.updateShadow()
        return this
    }

    public aim(target: XY) {
        // do nothing
    }

    setAnimatedTexture(asset: string, animateFrame: boolean = false) {
        if (animateFrame) {
            this.isFrameOne = !this.isFrameOne
        }
        if (isAnimatedImageAsset(asset)) {
            if (this.isFrameOne) {
                asset += F0 
            } else {
                asset += F1
            }
        } 
        this.setTexture(asset)
    }
    
    override setTexture(key: string) {
        super.setTexture(key)
        if (!this.useBoxShadow) this.shadow?.setTexture(key)
        this.updateShadow()
        return this
    }
}