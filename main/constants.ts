import MyColors from "./MyColors"
import { xy, XY } from "./XY"
import { ImageAssets, SoundAssets } from "./AssetManifest"

// Asset keys and animation frames
/**These names are repeated in ModularRobot, BlockDefinition, and PartDefinition,
 * so any changes to this must be made there also.  */
export const PART_DRILL_NAME = ImageAssets.parts.drill.key
export const PART_GUN_NAME = ImageAssets.parts.gun.key
export const PART_CPU_NAME = ImageAssets.parts.cpu.key
export const PART_DISH_NAME = ImageAssets.parts.receivingDish.key
export const PART_CAMERA_NAME = ImageAssets.parts.camera.key
export const PART_BATTERY_NAME = ImageAssets.parts.battery.key
export const PART_TRANSMITTER_NAME = ImageAssets.parts.radioTransmitter.key
export const PART_QR_NAME = "part/qr"
export const PART_SOLAR_NAME = ImageAssets.parts.solarPanel.key
export const PART_NULL_NAME = ImageAssets.misc.null.key
export const BLOCK_WHEEL_NAME = ImageAssets.blocks.wheel.key
export const BLOCK_TREAD_NAME = ImageAssets.blocks.tread.key
export const FACTORY_BLOCK = ImageAssets.blocks.factory.key
export const WHEEL_CHASSIS_NAME = ImageAssets.misc.wheelChassis.key
export const WELDER_PART = ImageAssets.parts.welder.key
export const GAS_ORE = ImageAssets.icons.cosmoriteOre.key

export const F0 = "-f0"
export const F1 = "-f1"

export { SoundAssets }

// World geometry and positioning
export const WINDOW = xy(800,600)
export const WINDOW_HALF = xy(WINDOW.x/2, WINDOW.y/2)
export const HIDE_POS = xy(-1000,-1000)
export const BLOCK_RES = 16
export const PIXELS_PER_METER = BLOCK_RES * 2
export const BASE_POS = xy(300,300)
export const BASE_ZONE_RADIUS = BLOCK_RES * 4
export const PLAYER_GRAB_RANGE_METERS = 2
export const TELEPORT_RANGE = 200
export const DIRECTION_OFFSETS: XY[] = [xy(0,1),xy(0,-1),xy(1,0),xy(-1,0)]

export enum Dirs {
    up = "up",
    down = "down",
    left = "left",
    right = "right"
}

// Monitor dimensions and UI spacing
export const GUI_SIZE = xy(500,300)
export const GUI_SECONDARY_SIZE = xy(120, GUI_SIZE.y)
export const GUI_MARGIN = 4
export const MONITOR_GAP = 10
export const FACTORY_GUI_PADDING = 32
export const GUI_TEXT_START = xy(
    WINDOW_HALF.x - GUI_SIZE.x/2 + GUI_MARGIN,
    WINDOW_HALF.y - GUI_SIZE.y/2 + GUI_MARGIN
)
export const TEXT_SPACING = 20
export const TOOLBOX_WIDTH = 40
export const TOOLBOX_SPACING = 8
export const TOOLBOX_OUTLINE = 3
export const CHAT_PANEL_WIDTH = 250
export const CHAT_PANEL_HEIGHT = 160
export const CHAT_PANEL_HEADER_HEIGHT = 22
export const CHAT_PANEL_COLLAPSED_HEIGHT = CHAT_PANEL_HEADER_HEIGHT
export const CHAT_PANEL_PADDING = 6
export const CHAT_PANEL_BOTTOM_MARGIN = CHAT_PANEL_PADDING
export const CHAT_PANEL_VISIBLE_LINES = 7
export const CHAT_PANEL_CHARACTERS_PER_LINE = 34
export const CHAT_PANEL_SCROLL_LINES = 3
export const RESOURCE_DROP_ATTRACT_RANGE_METERS = 5
export const RESOURCE_DROP_SPEED = 70
export const RESOURCE_DROP_LIFETIME_MS = 3 * 60 * 1000
export const CAMERA_FOLLOW_OFFSET = 50
export const CAMERA_FOLLOW_LERP = 0.025
export const HINTS_STORAGE_KEY = "code-luna-hints-v2"

// Movement and physics
export const GAME_SPEED = 8000 / 60
export const SANDBOX_GAME_SPEEDS = [0.25, 0.5, 1, 2, 5, 10] as const
export const MAX_SPEED = 80
export const DEFAULT_DRAG = 200

// Update timing and time units
export const LASER_TEST_MS = 15000
export const FRAME_TIME_MS = 100
export const HR_IN_MS = 60*60*1000
export const BLOCK_FRESHNESS_MS = 10000
export const RESOURCE_TRANSFER_INTERVAL_MS = 100

// Health and health-bar appearance
export const HP_BAR_DISPLAY_TIME_MS = 1500
export const STARTING_HEALTH = 100
export const HP_BAR_BG_COLOR = MyColors.white
export const HP_BAR_FG_COLOR = MyColors.purple
export const HP_X_OFFSET = 20
export const HP_Y_OFFSET = 20
export const HP_HALF_HEIGHT = 2
export const HP_BG_WIDTH = 42
export const HP_FG_WIDTH = 40
export const HP_BG_HEIGHT = 6
export const HP_FG_HEIGHT = 4

// Rendering layers and shadows
export const BLOCK_FRESHNESS_START_WHITENESS = 0.8
export const GUI_DEPTH =    500
export const GUI_BG_DEPTH = 490
export const HP_BAR_DEPTH = 400
export const DRILL_DEPTH =  350
export const PART_DEPTH =   300
export const BLOCK_DEPTH =  200
export const SHADOW_DEPTH = 100
export const SHADOW_OFFSET = xy(4,-2)
export const BOX_SHADOW_CORNER_OFFSET = xy(0,0)

// Energy storage and consumption
export const STARTING_GAS_PER_ITEM = 0.1
export const RESOURCE_TRANSFER_AMOUNT = 0.1
export const BATTERY_SIZE = 10
export const ENERGY_USE_MULT = 0.0001
export const ENERGY_MS_PER_WHEEL = 0.0005 
export const LASER_ENERGY_USE = 0.1
export const CAMERA_SCAN_ENERGY_USE = LASER_ENERGY_USE / 2
export const CAMERA_SCAN_RADIUS = BLOCK_RES * 15

// Laser combat
export const LASER_DAMAGE = 25
export const LASER_SPEED = 400
export const LASER_LIFE = 2

// Mining and refining
export const DRILL_TARGET_RANGE_METERS = 10
export const MINING_RATE_MS = 1
export const STONE_MINE_RATE = 0.34
export const GAS_MINE_RATE = 0.66

// Shared errors and ID generation
export const IMPLEMENTATION_ERROR = "This method should be overridden, but it wasn't."

const PUBLIC_CHAT_MAX_LINES = 50
const LAUNCH_GAS_COST = 100

export default class GameConstants {
    static readonly robotCapabilities = [
        "print", "shoot", "weld", "move", "mine", "scan", "run code", "chat"
    ] as const

    static readonly toolbar = {
        numberFontSize: 11,
        numberXOffset: 2,
        numberYOffset: 1,
        numberBackgroundRadius: 5,
        numberBackgroundDepthOffset: 1,
        numberTextDepthOffset: 2,
        iconScale: 2,
        statPrecision: 1,
        numberColor: MyColors.toCssHex(MyColors.black),
        defaultIcon: ImageAssets.misc.null.key
    }

    static readonly chat = {
        backgroundColor: MyColors.green,
        backgroundAlpha: 0.6,
        headerColor: MyColors.chatHeader,
        headerAlpha: 1,
        outlineColor: MyColors.white,
        outlineWidth: 1,
        titleFontSize: 12,
        titleBottomPadding: 2,
        toggleFontSize: 17,
        toggleBottomPadding: 4,
        expandedHeaderHeight: 18,
        messageFontSize: 12,
        messageLineSpacing: 2,
        textColor: MyColors.toCssHex(MyColors.white),
        titleColor: MyColors.toCssHex(MyColors.white)
    }

    static readonly player = {
        scale: 0.75,
        bodyWidth: 9,
        bodyHeight: 12,
        drag: 700,
        heldBlockOffset: xy(0, -4),
        heldShadowOffset: xy(4, -4),
        heldShadowScale: 0.75,
        shadowShear: 0.3,
        shadowSquash: 0.85
    }

    static readonly laser = {
        width: 2,
        height: 16,
        bodyRadius: 2,
        bodyOffsetX: -1,
        bodyOffsetY: 0,
        secondsPerMillisecond: 1000
    }

    static readonly audio = {
        drillingVolume: 0.5,
        robotMoveVolume: 0.1
    }

    static readonly world = {
        borderWidth: BLOCK_RES * 8
    }

    static readonly ground = {
        rockSeed: 5393,
        rockTileChance: 0.45,
        rockSpawnClearance: BLOCK_RES * 6,
        rockDamageChance: 0.1,
        rockDamagePerSecond: 20
    }

    static readonly handbook = {
        width: 300,
        height: 500,
        horizontalMargin: 20,
        padding: 24,
        borderWidth: 4,
        dragBarHeight: 24,
        titleFontSize: 19,
        bodyFontSize: 15,
        footerMarginTop: 12,
        buttonFontSize: 22,
        closeButtonFontSize: 18,
        pageDisabledOpacity: 0.3
    }

    static readonly game = {
        initialCameraZoom: 2,
        cameraZoomSpeed: 0.005,
        minCameraZoom: 0.1,
        maxCameraZoom: 3,
        moonOverlayStartZoom: 1,
        moonOverlayFullOpacityZoom: 0.6,
        uiCameraZoom: 1,
        introMoonViewDurationMs: 500,
        introZoomDurationMs: 4000,
        introCameraPanDurationMs: 500,
        introBasePauseDurationMs: 2000,
        introWalkOutDurationMs: 500,
        introExitPauseDurationMs: 2000,
        initialPlayerX: 400,
        initialPlayerY: 350,
        initialOreX: 500,
        initialOreY: 300,
        startingMineOffsetX: 200,
        tutorialRobotOffsetX: BLOCK_RES * 4,
        enemyHintRadius: BLOCK_RES * 20,
        meteoriteFlightDurationMs: 3000,
        meteoriteApproachAngleRadians: Math.PI / 6,
        meteoriteOutsideWorldMargin: BLOCK_RES * 2,
        meteoriteCenterExclusionRadius: 1000,
        smokeLifetimeMs: 3000,
        smokeEndScale: 1.5,
        smokeCloudOffsets: [-2, -1, 0, 1, 2],
        smokeCloudSpacingPixels: BLOCK_RES,
        mineralDepositCount: 5,
        initialResourceAmount: 10,
        sandboxWorldScale: 0.5,
        sandboxMineralDepositCount: 1,
        robotSaveIntervalMs: 1000,
        robotMovementIdleTimeoutMs: 1000,
        robotMovementIdleCheckIntervalMs: 100,
        cpuInteractionRange: 30,
        factoryInteractionRange: 30,
        missingPlayerDistance: 10000,
        publicChatMaxLines: PUBLIC_CHAT_MAX_LINES,
        gasQuota: 1000,
        launchGasCost: LAUNCH_GAS_COST,
        rocketLaunchHeightBlocks: 100,
        rocketLaunchDurationMs: 8000,
        rocketShadowLifetimeMs: 10000,
        rocketShadowTravelFactor: 0.5,
        rocketShadowAlpha: 0.3,
        rocketSmokeIntervalMs: 500,
        rocketDepthBehindBase: 1,
        miningStorageReserve: 0.05,
        chatScrollBottomThreshold: 2
    }

    static readonly robotProgram = {
        maxSourceLength: 20000,
        maxSteps: 100000,
        stepsPerUpdate: 500,
        maxCallDepth: 32,
        maxExpressionTokens: 512,
        maxNestingDepth: 32
    }

    static readonly controls = {
        toolbarItemCount: 4,
        diagonalMovementScale: 0.7,
        toolbarKeyCodes: [
            "Digit1", "Digit2", "Digit3", "Digit4",
            "Numpad1", "Numpad2", "Numpad3", "Numpad4"
        ]
    }

    static readonly prompts = {
        fontSize: 32,
        scale: 0.2,
        outlineWidth: 4,
        padding: 12
    }

    static readonly ui = {
        defaultFontSize: 16,
        compactFontSize: 12,
        buttonFontSize: 14,
        arrowFontSize: 18,
        quotaFontSize: 22,
        hudStatFontSize: 24,
        hudStatIconScale: 1.5
    }

    static readonly text = {
        robotSavingUnavailable: "Robot saving unavailable. Check browser storage.",
        robotChatTitle: "Robot Chat",
        chatCollapsedLabel: "+",
        chatExpandedLabel: "\u2212",
        storageLabel: "storage:",
        meterRangeLabel: "meter range:",
        capacityLabel: "capacity:",
        unavailableAbility: (action: string) => `✕ cannot ${action}`,
        gasQuotaLabel: "GAS QUOTA",
        launchGasLabel: "Stored gas",
        launchPayloadLabel: "Payload",
        deployRocket: (gasCost: number) => `[Deploy (costs ${gasCost})]`,
        closeMonitor: "x",
        convertRobot: "CONVERT",
        resourcePrefix: "x ",
        openMonitorPrompt: "open\n\n\nmonitor",
        openFactoryPrompt: "open\n\n\nfactory",
        factoryBlockType: "Block type",
        factoryNoBlock: "None",
        factoryNoBlockSelected: "Select a block first.",
        factoryStorage: "Storage",
        factoryParts: "Parts",
        factoryReset: "Reset",
        factoryResources: "get resources",
        factoryFromUser: "from user",
        factoryFromBot: "from bot",
        factoryPrint: "Print",
        factoryCost: "Cost:",
        gasUnit: "gas",
        stoneUnit: "stone",
        factoryPrinted: "Printed.",
        factoryOutputBlocked: "Output blocked. Clear the selected side.",
        factoryDisconnected: "Factory disconnected.",
        factoryNotEnoughResources: "Not enough resources.",
        factoryPartLimit: (limit: number) => `This block holds at most ${limit} parts.`,
        handbookNext: "Next page",
        handbookPrevious: "Previous page",
        handbookClose: "Close handbook",
        functionName: "Function name",
        functionBody: "Function body...",
        functionEditorLabel: "Robot functions",
        functionDefaultNamePrefix: "function",
        functionBodyLabel: "Function body",
        functionEditorAdd: "+ Add function",
        functionEditorStop: "Stop program",
        functionEditorRun: "Run function",
        functionEditorDelete: "Delete function",
        functionEditorToggle: "Toggle function body"
    }

    static readonly errors = {
        unexpectedCharacter: (character: string) => `Unexpected character: ${character}`,
        unexpectedToken: (token: string) => `Unexpected token: ${token}`,
        expectedToken: (token: string) => `Expected '${token}'`,
        lineError: (line: number, message: string) => `Line ${line}: ${message}`,
        invalidFunctionName: (name: string) => `Invalid or reserved function name: ${name}`,
        duplicateFunction: (name: string) => `Duplicate function: ${name}`,
        unknownFunction: (name: string) => `Unknown function: ${name}`,
        unknownVariable: (name: string) => `Unknown variable: ${name}`,
        functionArgumentCount: (name: string, count = 0) =>
            count === 0 ? `${name} takes no arguments` : `${name} expects ${count} arguments`,
        commandArgumentCount: (name: string, range: string) => `${name} expects ${range} arguments`,
        namedRequiresNumbers: (name: string) => `${name} requires finite numbers`,
        operatorRequiresNumbers: (operator: string) => `${operator} requires numbers`,
        namedRequiresBlockName: (name: string) => `${name} requires a block name`,
        expressionTooLong: "Expression is too long",
        expectedExpression: "Expected an expression",
        functionBodyTooLong: "Function body is too long",
        tooManyNestedBlocks: "Too many nested blocks",
        useSpacesForIndentation: "Use spaces for indentation",
        unexpectedIndentation: "Unexpected indentation",
        expectedIndentedBlock: "Expected an indented block",
        expectedBlockAfterElse: "Expected an indented block after else",
        unexpectedElse: "Unexpected else",
        instructionLimit: "Instruction limit exceeded",
        callDepthLimit: "Function call depth exceeded",
        waitSeconds: "wait requires a non-negative number of seconds",
        unaryNumber: "Unary arithmetic requires a number",
        divisionByZero: "Division by zero",
        invalidRobotSave: "Unrecognized robot save",
        robotSaveInvalid: "Robot state cannot be saved",
        robotChatRequiresDish: "Robot chat requires a receiving dish",
        invalidScanObjectProperty: (name: string) => `Scanned objects have no property '${name}'`,
        invalidScanResultIndex: "Scanned object index is out of range",
        lengthRequiresSequence: "len requires a string or scan results",
        robotCacheUnavailable: "Robot cache unavailable; existing data was not overwritten."
    }

    static readonly persistence = {
        storageKey: "code-luna-robots-v1",
        sandboxStorageKey: "code-luna-sandbox-robots-v1",
        version: 1 as const,
        maxPartsPerBlock: 4
    }

    static readonly handbookPages = [
        {
            title: "WELCOME TO LUNA",
            body: "Your goal is to gather gas and ship it back to Earth.\n\n" +
                "Mine deposits yourself or build programmable robots. Return resources to the player base, " +
                "then deploy gas until the quota is met.\n\n" +
                "Sandbox mode gives you unlimited player resources, one mineral site, and adjustable game speed, with no quota or player damage.\n\n" +
                "Move with WASD or the arrow keys. Select a tool from the numbered toolbar.\n\n" +
                "Click a free block within 2 meters to carry it, then click again to drop it. Dropped blocks can weld to nearby robots."
        },
        {
            title: "ROBOTS & FACTORIES",
            body: "Approach a CPU or factory and open its monitor. Factories build blocks and parts from " +
                "your resources or the robot's storage.\n\n" +
                "In a CPU monitor, add and edit functions, then press play. Programs keep running when " +
                "the monitor closes. Robots unload resources near the base."
        },
        {
            title: "ROBOT API: ACTIONS",
            apiEntries: [
                { signature: "aim(x, y)", description: "Aim the robot's weapons toward world coordinates." },
                { signature: "goHome()", description: "Set a course for the player base." },
                { signature: "goToMine()", description: "Set a course for the nearest mineral deposit." },
                { signature: "move(x, y)", description: "Move to a position relative to the robot. One meter equals one block." },
                { signature: "moveTo(x, y)", description: "Move toward absolute world coordinates." },
                { signature: "place(x, y, factoryIndex?)", description: "Build the selected block in the given direction. The optional index selects a factory; it defaults to 0." },
                { signature: "print(value)", description: "Send a value to public chat. Requires a receiving dish." },
                { signature: "scan()", description: "Scan objects within 15 blocks. Player robots need a camera and spend half a laser shot; non-player robots scan without hardware or energy." },
                { signature: "selectBlock(name)", description: "Choose the block type for the robot's factory to build." },
                { signature: "shoot(x, y)", description: "Fire at world coordinates. Requires a gun, a CPU, and stored gas." },
                { signature: "stop()", description: "Stop moving and clear the robot's movement goal." },
                { signature: "wait(seconds)", description: "Pause the program for the given number of seconds." },
                { signature: "weld()", description: "Connect nearby robot blocks when they can be joined." },
            ]
        },
        {
            title: "ROBOT API: QUERIES",
            apiEntries: [
                { signature: "canMove()", description: "Return whether the robot has wheels." },
                { signature: "canMine()", description: "Return whether the robot's drill is touching a mineral deposit." },
                { signature: "canScan()", description: "Return whether the robot has a camera and enough stored gas to scan." },
                { signature: "getGas()", description: "Return the amount of gas stored in the robot." },
                { signature: "getFreeStorage()", description: "Return the robot's remaining storage capacity." },
                { signature: "getNearestHostile()", description: "Return the nearest hostile robot within 15 blocks, preferring the player, or None." },
                { signature: "getTime()", description: "Return elapsed game time in seconds." },
                { signature: "getWorldRadius()", description: "Return the world's playable radius in pixels." },
                { signature: "getX() / getY()", description: "Return the robot's current world coordinates." },
                { signature: "isAtWorldEdge()", description: "Return whether the robot has reached the edge of the playable world." },
                { signature: "len(value)", description: "Return the length of a string or scan result list." },
                {
                    signature: "getChatText(index?)",
                    description: `Return public chat text. With no index, return all lines; index 0 is the oldest retained line, up to ${PUBLIC_CHAT_MAX_LINES - 1}. Out-of-range indices return an empty string. Requires a receiving dish.`
                },
                { signature: "getId()", description: "Return the robot's numeric ID." },
                { signature: "getStone()", description: "Return the amount of stone stored in the robot." },
                { signature: "getMeterRange()", description: "Estimate how many meters the robot can travel with its current gas and movement setup." },
                { signature: "hasCpu()", description: "Return whether the robot has a CPU." },
                { signature: "hasDrill()", description: "Return whether the robot has a drill." },
                { signature: "random()", description: "Return a random number from 0 up to, but not including, 1." },
                { signature: "sin(degrees) / cos(degrees)", description: "Return the sine or cosine of an angle in degrees." },
            ],
            note: "Programs also support assignments, if/else, while, return, and user-defined function calls."
        },
        {
            title: "FIELD WARNINGS",
            body: "It is advised to not go through rocky zones, as the rocks may puncture your suit and cause your blood to boil.\n\n" +
                "Try not to die, as we will only be able to recover half of the gas and stone you leave behind.\n\n" +
                "Robots will not mine if their storage is full. They also use gas to do almost anything.\n\n" +
                `A launch consumes its payload plus ${LAUNCH_GAS_COST} gas. The quota updates only when the rocket has exited Luna's orbit.`
        }
    ]
}

let nextId = 0
export function generateId(id?: number) {
    if (id === undefined) return nextId++
    if (!Number.isSafeInteger(id) || id < 0 || id === Number.MAX_SAFE_INTEGER) {
        throw new RangeError("Invalid generated ID")
    }
    nextId = Math.max(nextId, id + 1)
    return id
}
