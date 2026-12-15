import { describe, expect, it, vi } from "vitest"
import type ModularRobot from "../bots/ModularRobot"
import type MainScene from "../CodeLuna"
import PythonFunctions, { type FunctionDefinition } from "../main/PythonFunctions"
import easyStationaryData from "../bots/enemy-code/easy-stationary.json?raw"
import easyWandererData from "../bots/enemy-code/easy-wanderer.json?raw"
import easyFighterData from "../bots/enemy-code/easy-fighter.json?raw"
import mediumFighterData from "../bots/enemy-code/medium-fighter.json?raw"

const programs = [
    easyStationaryData,
    easyWandererData,
    easyFighterData,
    mediumFighterData
]

describe("enemy robot programs", () => {
    it("parses every enemy program and its parameterized movement function", () => {
        const scene = {
            chat: { print: vi.fn(), getText: vi.fn() }
        } as unknown as MainScene
        const robot = { hasDish: () => true } as unknown as ModularRobot

        for (const source of programs) {
            const definition = JSON.parse(source) as {
                entry: string, functions: FunctionDefinition[]
            }
            const program = new PythonFunctions(scene, robot)
            expect(() => program.run(definition.functions, definition.entry, vi.fn())).not.toThrow()
        }
    })
})
