import { HINTS_STORAGE_KEY } from "./constants"
import { RobotTeams, type RobotTeam } from "./RobotTeam"
import { loadSettings } from "./Settings"
import type { XY } from "./XY"

export type HintChat = { print: (value: string) => void }
export type NearbyEnemyHintKind = "mobile" | "immobile"

type HintRobot = {
    team: RobotTeam
    wheels: readonly unknown[]
    getPosition: () => XY
}

export function nearbyEnemyHintKinds(
    robots: readonly HintRobot[],
    playerPosition: XY,
    radius: number
) {
    const kinds = new Set<NearbyEnemyHintKind>()
    const radiusSquared = radius * radius
    for (const robot of robots) {
        if (robot.team !== RobotTeams.enemy) continue
        const position = robot.getPosition()
        if ((position.x - playerPosition.x) ** 2 + (position.y - playerPosition.y) ** 2 >
            radiusSquared) continue
        kinds.add(robot.wheels.length > 0 ? "mobile" : "immobile")
        if (kinds.size === 2) break
    }
    return kinds
}

export function triggerHint(chat: HintChat | undefined, key: string, message: string) {
    let triggered: Record<string, boolean> = {}
    try {
        const raw = localStorage.getItem(HINTS_STORAGE_KEY)
        if (raw) triggered = JSON.parse(raw) as Record<string, boolean>
    } catch {}
    if (triggered[key]) return
    triggered[key] = true
    try {
        localStorage.setItem(HINTS_STORAGE_KEY, JSON.stringify(triggered))
    } catch {}
    if (loadSettings().gameHints) {
        const content = message.trim().replace(/^\[hint\]\s*:?\s*/i, "")
        chat?.print(`[hint] ${content}`)
    }
}
