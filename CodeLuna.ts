/// <reference types="vite/client" />
// "npx vite" to run this. Vite starts with index.html

import * as Phaser from 'phaser'
import MainStats from "./player/MainStats"
import Player from "./player/Player"
import PlayerBase from "./player/PlayerBase"
import GUI from "./gui/gui"
import HPImage from './main/HPImage'
import GameConstants, {
    WINDOW, LASER_TEST_MS, FRAME_TIME_MS, GAME_SPEED, MINING_RATE_MS, GAS_MINE_RATE,
    STONE_MINE_RATE, BLOCK_DEPTH, BLOCK_RES, TELEPORT_RANGE, SANDBOX_GAME_SPEEDS,
    CAMERA_SCAN_RADIUS, CAMERA_FOLLOW_LERP
} from './main/constants'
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
import { loadAssets } from './main/AssetLoader'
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
import SettingsMenu from './main/SettingsMenu'
import PauseMenu from './main/PauseMenu'
import QuotaMenu from './main/QuotaMenu'
import MineralDeposit from './main/MineralDeposit'
import Meteorite from './main/Meteorite'
import {
    meteoriteMinimumCenterDistance,
    randomMineralPosition,
    startingPositions
} from './main/WorldLayout'
import { clampPointToCircle, type CircularWorldBounds } from './main/WorldBoundary'
import { shouldAttemptSpatialSound, spatialSoundVolume } from './main/SpatialAudio'
import { moonOverlayAlpha } from './main/MoonOverlay'
import {
    cameraFollowOffset,
    isOutsideWorldCircle,
    staticScreenToObjectPosition,
    transitionCameraToFollowTarget,
    worldToStaticScreenPosition
} from './main/CameraBehavior'
import { ImageAssets, SoundAssets, type SoundAssetKey } from './main/AssetManifest'
import type { ResourceDropTexture } from './main/ResourceDrop'
import ScannedObject, { objectsWithinRadius } from './main/ScannedObject'
import { createEnemyRobot, type EnemyRobotKind } from './bots/enemy-code/robot-creations'
import { getEnemyShotTargets, RobotTeams } from './main/RobotTeam'
import { nearbyEnemyHintKinds, triggerHint, type NearbyEnemyHintKind } from './main/Hints'
import { createSmokeBurst } from './main/SmokeEffect'

document.body.style.backgroundColor = MyColors.toCssHex(MyColors.black)

const DEBUG_MODE = import.meta.env.DEV && import.meta.env.VITE_GAME_DEBUG === "true"

type SpaceLayerObject = Phaser.GameObjects.Arc | Phaser.GameObjects.Image

export default class MainScene extends Phaser.Scene {
    player!: Player
    private ground!: Phaser.GameObjects.TileSprite
    private moonOverlay!: Phaser.GameObjects.Image
    private groundRocks!: Phaser.Physics.Arcade.StaticGroup
    robots!: ModularRobots
    lasers: LaserShot[] = []
    playerBase!: PlayerBase
    mineSites: HPImage[] = []
    private meteorites: Meteorite[] = []
    private shownEnemyHintKinds = new Set<NearbyEnemyHintKind>()
    mainStats!: MainStats
    readonly chat = new PublicChat()
    readonly resourceDrops: ResourceDrop[] = []
    GUI!: GUI
    uiCamera!: Phaser.Cameras.Scene2D.Camera
    worldLayer!: Phaser.GameObjects.Layer
    staticLayer!: Phaser.GameObjects.Layer
    private spaceLayer!: Phaser.GameObjects.Layer
    robotVisualLayer!: Phaser.GameObjects.Layer
    private staticSpaceObjects: {
        object: SpaceLayerObject
        screenPosition: XY
        scaleX: number
        scaleY: number
    }[] = []
    private cameraFollowOffset = xy()
    private playerCollisionBodies = new Map<Phaser.Physics.Arcade.Body, boolean>()

    private controls!: Controls
    typing = false
    paused = false
    isSandbox = false
    isIntro = false
    private introWalking = false
    gameSpeed: typeof SANDBOX_GAME_SPEEDS[number] = 1

    animateScene = false
    prevFrameTime: number = 0
    private gameElapsedMs = 0
    private prevShotTime: number = 0
    private robotCache!: RobotCache
    worldCircle!: CircularWorldBounds
    private lastRobotSave = 0
    private loadingText!: Phaser.GameObjects.Text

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
    }
    
    create(data: { sandbox?: boolean } = {}) {
        this.isSandbox = data.sandbox === true
        this.isIntro = false
        this.introWalking = false
        this.input.enabled = true
        this.gameSpeed = 1
        this.physics.world.timeScale = 1
        this.time.timeScale = 1
        this.gameElapsedMs = 0
        this.paused = false
        this.typing = false
        this.lasers = []
        this.meteorites = []
        this.shownEnemyHintKinds.clear()
        this.mineSites = []
        this.resourceDrops.length = 0
        this.playerCollisionBodies.clear()
        this.staticSpaceObjects = []
        this.cameraFollowOffset = xy()
        this.prevFrameTime = 0
        this.prevShotTime = 0
        this.lastRobotSave = 0
        this.loadingText.destroy()
        const movementControls = document.getElementById("movement-controls")
        if (movementControls) movementControls.hidden = false
        this.drillSound = this.sound.add(SoundAssets.drilling, {
            loop: true,
            volume: GameConstants.audio.drillingVolume
        })
        this.walkSound = this.sound.add(SoundAssets.walking, { loop: true })
        this.robotMoveSound = this.sound.add(SoundAssets.robotMove, {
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
            if (this.isIntro) return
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
        this.spaceLayer = this.add.layer().setDepth(-102)
        this.staticLayer = this.add.layer().setDepth(Number.MAX_SAFE_INTEGER)
        this.uiCamera.ignore([this.worldLayer, this.spaceLayer])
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
        const uiLayer = this.GUI.getUILayer().setDepth(1)
        this.staticLayer.add(uiLayer)
        camera.ignore(uiLayer)

        this.createGround()

        const start = startingPositions(
            this.ground.getBounds(), DEBUG_MODE,
            this.textures.get(ImageAssets.misc.structureBase.key).get().height, this.isSandbox
        )
        this.createPlayer(start.player.x, start.player.y)
        this.createSpaceStars(start.player)
        this.createEarthOnMap(start.player)
        this.updateStaticSpaceObjects()
        const clearAreas = [start.base, start.player]
        if (DEBUG_MODE) clearAreas.push(xy(GameConstants.game.initialOreX, GameConstants.game.initialOreY))
        this.groundRocks = createGroundRocks(this, this.ground, clearAreas, this.worldCircle)

        this.createBase(start.base.x, start.base.y)

        this.robots = new ModularRobots(this)
        this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.enforceWorldBoundary, this)
        this.events.once("shutdown", () =>
            this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.enforceWorldBoundary, this)
        )

        /// Player Firing Laser
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.controls.onNonButtonClick(pointer)
        })
        
        const startingSitePosition = !this.isSandbox
            ? xy(start.base.x + GameConstants.game.startingMineOffsetX, start.base.y)
            : undefined
        for (let i = 0; i < start.mineralCount; i++) {
            this.createOre(DEBUG_MODE, i === 0 ? startingSitePosition : undefined)
        }
        this.robotCache = new RobotCache(
            this,
            () => this.GUI.showSaveWarning(),
            this.isSandbox ? GameConstants.persistence.sandboxStorageKey : GameConstants.persistence.storageKey
        )
        const loadedSave = this.robotCache.load()
        if (!loadedSave && startingSitePosition) {
            for (const site of this.mineSites) {
                this.startMeteoriteLanding(site, xy(site.x, site.y))
            }
        }
        if (!loadedSave) this.robots.createTutorialRobot(
            start.base.x + GameConstants.game.tutorialRobotOffsetX,
            start.base.y
        )
        if (!this.isSandbox) {
            const existingEnemyCount = this.robots.robots.filter(
                robot => robot.team === RobotTeams.enemy
            ).length
            this.createNormalEnemyRoster(existingEnemyCount)
        }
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
        if (!loadedSave && !this.isSandbox) this.startNewGameIntro()
    }

    private startNewGameIntro() {
        this.isIntro = true
        this.GUI.isSuppressed = true
        this.GUI.setPaused(true)
        this.player.setVisible(false)
        this.controls.clearInput()
        this.controls.setMobileControlsDisabled(true)
        this.input.enabled = false
        this.player.setVelocity(0, 0)

        const camera = this.cameras.main
        this.cameraFollowOffset = xy()
        camera.stopFollow()
        camera.setFollowOffset(0, 0)
        camera.centerOn(this.player.x, this.player.y)
        camera.setZoom(GameConstants.game.minCameraZoom)
        this.time.delayedCall(GameConstants.game.introMoonViewDurationMs, () => {
            camera.zoomTo(
                GameConstants.game.initialCameraZoom,
                GameConstants.game.introZoomDurationMs,
                "Sine.easeInOut"
            )
        })
        this.time.delayedCall(
            GameConstants.game.introMoonViewDurationMs +
                GameConstants.game.introZoomDurationMs,
            () => {
                this.time.delayedCall(GameConstants.game.introBasePauseDurationMs, () => {
                    this.introWalking = true
                    this.player.setVisible(true)
                    this.walkSound.play()
                    this.time.delayedCall(GameConstants.game.introWalkOutDurationMs, () => {
                        this.introWalking = false
                        this.player.setVelocity(0, 0)
                        this.walkSound.stop()
                        this.time.delayedCall(
                            GameConstants.game.introExitPauseDurationMs,
                            () => this.finishNewGameIntro()
                        )
                    })
                })
            })
    }

    private finishNewGameIntro() {
        this.player.setVelocity(0, 0)
        this.player.setVisible(true)
        this.controls.clearInput()
        this.controls.setMobileControlsDisabled(false)
        this.isIntro = false
        this.cameraFollowOffset = xy()
        this.cameras.main.setFollowOffset(0, 0)
        transitionCameraToFollowTarget(
            this.cameras.main,
            xy(this.player.x, this.player.y),
            GameConstants.game.introCameraPanDurationMs,
            () => this.cameras.main.startFollow(
                this.player, false, CAMERA_FOLLOW_LERP, CAMERA_FOLLOW_LERP
            )
        )
        this.GUI.isSuppressed = false
        this.GUI.setPaused(false)
        this.GUI.selectToolbarItem(3)
        this.input.enabled = true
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
        if (object instanceof Phaser.GameObjects.Image &&
            object.texture.key !== ImageAssets.misc.moon.key &&
            object.texture.key !== ImageAssets.misc.earth.key &&
            object.texture.key !== "moon-overlay") {
            object.texture.setFilter(Phaser.Textures.FilterMode.NEAREST)
        }
        if (!this.worldLayer.list.includes(object)) this.worldLayer.add(object)
    }

    addResourceDrop(x: number, y: number, texture: ResourceDropTexture, amount: number) {
        this.resourceDrops.push(new ResourceDrop(this, x, y, texture, amount))
    }

    cancelAction() {
        if (!this.sound.get(SoundAssets.cancelled)?.isPlaying) {
            this.playSpatialSound(SoundAssets.cancelled, this.player.getPosition())
        }
    }

    isPlayerMoving() {
        return this.controls?.isMoving() ?? false
    }

    cancelPlayerMovement() {
        this.controls.requireMovementRelease()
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
            0, 600, worldSize, worldSize, ImageAssets.misc.tileGround.key
        )
        this.ground.setDepth(-100)
        this.addWorldObject(this.ground)
        const bounds = this.ground.getBounds()
        const centerX = (bounds.left + bounds.right) / 2
        const centerY = (bounds.top + bounds.bottom) / 2
        const radius = worldSize / 2
        this.worldCircle = { x: centerX, y: centerY, radius: radius - GameConstants.world.borderWidth }
        const boundary = this.add.circle(centerX, centerY, radius, MyColors.black)
            .setDepth(this.ground.depth - 1)
        this.addWorldObject(boundary)
        randomizeGroundTiles(this, this.ground, this.worldCircle)
        this.ground.setVisible(false)
        const moonTextureKey = "moon-overlay"
        const moonTexture = this.textures.createCanvas(moonTextureKey, 256, 256)
        if (!moonTexture) throw new Error("Could not create the moon overlay texture")
        const moonContext = moonTexture.getContext()
        moonContext.beginPath()
        moonContext.arc(128, 125, 96, 0, Math.PI * 2)
        moonContext.clip()
        const moonSource = this.textures.get(ImageAssets.misc.moon.key).getSourceImage()
        if (!(moonSource instanceof HTMLImageElement || moonSource instanceof HTMLCanvasElement)) {
            throw new Error("The moon texture is not a drawable image")
        }
        moonContext.drawImage(moonSource, 0, 0)
        moonTexture.refresh()
        this.events.once("shutdown", () => this.textures.remove(moonTextureKey))
        const moonScale = 2 * (this.worldCircle.radius + 10) / 192
        const moonY = centerY + 3 * moonScale
        const moonSize = 256 * moonScale
        const tileMoonOverlay = this.add.image(centerX, moonY, moonTextureKey)
            .setDisplaySize(moonSize, moonSize)
            .setDepth(this.ground.depth + 0.5)
            .setAlpha(0.2)
            .disableInteractive()
        this.addWorldObject(tileMoonOverlay)
        this.moonOverlay = this.add.image(
            centerX,
            moonY,
            moonTextureKey
        ).setDisplaySize(moonSize, moonSize)
            .setDepth(Number.MAX_SAFE_INTEGER)
            .setAlpha(0)
            .disableInteractive()
        this.addWorldObject(this.moonOverlay)
    }

    private createSpaceStars(cameraCenter: XY) {
        const random = new Phaser.Math.RandomDataGenerator(["code-luna-stars"])
        const zoom = GameConstants.game.minCameraZoom
        const worldCenter = worldToStaticScreenPosition(
            xy(this.worldCircle.x, this.worldCircle.y), cameraCenter, zoom, WINDOW
        )
        const worldRadius = this.worldCircle.radius * zoom
        for (let index = 0; index < 300; index++) {
            let screenPosition: XY
            let screenRadius: number
            do {
                screenPosition = xy(random.frac() * WINDOW.x, random.frac() * WINDOW.y)
                screenRadius = (4 + random.frac() * 7) * zoom
            } while (!isOutsideWorldCircle(screenPosition, worldCenter, worldRadius, screenRadius))
            const star = this.add.circle(
                screenPosition.x,
                screenPosition.y,
                screenRadius / zoom,
                MyColors.white,
                0.6 + random.frac() * 0.4
            )
            this.addSpaceLayerObject(star, screenPosition)
        }
    }

    private createEarthOnMap(cameraCenter: XY) {
        const earthSize = 480
        const distance = this.worldCircle.radius + Math.hypot(earthSize / 2, earthSize / 2) + 40
        const worldPosition = xy(
            this.worldCircle.x + distance / Math.sqrt(2),
            this.worldCircle.y - distance / Math.sqrt(2)
        )
        const zoom = GameConstants.game.minCameraZoom
        const screenPosition = worldToStaticScreenPosition(worldPosition, cameraCenter, zoom, WINDOW)
        const earth = this.add.image(
            screenPosition.x,
            screenPosition.y,
            ImageAssets.misc.earth.key
        ).setDisplaySize(earthSize, earthSize)
            .setScrollFactor(0)
            .setDepth(this.ground.depth - 0.5)
        this.addWorldObject(earth)
        this.trackStaticSpaceObject(earth, screenPosition)
    }

    private addSpaceLayerObject(
        object: SpaceLayerObject,
        screenPosition: XY
    ) {
        object.setScrollFactor(0)
        this.spaceLayer.add(object)
        this.trackStaticSpaceObject(object, screenPosition)
    }

    private trackStaticSpaceObject(object: SpaceLayerObject, screenPosition: XY) {
        this.staticSpaceObjects.push({
            object,
            screenPosition,
            scaleX: object.scaleX,
            scaleY: object.scaleY
        })
    }

    private updateStaticSpaceObjects() {
        const zoom = this.cameras.main.zoom
        const scale = GameConstants.game.minCameraZoom / zoom
        for (const { object, screenPosition, scaleX, scaleY } of this.staticSpaceObjects) {
            const objectPosition = staticScreenToObjectPosition(screenPosition, zoom, WINDOW)
            object.setPosition(objectPosition.x, objectPosition.y)
            object.setScale(scaleX * scale, scaleY * scale)
        }
    }

    playSpatialSound(key: SoundAssetKey, position: XY, fullVolume = 1): boolean {
        const distance = this.spatialSoundDistance(position)
        if (!shouldAttemptSpatialSound(distance)) return false
        this.sound.play(key, {
            volume: spatialSoundVolume(distance, this.cameras.main.zoom, GameConstants.game.maxCameraZoom, fullVolume)
        })
        return true
    }

    updateSpatialSound(sound: Phaser.Sound.BaseSound, position: XY, fullVolume = 1): boolean {
        const distance = this.spatialSoundDistance(position)
        if (!shouldAttemptSpatialSound(distance)) {
            if (sound.isPlaying) sound.stop()
            return false
        }
        const volume = spatialSoundVolume(
            distance, this.cameras.main.zoom, GameConstants.game.maxCameraZoom, fullVolume
        )
        if ("setVolume" in sound && typeof sound.setVolume === "function") sound.setVolume(volume)
        else if ("volume" in sound) sound.volume = volume
        return true
    }

    spatialSoundDistance(position: XY): number {
        const playerDistance = Phaser.Math.Distance.Between(
            position.x, position.y, this.player.x, this.player.y
        )
        const camera = this.cameras.main.worldView
        const cameraDistance = Phaser.Math.Distance.Between(
            position.x, position.y, camera.centerX, camera.centerY
        )
        return Math.max(playerDistance, cameraDistance)
    }

    private enforceWorldBoundary() {
        if (!this.player?.body || !this.robots) return
        this.constrainImageToWorld(this.player)
        for (const robot of this.robots) {
            const blocks = robot.blocks.filter(block => !block.isHeldByPlayer && block.image.active)
            let correction = { x: 0, y: 0 }
            let greatestCorrection = 0
            for (const block of blocks) {
                const body = block.image.body
                const extent = Math.hypot((body?.width ?? block.image.displayWidth) / 2,
                    (body?.height ?? block.image.displayHeight) / 2)
                const bounded = clampPointToCircle(
                    { x: block.image.x, y: block.image.y }, this.worldCircle, extent
                )
                const dx = bounded.x - block.image.x
                const dy = bounded.y - block.image.y
                const distance = Math.hypot(dx, dy)
                if (distance > greatestCorrection) {
                    correction = { x: dx, y: dy }
                    greatestCorrection = distance
                }
            }
            if (greatestCorrection === 0) continue
            robot.position = xy(robot.position.x + correction.x, robot.position.y + correction.y)
            for (const block of blocks) {
                block.image.setPosition(block.image.x + correction.x, block.image.y + correction.y)
                const body = block.image.body
                if (body instanceof Phaser.Physics.Arcade.Body) {
                    body.updateFromGameObject()
                    this.removeOutwardVelocity(body, block.image.x, block.image.y)
                }
            }
        }
    }

    private constrainImageToWorld(image: HPImage) {
        const body = image.body
        const extent = Math.hypot((body?.width ?? image.displayWidth) / 2,
            (body?.height ?? image.displayHeight) / 2)
        const bounded = clampPointToCircle({ x: image.x, y: image.y }, this.worldCircle, extent)
        if (bounded.x === image.x && bounded.y === image.y) return
        image.setPosition(bounded.x, bounded.y)
        if (body instanceof Phaser.Physics.Arcade.Body) {
            body.updateFromGameObject()
            this.removeOutwardVelocity(body, image.x, image.y)
        }
    }

    private removeOutwardVelocity(body: Phaser.Physics.Arcade.Body, x: number, y: number) {
        const dx = x - this.worldCircle.x
        const dy = y - this.worldCircle.y
        const length = Math.hypot(dx, dy)
        if (length === 0) return
        const nx = dx / length
        const ny = dy / length
        const outwardSpeed = body.velocity.x * nx + body.velocity.y * ny
        if (outwardSpeed > 0) {
            body.velocity.set(body.velocity.x - outwardSpeed * nx, body.velocity.y - outwardSpeed * ny)
        }
    }

    createOre(debug = false, initialPosition?: XY) {
        const minimumCenterDistance = meteoriteMinimumCenterDistance(this.mineSites.length)
        const ore: MineralDeposit = new MineralDeposit(this, GameConstants.game.initialOreX, GameConstants.game.initialOreY, () =>
            debug
                ? xy(Math.random() * TELEPORT_RANGE, Math.random() * TELEPORT_RANGE)
                : randomMineralPosition(
                    this.ground.getBounds(),
                    ore.displayWidth,
                    ore.displayHeight,
                    this.worldCircle,
                    minimumCenterDistance
                )
        ).setImmovable(true)
        if (initialPosition) {
            ore.setPosition(initialPosition.x, initialPosition.y)
        }
        else if (!debug) ore.randomTeleport()
        this.mineSites.push(ore)
        
        this.physics.add.collider(this.player, ore, () => {
            ore.isOverlapped = true;
        })
    }

    private startMeteoriteLanding(site: HPImage, landing: XY) {
        const angle = GameConstants.game.meteoriteApproachAngleRadians
        const distance = this.worldCircle.radius + GameConstants.game.meteoriteOutsideWorldMargin
        const start = xy(
            landing.x - Math.cos(angle) * distance,
            landing.y - Math.sin(angle) * distance
        )
        site.setVisible(false)
        if (site.body) site.body.enable = false

        this.meteorites.push(new Meteorite(this, start, landing, () => {
            createSmokeBurst(this, landing.x, landing.y + BLOCK_RES * 2)
            site.setPosition(landing.x, landing.y)
            site.setVisible(true)
            if (site.body) {
                site.body.enable = true
                site.body.reset(landing.x, landing.y)
            }
        }))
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

    scanArea(center: XY, sourceRobot?: ModularRobot): ScannedObject[] {
        const candidates: { name: string, x: number, y: number }[] = []
        for (const robot of this.robots.robots) {
            if (robot === sourceRobot) continue
            for (const block of robot.blocks) {
                if (!block.image.active || !block.image.visible) continue
                candidates.push({
                    name: block.assetKey,
                    x: block.image.x,
                    y: block.image.y
                })
                for (const part of block.modularParts) {
                    if (!part.image.active || !part.image.visible) continue
                    candidates.push({
                        name: part.assetKey,
                        x: part.image.x,
                        y: part.image.y
                    })
                }
            }
        }
        for (const drop of this.resourceDrops) {
            if (!drop.image.active || !drop.image.visible) continue
            candidates.push({
                name: drop.image.textureKey,
                x: drop.image.x,
                y: drop.image.y
            })
        }
        for (const rock of this.groundRocks.getChildren()) {
            if (!(rock instanceof Phaser.GameObjects.Image) || !rock.active || !rock.visible) continue
            candidates.push({ name: "rocky zone", x: rock.x, y: rock.y })
        }
        if (this.playerBase.active && this.playerBase.visible) {
            candidates.push({ name: "base", x: this.playerBase.x, y: this.playerBase.y })
        }
        for (const crystal of this.mineSites) {
            if (!crystal.active || !crystal.visible || crystal.isDead()) continue
            candidates.push({ name: crystal.texture.key, x: crystal.x, y: crystal.y })
        }
        return objectsWithinRadius(center, CAMERA_SCAN_RADIUS, candidates)
    }

    private createNormalEnemyRoster(existingEnemyCount = 0) {
        const kinds: EnemyRobotKind[] = [
            "easy-stationary", "easy-stationary", "easy-stationary",
            "easy-wanderer", "easy-wanderer", "easy-wanderer",
            "easy-fighter", "easy-fighter",
            "medium-fighter"
        ]
        const radius = Math.max(BLOCK_RES * 64, this.worldCircle.radius - BLOCK_RES * 2)
        kinds.slice(existingEnemyCount).forEach((kind, index) => {
            const rosterIndex = existingEnemyCount + index
            const angle = (rosterIndex / kinds.length) * Math.PI * 2
            createEnemyRobot(
                this,
                kind,
                this.worldCircle.x + Math.cos(angle) * radius,
                this.worldCircle.y + Math.sin(angle) * radius
            )
        })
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
        this.moonOverlay.setAlpha(moonOverlayAlpha(
            this.cameras.main.zoom,
            GameConstants.game.moonOverlayFullOpacityZoom,
            GameConstants.game.moonOverlayStartZoom
        ))
        this.updateStaticSpaceObjects()
        this.gameElapsedMs += scaledDelta
        if(this.gameElapsedMs > this.prevFrameTime + FRAME_TIME_MS) {
            this.animateScene = true
            this.prevFrameTime = this.gameElapsedMs
        }
        
        const playerWalking = this.isIntro
            ? this.updateIntroMovement()
            : this.controls.updateMovement(GAME_SPEED)
        if (this.isIntro) {
            this.cameraFollowOffset = xy()
            this.cameras.main.setFollowOffset(0, 0)
        } else {
            const velocity = this.player.body?.velocity
            this.cameraFollowOffset = cameraFollowOffset(
                velocity?.x ?? 0,
                velocity?.y ?? 0,
                this.cameraFollowOffset
            )
            this.cameras.main.setFollowOffset(this.cameraFollowOffset.x, this.cameraFollowOffset.y)
        }
        this.updateSpatialSound(this.walkSound, this.player.getPosition())
        this.player.updateDepth()
        if (!this.isSandbox && !this.isIntro) {
            damagePlayerOnGroundRocks(this, this.groundRocks, playerWalking, scaledDelta)
        }
        if (DEBUG_MODE && this.controls.spaceJustDown()) {
            this.debug_shootAllLasers()
        }

        this.updateLasers(scaledDelta)
        this.updateMeteorites(scaledDelta)
        this.updateMiningSites(scaledDelta)
        this.GUI.updateBaseMonitor()
        this.GUI.update()
        this.mainStats.deltaDrainGas(scaledDelta)
        this.updateResourceDrops(scaledDelta)
        this.updateRobots(time, scaledDelta)
        this.controls.updateGrabbedBlock()
        this.animateScene = false
    }

    private updateIntroMovement() {
        if (!this.introWalking) {
            this.player.setVelocity(0, 0)
            return false
        }
        this.player.setAnimatedTexture("player/down", this.animateScene)
        this.player.setVelocity(0, GAME_SPEED)
        return true
    }

    private updateLasers(delta: number) {
        for (const laser of this.lasers) {
            laser.update(delta)
        }
        this.lasers = this.lasers.filter(laser => !laser.dead)
    }

    private updateMeteorites(delta: number) {
        this.meteorites = this.meteorites.filter(meteorite => meteorite.update(delta))
    }

    private updateMiningSites(delta: number) {
        for (const site of this.mineSites) {
            if (!site.isOverlapped) continue
            if (site.isDead()) {
                site.randomTeleport()
                site.respawn()
            } else {
                const minedAmount = (MINING_RATE_MS * delta)/1000
                this.mainStats.incGas(minedAmount * GAS_MINE_RATE)
                this.mainStats.incStone(minedAmount * STONE_MINE_RATE)
                site.takeDamage(minedAmount/10)
            }
            site.isOverlapped = false
        }
    }

    private updateResourceDrops(delta: number) {
        this.resourceDrops.splice(0, this.resourceDrops.length, ...this.resourceDrops.filter(drop =>
            drop.update(delta, this.player, (texture, amount) => {
                if (texture === ImageAssets.icons.cosmorite.key) this.mainStats.incGas(amount)
                else this.mainStats.incStone(amount)
            })
        ))
    }

    private updateRobots(time: number, delta: number) {
        for(const robot of this.robots) {
            robot.update(delta)
            robot.aim(this.player.getPosition())
        }
        this.updateNearbyEnemyHints()
        this.robots.connectWeldingBlocks()
        this.robots.connectFreshBlocks()
        this.updateRobotSounds()
        if (time - this.lastRobotSave >= GameConstants.game.robotSaveIntervalMs) {
            this.lastRobotSave = time
            this.robotCache.save()
        }

    }

    private updateNearbyEnemyHints() {
        const kinds = nearbyEnemyHintKinds(
            this.robots.robots,
            this.player.getPosition(),
            GameConstants.game.enemyHintRadius
        )
        for (const kind of kinds) {
            if (this.shownEnemyHintKinds.has(kind)) continue
            this.shownEnemyHintKinds.add(kind)
            if (kind === "mobile") {
                triggerHint(
                    this.chat,
                    "mobile-enemy-nearby",
                    "[hint] A mobile enemy robot is nearby! Be wary"
                )
            } else {
                triggerHint(
                    this.chat,
                    "immobile-enemy-nearby",
                    "[hint] An immobile enemy robot is nearby! Be cautious"
                )
            }
        }
    }

    public updateRobotSounds() {
        this.robots.updateMovementSound()
        const drillingRobot = this.robots.robots
            .filter(robot => robot.isDrilling)
            .sort((a, b) => this.spatialSoundDistance(a.getPosition()) - this.spatialSoundDistance(b.getPosition()))[0]
        if (drillingRobot && this.updateSpatialSound(
            this.drillSound, drillingRobot.getPosition(), GameConstants.audio.drillingVolume
        )) {
            if (!this.drillSound.isPlaying) this.drillSound.play()
        } else if (!drillingRobot && this.drillSound.isPlaying) {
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
            const targets = shooter instanceof ModularRobot && shooter.team === RobotTeams.enemy
                ? getEnemyShotTargets(shooter, this.robots.robots, this.player)
                : this.robots.robots
            new LaserShot(this, shooter, targets, targetPosition)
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
    scene: [MainMenu, MainScene, PauseMenu, QuotaMenu, SettingsMenu]
}

new Phaser.Game(config)
