export default class MovementReleaseLock {
    private locked = false

    lock() {
        this.locked = true
    }

    releaseWhenAllInputsAreUp(keyboardHeld: boolean, mobileHeld: boolean) {
        if (!keyboardHeld && !mobileHeld) this.locked = false
    }

    isLocked() {
        return this.locked
    }
}
