import type { RobotFunction } from "./PythonFunctions"

export function copyRobotFunctions(functions: RobotFunction[] | null): RobotFunction[] | null {
    return functions?.map(definition => ({ ...definition })) ?? null
}

function renameCalls(body: string, renamed: Map<string, string>) {
    return body.replace(
        /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#[^\r\n]*|[A-Za-z_]\w*(?=\s*\()/g,
        token => renamed.get(token) ?? token
    )
}

export function mergeRobotFunctions(
    existing: RobotFunction[] | null,
    incoming: RobotFunction[] | null
): RobotFunction[] | null {
    if (!incoming?.length) return existing

    const merged = [...(existing ?? [])]
    const reservedNames = new Set([...merged, ...incoming].map(definition => definition.name))
    const renamed = new Map<string, string>()
    const nextName = (base: string) => {
        let suffix = 2
        while (reservedNames.has(`${base}_${suffix}`)) suffix++
        const name = `${base}_${suffix}`
        reservedNames.add(name)
        return name
    }
    let changed = true
    while (changed) {
        changed = false
        for (const definition of incoming) {
            const conflict = merged.find(item => item.name === definition.name)
            if (!conflict || renamed.has(definition.name) ||
                conflict.body === renameCalls(definition.body, renamed)) continue
            renamed.set(definition.name, nextName(definition.name))
            changed = true
        }
    }

    for (const definition of incoming) {
        let name = renamed.get(definition.name) ?? definition.name
        const body = renameCalls(definition.body, renamed)
        const conflict = merged.find(item => item.name === name)
        if (conflict?.body === body) continue
        if (conflict) name = nextName(definition.name)
        merged.push({ ...definition, name, body })
    }
    return merged.length === (existing?.length ?? 0) ? existing : merged
}
