import {
    BLOCK_RES,
    ENERGY_USE_MULT,
    PART_BATTERY_NAME,
    PART_CAMERA_NAME,
    PART_CPU_NAME,
    PART_DISH_NAME,
    PART_DRILL_NAME,
    PART_GUN_NAME,
    PART_NULL_NAME,
    PART_QR_NAME,
    PART_SOLAR_NAME,
    PART_TRANSMITTER_NAME,
    WELDER_PART
} from "../../main/constants";
import IGameItemDefinition from "../contracts/IGameItemDefinition"
import { XY, xy } from "../../main/XY";

/**
 * Animatable if "-f" is included in the file name i.e.: part-drill-f0.png
 */
export class PartDefinition implements IGameItemDefinition{
    public readonly assetKey: string;
    public readonly weight: number;
    public readonly gasCost: number;
    public readonly stoneCost: number;
    public readonly researchLevel: number;

    // note that this is only when the part is active
    public readonly energyUsePerMs: number;

    public readonly availableFrames: number;
    public readonly textureKey: string

    public readonly offset: XY;
    
    //                                          assetKey                  wgt  gas  stn  r&d energy-use
    static partCpu   =       new PartDefinition(PART_CPU_NAME,             0.2, 3,   1,   1,  0)
    static partDrill =       new PartDefinition(PART_DRILL_NAME,          1,   3,   1,   1,  1  * ENERGY_USE_MULT, xy(0,-BLOCK_RES), 2)
    static partTransmitter = new PartDefinition(PART_TRANSMITTER_NAME,    0.2, 2,   0.5, 3,  0.5  * ENERGY_USE_MULT)
    static partDish  =       new PartDefinition(PART_DISH_NAME,            0.5, 1,   1,   2,  0.5  * ENERGY_USE_MULT)
    static partBattery =     new PartDefinition(PART_BATTERY_NAME,       1,   6,   1,   1,  0  * ENERGY_USE_MULT)
    static partCamera =      new PartDefinition(PART_CAMERA_NAME,        0.4, 3,   1,   2,  1  * ENERGY_USE_MULT)
    static partGun =         new PartDefinition(PART_GUN_NAME,           0.5, 3,   1,   2,  0 * ENERGY_USE_MULT) //active only when firing
    static partWelder =      new PartDefinition(WELDER_PART,              0.5, 3,   1,   2,  0 * ENERGY_USE_MULT, xy(0,-BLOCK_RES), 2)
    static partQR =          new PartDefinition(PART_QR_NAME,             0,   0.1, 1,   3,  0  * ENERGY_USE_MULT, xy(), 1, PART_NULL_NAME)
    static partSolar =       new PartDefinition(PART_SOLAR_NAME,         1,   5,   2,   3,  -1 * ENERGY_USE_MULT)
    static unknown =         new PartDefinition(PART_NULL_NAME,           0,   0,   0,   1,  0)
    private static readonly definitionsByAssetKey: { [key:string]: PartDefinition } = {};

    static {
        this.definitionsByAssetKey[PART_CPU_NAME] = PartDefinition.partCpu;
        this.definitionsByAssetKey[PART_DRILL_NAME] = PartDefinition.partDrill
        this.definitionsByAssetKey[PART_TRANSMITTER_NAME] = PartDefinition.partTransmitter
        this.definitionsByAssetKey[PART_DISH_NAME] = PartDefinition.partDish
        this.definitionsByAssetKey[PART_BATTERY_NAME] = PartDefinition.partBattery
        this.definitionsByAssetKey[PART_CAMERA_NAME] = PartDefinition.partCamera
        this.definitionsByAssetKey[PART_GUN_NAME] = PartDefinition.partGun
        this.definitionsByAssetKey[WELDER_PART] = PartDefinition.partWelder
        this.definitionsByAssetKey[PART_QR_NAME] = PartDefinition.partQR
        this.definitionsByAssetKey[PART_SOLAR_NAME] = PartDefinition.partSolar
        for (const [legacy, definition] of [
            ["part-cpu", this.partCpu],
            ["part-radio-transmitter", this.partTransmitter],
            ["part-battery", this.partBattery],
            ["part-camera", this.partCamera],
            ["part-gun", this.partGun],
            ["part-qr", this.partQR],
            ["part-solar-panel", this.partSolar],
            ["part-null", this.unknown]
        ] as const) {
            this.definitionsByAssetKey[legacy] = definition
        }
    }

    constructor(
        assetKey: string,
        weight: number = .5, 
        gasCost: number = 1, 
        stoneCost: number = 1,
        researchLevel: number = 1,
        energyUsePerMs: number = .001,
        offset: XY = xy(),
        availableFrames: number = 1,
        textureKey: string = assetKey
    ) {
        this.assetKey = assetKey
        this.weight = weight
        this.gasCost = gasCost
        this.stoneCost = stoneCost
        this.researchLevel = researchLevel
        this.energyUsePerMs = energyUsePerMs
        this.offset = offset
        this.availableFrames = availableFrames
        this.textureKey = textureKey
    }

    static fromAssetKey(assetKey: string) {
        if (assetKey in PartDefinition.definitionsByAssetKey) {
            return PartDefinition.definitionsByAssetKey[assetKey]
        }
        return PartDefinition.unknown
    }
}