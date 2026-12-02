/// <reference types="vite/client" />
// "npx vite" to run this. Vite starts with index.html

import * as Phaser from 'phaser'
import MainStats from "./player/MainStats"
import Player from "./player/Player"
import PlayerBase from "./player/PlayerBase"
import GUI from "./gui/gui"
import HPImage from './main/HPImage'
import GameConstants, { WINDOW, LASER_TEST_MS, FRAME_TIME_MS, GAME_SPEED, MINING_RATE_MS, GAS_MINE_RATE, STONE_MINE_RATE, BLOCK_DEPTH, TELEPORT_RANGE, SANDBOX_GAME_SPEEDS } from './main/constants'
import IGameFighter from './bots/contracts/IGameFighter'
import { XY, xy } from './main/XY'
import LaserShot from './bots/LaserShot'
import Controls from './player/Controls'
import ModularRobots from './bots/ModularRobots'
import ModularRobot from './bots/ModularRobot'
import RobotCache from './main/RobotCache'
import PublicChat from './main/PublicChat'
import ResourceDrop from './main/ResourceDrop'
import MyColors from './main/MyColors'
import { audioAssetUrl, loadAssets } from './main/AssetLoader'
import {
    grabFreeBlockAtPointer,
    summonFactoryBlock,
    weldAtPointer,
    weldDroppedBlock
} from './main/RobotInteractions'
import type ModularBlock from './bots/parts-and-blocks/ModularBlock'
import { createGroundRocks, damagePlayerOnGroundRocks } from './main/GroundRocks'
import { randomizeGroundTiles } from './main/GroundTiles'
import MainMenu from './main/MainMenu'
import PauseMenu from './main/PauseMenu'
import QuotaMenu from './main/QuotaMenu'
import MineralDeposit from './main/MineralDeposit'
import { randomMineralPosition, startingPositions } from './main/WorldLayout'

document.body.style.backgroundColor = MyColors.toCssHex(MyColors.black)

const DEBUG_MODE = import.meta.env.DEV && import.meta.env.VITE_GAME_DEBUG === "true"

export default class MainScene extends Phaser.Scene {
    player!: Player
    private ground!: Phaser.GameObjects.TileSprite
    private groundRocks!: Phaser.Physics.Arcade.StaticGroup
    robots!: ModularRobots
    lasers: LaserShot[] = []
    playerBase!: PlayerBase
    mineSites: HPImage[] = []
    mainStats!: MainStats
    readonly chat = new PublicChat()
    readonly resourceDrops: ResourceDrop[] = []
    GUI!: GUI
    uiCamera!: Phaser.Cameras.Scene2D.Camera
    worldLayer!: Phaser.GameObjects.Layer
    robotVisualLayer!: Phaser.GameObjects.Layer
    private playerCollisionBodies = new Map<Phaser.Physics.Arcade.Body, boolean>()

    private controls!: Controls
    typing = false
    paused = false
    isSandbox = false
    gameSpeed: typeof SANDBOX_GAME_SPEEDS[number] = 1

    animateScene = false
    prevFrameTime: number = 0
    private gameElapsedMs = 0
    private prevShotTime: number = 0
    private robotCache!: RobotCache
    private lastRobotSave = 0
    private loadingText!: Phaser.GameObjects.Text

    laserSound!: HTMLAudioElement
    painSound!: HTMLAudioElement
    drillSound!: Phaser.Sound.BaseSound
    walkSound!: Phaser.Sound.BaseSound
    robotMoveSound!: Phaser.Sound.BaseSound

    constructor() {
        super('MainScene')
    }

    preload() {
        this.loadingText = this.add.text(WINDOW.x / 2, WINDOW.y / 2, "Loading... 0%", {
            fontFamily: "monospace",
            fontSize: "22px",
            color: MyColors.toCssHex(MyColors.white)
        }).setOrigin(0.5)
        this.load.on("progress", (progress: number) => {
            this.loadingText.setText(`Loading... ${Math.round(progress * 100)}%`)
        })
        const baseUrl = import.meta.env.BASE_URL
        loadAssets(this.load, baseUrl)
        this.painSound = new Audio(audioAssetUrl(baseUrl, "pain"))
    }
    
    create(data: { sandbox?: boolean } = {}) {
        this.isSandbox = data.sandbox === true
        this.gameSpeed = 1
        this.physics.world.timeScale = 1
        this.time.timeScale = 1
        this.gameElapsedMs = 0
        this.paused = false
        this.typing = false
        this.lasers = []
        this.mineSites = []
        this.resourceDrops.length = 0
        this.playerCollisionBodies.clear()
        this.prevFrameTime = 0
        this.prevShotTime = 0
        this.lastRobotSave = 0
        this.loadingText.destroy()
        const movementControls = document.getElementById("movement-controls")
        if (movementControls) movementControls.hidden = false
        this.drillSound = this.sound.add("drilling", {
            loop: true,
            volume: GameConstants.audio.drillingVolume
        })
        this.walkSound = this.sound.add("walking", { loop: true })
        this.robotMoveSound = this.sound.add("robotMove", {
            loop: true,
            volume: GameConstants.audio.robotMoveVolume
        })
        this.input.setTopOnly(true)
        /// CAMERA ///
        const camera = this.cameras.main
        camera.setZoom(GameConstants.game.initialCameraZoom)
        const zoomSpeed = GameConstants.game.cameraZoomSpeed

        this.input.on('wheel', (
            pointer: Phaser.Input.Pointer,
            _gameObjects: Phaser.GameObjects.GameObject[], 
            _deltaX: number, 
            deltaY: number
            ) => {
            if (this.GUI.isPointerOverChat(pointer.x, pointer.y)) return

            let newZoom = camera.zoom - deltaY * zoomSpeed
            newZoom = Phaser.Math.Clamp(
                newZoom,
                GameConstants.game.minCameraZoom,
                GameConstants.game.maxCameraZoom
            )

            camera.setZoom(newZoom)
        })

        /// UI CAMERA /// : is unmoving
        this.uiCamera = this.cameras.add(0,0,WINDOW.x, WINDOW.y)
        this.uiCamera.setZoom(GameConstants.game.uiCameraZoom)
        if (this.physics.world.debugGraphic != undefined)
        this.uiCamera.ignore(this.physics.world.debugGraphic) // no hitboxes double-rendered
        this.worldLayer = this.add.layer()
        this.uiCamera.ignore(this.worldLayer)
        this.robotVisualLayer = this.add.layer().setDepth(BLOCK_DEPTH + 1)
        this.worldLayer.add(this.robotVisualLayer)
        this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, () => {
            for (const [body, immovable] of this.playerCollisionBodies) body.setImmovable(immovable)
            this.playerCollisionBodies.clear()
        })

        /// GUI and Stats ///
        this.mainStats = new MainStats(
            GameConstants.game.initialResourceAmount,
            GameConstants.game.initialResourceAmount,
            () => this.cancelAction(),
            this.isSandbox
        )
        this.GUI = new GUI(this, this.mainStats)
        camera.ignore(this.GUI.getUILayer())

        this.createGround()

        const start = startingPositions(
            this.ground.getBounds(), DEBUG_MODE, this.textures.get("structure-base").get().height, this.isSandbox
        )
        this.createPlayer(start.player.x, start.player.y)
        const clearAreas = [start.base, start.player]
        if (DEBUG_MODE) clearAreas.push(xy(GameConstants.game.initialOreX, GameConstants.game.initialOreY))
        this.groundRocks = createGroundRocks(this, this.ground, clearAreas)

        this.createBase(start.base.x, start.base.y)

        this.robots = new ModularRobots(this)

        /// Player Firing Laser
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.controls.onNonButtonClick(pointer)
        })
        
        for (let i = 0; i < start.mineralCount; i++) {
            this.createOre(DEBUG_MODE)
        }
        this.robotCache = new RobotCache(this, () => this.GUI.showSaveWarning())
        const loadedSave = !this.isSandbox && this.robotCache.load()
        if (!loadedSave && start.starterRobot) this.robots.debug_createRobot()
        const saveRobots = () => this.robotCache.save()
        const saveWhenHidden = () => {
            if (document.visibilityState === "hidden") saveRobots()
        }
        if (!this.isSandbox) {
            window.addEventListener("pagehide", saveRobots)
            document.addEventListener("visibilitychange", saveWhenHidden)
        }
        this.events.once("shutdown", () => {
            this.drillSound.stop()
            this.walkSound.stop()
            this.robotMoveSound.stop()
            if (!this.isSandbox) saveRobots()
            window.removeEventListener("pagehide", saveRobots)
            document.removeEventListener("visibilitychange", saveWhenHidden)
        })
        
        this.controls = new Controls(this, this.player)
        const resumeGame = () => {
            this.paused = false
            this.GUI.setPaused(false)
            if (movementControls) movementControls.hidden = false
            for (const sound of [this.drillSound, this.walkSound, this.robotMoveSound]) sound.resume()
        }
        this.events.on("resume", resumeGame)
        this.events.once("shutdown", () => this.events.off("resume", resumeGame))
        if (!loadedSave && !this.isSandbox) this.GUI.selectToolbarItem(3)
    }

    pauseGame(menu: "PauseMenu" | "QuotaMenu" = "PauseMenu") {
        if (this.paused) return
        this.paused = true
        this.GUI.setPaused(true)
        const movementControls = document.getElementById("movement-controls")
        if (movementControls) movementControls.hidden = true
        this.input.keyboard?.resetKeys()
        for (const sound of [this.drillSound, this.walkSound, this.robotMoveSound]) sound.pause()
        this.scene.launch(menu, { sandbox: this.isSandbox })
        this.scene.pause()
    }

    setGameSpeed(speed: typeof SANDBOX_GAME_SPEEDS[number]) {
        if (!this.isSandbox) return
        this.gameSpeed = speed
        this.physics.world.timeScale = 1 / speed
        this.time.timeScale = speed
    }

    addWorldObject(object: Phaser.GameObjects.GameObject) {
        if (!this.worldLayer.list.includes(object)) this.worldLayer.add(object)
    }

    cancelAction() {
        if (!this.sound.get("cancelled")?.isPlaying) this.sound.play("cancelled")
    }

    isPlayerMoving() {
        return this.controls?.isMoving() ?? false
    }

    preventPlayerPush(body: Phaser.Physics.Arcade.Body) {
        if (!this.playerCollisionBodies.has(body)) this.playerCollisionBodies.set(body, body.immovable)
        body.setImmovable(true)
    }

    restorePlayerCollision(body: Phaser.Physics.Arcade.Body) {
        const immovable = this.playerCollisionBodies.get(body)
        if (immovable === undefined) return
        body.setImmovable(immovable)
        this.playerCollisionBodies.delete(body)
    }

    createGround() {
        const worldSize = 5000 * (this.isSandbox ? GameConstants.game.sandboxWorldScale : 1)
        this.ground = this.add.tileSprite(
            0, 600, worldSize, worldSize, 'tile-ground'
        )
        this.ground.setDepth(-100)
        this.addWorldObject(this.ground)
        randomizeGroundTiles(this, this.ground)
    }

    createOre(debug = false) {
        const ore: MineralDeposit = new MineralDeposit(this, GameConstants.game.initialOreX, GameConstants.game.initialOreY, () =>
            debug
                ? xy(Math.random() * TELEPORT_RANGE, Math.random() * TELEPORT_RANGE)
                : randomMineralPosition(this.ground.getBounds(), ore.displayWidth, ore.displayHeight)
        ).setImmovable(true)
        if (!debug) ore.randomTeleport()
        this.mineSites.push(ore)
        
        this.physics.add.collider(this.player, ore, () => {
            ore.isOverlapped = true;
        })
    }

    getNearestMineSite(position: XY, range = Infinity): HPImage | null {
        let nearest: HPImage | null = null
        let distance = range
        for (const site of this.mineSites) {
            if (!site.active || !site.visible || !site.body?.enable || site.isDead()) continue
            const nextDistance = Phaser.Math.Distance.Between(position.x, position.y, site.x, site.y)
            if (nextDistance <= distance) {
                nearest = site
                distance = nextDistance
            }
        }
        return nearest
    }

    createPlayer(x: number, y: number) {
        this.player = new Player(
            this,
            x,
            y,
            'player/down-f0'
        )
    }

    createBase(x:number, y:number) {
        this.playerBase = new PlayerBase(this, x, y)
    }
    
    update(time: number, delta: number) {
        if(time > this.prevShotTime + LASER_TEST_MS) {
            this.prevShotTime = time
        }

        const scaledDelta = delta * this.gameSpeed
        this.gameElapsedMs += scaledDelta
        if(this.gameElapsedMs > this.prevFrameTime + FRAME_TIME_MS) {
            this.animateScene = true
            this.prevFrameTime = this.gameElapsedMs
        }
        
        const playerWalking = this.controls.updateMovement(GAME_SPEED)
        this.player.updateDepth()
        if (!this.isSandbox) damagePlayerOnGroundRocks(this, this.groundRocks, playerWalking, scaledDelta)
        if (DEBUG_MODE && this.controls.spaceJustDown()) {
            this.debug_shootAllLasers()
        }

        this.updateLasers(scaledDelta)
        this.updateMiningSites(scaledDelta)
        this.GUI.updateBaseMonitor()
        this.GUI.update()
        this.mainStats.deltaDrainGas(scaledDelta)
        this.updateResourceDrops(scaledDelta)
        this.updateRobots(time, scaledDelta)
        this.controls.updateGrabbedBlock()
        this.animateScene = false
    }

    private updateLasers(delta: number) {
        for (const laser of this.lasers) {
            laser.update(delta)
        }
        this.lasers = this.lasers.filter(laser => !laser.dead)
    }

    private updateMiningSites(delta: number) {
        for (const site of this.mineSites) {
            if (!site.isOverlapped) continue
            if (site.isDead()) {
                site.randomTeleport()
                site.respawn()
            } else {
                const minedAmount = (MINING_RATE_MS * delta)/1000
                this.mainStats.incCosmorite(minedAmount * GAS_MINE_RATE)
                this.mainStats.incLunestone(minedAmount * STONE_MINE_RATE)
                site.takeDamage(minedAmount/10)
            }
            site.isOverlapped = false
        }
    }

    private updateResourceDrops(delta: number) {
        this.resourceDrops.splice(0, this.resourceDrops.length, ...this.resourceDrops.filter(drop =>
            drop.update(delta, this.player, (texture, amount) => {
                if (texture === "icon-cosmorite") this.mainStats.incCosmorite(amount)
                else this.mainStats.incLunestone(amount)
            })
        ))
    }

    private updateRobots(time: number, delta: number) {
        for(const robot of this.robots) {
            robot.update(delta)
            robot.aim(this.player.getPosition())
        }
        this.robots.connectWeldingBlocks()
        this.robots.connectFreshBlocks()
        this.robots.updateMovementSound()
        if (time - this.lastRobotSave >= GameConstants.game.robotSaveIntervalMs) {
            this.lastRobotSave = time
            this.robotCache.save()
        }

        const isAnyRobotDrilling = this.robots.robots.some(robot => robot.isDrilling)
        if (isAnyRobotDrilling && !this.drillSound.isPlaying) {
            this.drillSound.play()
        } else if (!isAnyRobotDrilling && this.drillSound.isPlaying) {
            this.drillSound.stop()
        }
    }

    public async debug_shootAllLasers() {
        for (const robot of this.robots) {
            if (robot.canShoot()) {
                this.shootAtObject(robot, this.player)
            }
        }
    }

    public async shootAtObject(shooter: IGameFighter, target: IGameFighter) {
        shooter.aim(target.getPosition())
        const energyCost = shooter.shootLaser()
        if (energyCost > 0) {
            if (shooter instanceof ModularRobot) {
                for (const gun of shooter.guns) {
                    new LaserShot(this, shooter, [target], undefined, gun.image.getPosition())
                }
            } else {
                new LaserShot(this, shooter, [target])
            }
        }
    }

    public async shootAtMousePosition(shooter: IGameFighter, pointer: Phaser.Input.Pointer) {
        this.shootAtPosition(shooter, xy(pointer.worldX, pointer.worldY))
    }

    public async shootAtPosition(shooter: IGameFighter, targetPosition: XY) {
        const energyCost = shooter.shootLaser()
        if (energyCost > 0) {
            new LaserShot(this, shooter, this.robots.robots, targetPosition)
        } else this.cancelAction()
    }

    public async weldAtMousePosition(sourceImage: HPImage, pointer: Phaser.Input.Pointer) {
        weldAtPointer(this, sourceImage, pointer)
    }

    public grabFreeBlockAtPointer(sourceImage: HPImage, pointer: Phaser.Input.Pointer) {
        return grabFreeBlockAtPointer(this, sourceImage, pointer)
    }

    public weldDroppedBlock(block: ModularBlock) {
        return weldDroppedBlock(this, block)
    }

    public debug_summonBlock(sourceImage: HPImage, pointer: Phaser.Input.Pointer) {
        summonFactoryBlock(this, sourceImage, pointer)
    }
}

const config: Phaser.Types.Core.GameConfig = {
    parent: "game",
    type: Phaser.AUTO,
    width: WINDOW.x,
    height: WINDOW.y,
    backgroundColor: MyColors.gameBackground,
    fps: {
        target: 60,
        forceSetTimeOut: true
    },
    physics: {
        default: "arcade",
        arcade: {
            fps: 60,
            debug: false //show hitboxes
        }
    },
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    scene: [MainMenu, MainScene, PauseMenu, QuotaMenu]
}

new Phaser.Game(config)
