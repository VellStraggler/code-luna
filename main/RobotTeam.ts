export const RobotTeams = {
    player: "player",
    neutral: "neutral",
    enemy: "enemy"
} as const

export type RobotTeam = typeof RobotTeams[keyof typeof RobotTeams]

export function areHostileTeams(first: RobotTeam, second: RobotTeam) {
    return (first === RobotTeams.player && second === RobotTeams.enemy) ||
        (first === RobotTeams.enemy && second === RobotTeams.player)
}

export function getEnemyShotTargets<T extends { team: RobotTeam }, P>(
    shooter: T,
    robots: T[],
    player: P
): (T | P)[] {
    return [
        player,
        ...robots.filter(robot =>
            robot !== shooter && areHostileTeams(shooter.team, robot.team)
        )
    ]
}
