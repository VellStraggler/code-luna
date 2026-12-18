import GameConstants, { PIXELS_PER_METER } from "./constants"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { PART_CPU_NAME, PART_DISH_NAME } from "./constants"

export const MINING_STORAGE_RESERVE = GameConstants.game.miningStorageReserve
export const CHAT_SCROLL_BOTTOM_THRESHOLD = GameConstants.game.chatScrollBottomThreshold

export type ResourceCosts = {
    gasCost: number
    stoneCost: number
}

export type Position = { x: number, y: number }

export function metersToPixels(meters: number) {
    return meters * PIXELS_PER_METER
}

export function getAcceleratedHoldBatch(now: number, startedAt: number, nextAt: number) {
    let steps = 0
    while (now >= nextAt) {
        const seconds = Math.floor((nextAt - startedAt) / 1000)
        const interval = seconds < 2 ? 100 : 1
        const step = seconds < 2 ? Math.pow(10, seconds) : 100 * Math.pow(10, Math.min(seconds - 2, 9))
        const end = Math.min(now, startedAt + (seconds + 1) * 1000 - 0.0001)
        const count = Math.max(1, Math.floor((end - nextAt) / interval) + 1)
        steps += step * count
        nextAt += interval * count
    }
    return { steps, nextAt }
}

export function accumulateMovementIdleMs(
    previousSamplePosition: Position,
    currentSamplePosition: Position,
    idleMs: number,
    frameDeltaMs: number
) {
    if (previousSamplePosition.x !== currentSamplePosition.x ||
        previousSamplePosition.y !== currentSamplePosition.y) return 0
    return idleMs + Math.max(0, frameDeltaMs)
}

export function getMovementIdleSample(
    elapsedMs: number,
    frameDeltaMs: number,
    intervalMs: number
) {
    const totalElapsedMs = Math.max(0, elapsedMs) + Math.max(0, frameDeltaMs)
    if (totalElapsedMs < intervalMs) {
        return { shouldSample: false, elapsedMs: 0, remainderMs: totalElapsedMs }
    }
    return {
        shouldSample: true,
        elapsedMs: totalElapsedMs,
        remainderMs: 0
    }
}

export function proxyRelativePosition(
    proxyPosition: Position,
    proxyLocalPosition: Position,
    objectLocalPosition: Position
): Position {
    return {
        x: proxyPosition.x - proxyLocalPosition.x + objectLocalPosition.x,
        y: proxyPosition.y - proxyLocalPosition.y + objectLocalPosition.y
    }
}

export function calculateBlockDropResources(
    block: ResourceCosts,
    parts: ResourceCosts[],
    stored: { gas: number, stone: number } = { gas: 0, stone: 0 }
) {
    const total = parts.reduce((resources, part) => ({
        gasCost: resources.gasCost + part.gasCost,
        stoneCost: resources.stoneCost + part.stoneCost
    }), { gasCost: block.gasCost, stoneCost: block.stoneCost })
    return {
        gas: (total.gasCost + stored.gas) / 2,
        stone: (total.stoneCost + stored.stone) / 2
    }
}

export function hasMiningCapacity(freeStorage: number) {
    return freeStorage > MINING_STORAGE_RESERVE
}

export function removeLegacyStarterFunctions<T extends { name: string, body: string }>(functions: T[]) {
    const starterBodies = new Map([
        ["sendToMine", "goToMine()"],
        ["sendHome", "goHome()"],
        ["weldNearby", "weld()"]
    ])
    return functions.filter(functionDefinition =>
        starterBodies.get(functionDefinition.name) !== functionDefinition.body
    )
}

export function isStorageCapacityReached(stored: number, capacity: number, precision = 1) {
    return capacity > 0 &&
        Number(stored.toFixed(precision)) >= Number(capacity.toFixed(precision))
}

export type BaseRobotBlock = {
    blockType: { assetKey: string }
    localPos: { x: number, y: number }
    modularParts?: { assetKey: string }[]
}

export function isBaseRobotConfiguration(blocks: BaseRobotBlock[]) {
    if (blocks.length !== 8) return false
    const expected = new Map([
        ["-16,-16", BlockDefinition.frame.assetKey],
        ["16,-16", BlockDefinition.aluminum.assetKey],
        ["-16,0", BlockDefinition.aluminum.assetKey],
        ["0,0", BlockDefinition.storage.assetKey],
        ["16,0", BlockDefinition.aluminum.assetKey],
        ["-16,16", BlockDefinition.aluminum.assetKey],
        ["0,16", BlockDefinition.steel.assetKey],
        ["16,16", BlockDefinition.aluminum.assetKey]
    ])
    for (const block of blocks) {
        const key = `${block.localPos.x},${block.localPos.y}`
        if (expected.get(key) !== block.blockType.assetKey) return false
        expected.delete(key)
    }
    if (expected.size !== 0) return false
    const topRight = blocks.find(block => block.localPos.x === 16 && block.localPos.y === -16)
    const bottomCenter = blocks.find(block => block.localPos.x === 0 && block.localPos.y === 16)
    return topRight?.modularParts?.some(part => part.assetKey === PART_DISH_NAME) === true &&
        bottomCenter?.modularParts?.some(part => part.assetKey === PART_CPU_NAME) === true
}

export function canContinueMining(
    stored: number,
    capacity: number,
    freeStorage: number,
    isDrilling: boolean
) {
    return !isStorageCapacityReached(stored, capacity) &&
        (isDrilling || hasMiningCapacity(freeStorage))
}

export function updateChatScrollOffset(
    scrollOffset: number,
    previousMaxOffset: number,
    nextMaxOffset: number
) {
    const wasAtBottom = previousMaxOffset - scrollOffset <= CHAT_SCROLL_BOTTOM_THRESHOLD
    return wasAtBottom
        ? nextMaxOffset
        : Math.max(0, Math.min(scrollOffset, nextMaxOffset))
}

export function wrapChatText(text: string, maxCharacters: number) {
    return text.split("\n").flatMap(line => {
        if (line.length <= maxCharacters) return [line]
        const wrapped: string[] = []
        for (let start = 0; start < line.length; start += maxCharacters) {
            wrapped.push(line.slice(start, start + maxCharacters))
        }
        return wrapped
    })
}

export function getChatPanelY(
    windowHeight: number,
    panelHeight: number,
    bottomPadding: number,
    collapsed: boolean,
    collapsedHeight: number
) {
    return windowHeight - (collapsed ? collapsedHeight + bottomPadding : panelHeight + bottomPadding)
}
