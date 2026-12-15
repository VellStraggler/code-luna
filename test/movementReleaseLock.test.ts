import { describe, expect, it } from "vitest"
import MovementReleaseLock from "../player/MovementReleaseLock"

describe("movement release lock", () => {
    it("requires every keyboard and mobile input to be released before unlocking", () => {
        const lock = new MovementReleaseLock()

        lock.lock()
        expect(lock.isLocked()).toBe(true)
        lock.releaseWhenAllInputsAreUp(false, true)
        expect(lock.isLocked()).toBe(true)
        lock.releaseWhenAllInputsAreUp(true, false)
        expect(lock.isLocked()).toBe(true)

        lock.releaseWhenAllInputsAreUp(false, false)
        expect(lock.isLocked()).toBe(false)
    })
})
