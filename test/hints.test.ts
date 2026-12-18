import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("../main/Settings", () => ({
    loadSettings: vi.fn(() => ({ gameHints: true }))
}))

import { HINTS_STORAGE_KEY } from "../main/constants"
import { nearbyEnemyHintKinds, triggerHint } from "../main/Hints"
import { RobotTeams } from "../main/RobotTeam"
import { xy } from "../main/XY"

afterEach(() => vi.unstubAllGlobals())

describe("robot hints", () => {
    it("replays stale versioned hints and normalizes their filter prefix", () => {
        const values = new Map([
            ["code-luna-hints-v1", JSON.stringify({ "enemy-nearby": true })]
        ])
        const storage = {
            getItem: vi.fn((key: string) => values.get(key) ?? null),
            setItem: vi.fn((key: string, value: string) => values.set(key, value))
        }
        vi.stubGlobal("localStorage", storage)
        const chat = { print: vi.fn() }

        triggerHint(chat, "enemy-nearby", "[Hint]: A robot is nearby")
        triggerHint(chat, "enemy-nearby", "[hint] A robot is nearby")

        expect(chat.print).toHaveBeenCalledExactlyOnceWith("[hint] A robot is nearby")
        expect(values.has(HINTS_STORAGE_KEY)).toBe(true)
    })

    it("returns both hint types for all hostile robots within the configured radius", () => {
        const robots = [
            { team: RobotTeams.enemy, wheels: [], getPosition: () => xy(300, 0) },
            { team: RobotTeams.enemy, wheels: [{}], getPosition: () => xy(0, 320) },
            { team: RobotTeams.enemy, wheels: [], getPosition: () => xy(321, 0) },
            { team: RobotTeams.player, wheels: [], getPosition: () => xy() }
        ]

        expect([...nearbyEnemyHintKinds(robots, xy(), 320)]).toEqual(["immobile", "mobile"])
    })
})
