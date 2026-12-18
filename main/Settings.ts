export type GameSettings = {
    sillyAudio: boolean
    gameHints: boolean
    musicVolume: number
    gameplayVolume: number
}

export const SETTINGS_STORAGE_KEY = "code-luna-settings-v1"

export const DEFAULT_SETTINGS: GameSettings = {
    sillyAudio: false,
    gameHints: true,
    musicVolume: 100,
    gameplayVolume: 100
}

export function clampVolume(volume: number) {
    if (!Number.isFinite(volume)) return DEFAULT_SETTINGS.musicVolume
    return Math.max(0, Math.min(100, volume))
}

export function loadSettings(): GameSettings {
    try {
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
        if (!raw) return { ...DEFAULT_SETTINGS }
        const value = JSON.parse(raw) as Partial<GameSettings>
        return {
            sillyAudio: value.sillyAudio === true,
            gameHints: value.gameHints !== false,
            musicVolume: clampVolume(value.musicVolume ?? DEFAULT_SETTINGS.musicVolume),
            gameplayVolume: clampVolume(value.gameplayVolume ?? DEFAULT_SETTINGS.gameplayVolume)
        }
    } catch {
        return { ...DEFAULT_SETTINGS }
    }
}

export function saveSettings(settings: GameSettings) {
    const normalized = {
        sillyAudio: settings.sillyAudio,
        gameHints: settings.gameHints,
        musicVolume: clampVolume(settings.musicVolume),
        gameplayVolume: clampVolume(settings.gameplayVolume)
    }
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized))
        return true
    } catch {
        return false
    }
}
