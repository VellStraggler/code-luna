export type MainStatsSnapshot = {
    stone: number
    gas: number
    gasToShip: number
}

export default class MainStats {
    private stone: number
    private gas: number
    public gasToShip = 0

    private energyUsePerMs = 0

    constructor(
        stone = 0,
        gas = 0,
        private onFailure: () => void = () => {},
        private readonly unlimitedResources = false
    ) {
        this.stone = stone
        this.gas = gas
    }

    getEnergyUseMs() {
        return this.energyUsePerMs
    }

    deltaDrainGas(delta: number) {
        this.incGas(-delta * this.energyUsePerMs)
    }

    drainGas(amount: number) {
        this.incGas(-amount)
    }

    getGas() {
        return this.unlimitedResources ? Infinity : this.gas
    }

    getStone() {
        return this.unlimitedResources ? Infinity : this.stone
    }

    snapshot(): MainStatsSnapshot {
        return {
            stone: this.stone,
            gas: this.gas,
            gasToShip: this.gasToShip
        }
    }

    restore(snapshot: MainStatsSnapshot) {
        this.stone = snapshot.stone
        this.gas = snapshot.gas
        this.gasToShip = snapshot.gasToShip
    }

    incGas(amount: number) {
        if (this.unlimitedResources) return
        if (amount < 0 && this.gas <= 0) this.onFailure()
        this.gas = Math.max(amount + this.gas, 0)
    }

    incStone(amount: number) {
        if (this.unlimitedResources) return
        if (amount < 0 && this.stone <= 0) this.onFailure()
        this.stone = Math.max(amount + this.stone, 0)
    }
}
