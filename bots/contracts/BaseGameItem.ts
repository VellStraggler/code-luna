import MainScene from "../../CodeLuna";
import { generateId, IMPLEMENTATION_ERROR } from "../../main/constants";
import HPImage from "../../main/HPImage";
import { xy, XY } from "../../main/XY";
import IGameItem from "./IGameItem";

export default class BaseGameItem implements IGameItem {
    image: HPImage
    readonly id: number
    localPos: XY = xy()
    currentFrame: number;
    maxFrame: number;
    rotation: number;
    scene: MainScene
    assetKey: string
    textureKey: string
    isActive: boolean = true
    
    constructor(
        scene: MainScene, 
        image: HPImage,
        assetKey: string,
        maxFrames: number,
        textureKey: string = assetKey
    ) {
        this.id = generateId();
        this.rotation = 0
        this.scene = scene
        this.currentFrame = 0
        this.maxFrame = maxFrames
        this.image = image
        this.assetKey = assetKey
        this.textureKey = textureKey
        
        scene.addWorldObject(this.image)

        this.updateAnimation(true)
        this.deactivate()
    }

    public activate() {
        this.isActive = true
    }
    public deactivate() {
        this.isActive = false
    }
    public getEnergyUse() {
        return 0
    }
    public destroy() {
        this.image.destroy()
    }

    rotate(amount:number = 0) {
        this.image.setRotation(amount)
    }

    equals(other: this) {
        return (this.id == other.id)
    }

    updateAnimation(animateFrame: boolean): void {
        if (animateFrame && this.isActive) {
            if (this.maxFrame > 0) {
                this.currentFrame = (this.currentFrame + 1)%(this.maxFrame + 1)
                this.image.setTexture(this.getFrameName())
            }
        }
    }

    toString() {
        return this.assetKey + ", id: " + this.id + ", xy: (" + this.image.x + ", " + this.image.y + ")"
    }

    getFrameName() {
        if (this.maxFrame > 0) {
            return this.textureKey + "-f" + String(this.currentFrame)
        }
        return this.textureKey
    }

    update() {
        throw Error(IMPLEMENTATION_ERROR)
    }


}