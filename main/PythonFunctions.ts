import type ModularRobot from "../bots/ModularRobot"
import type MainScene from "../CodeLuna"
import { xy } from "./XY"
import GameConstants from "./constants"
import ScannedObject, { isScannedObjectData, type ScannedObjectData } from "./ScannedObject"

export type FunctionDefinition = { name: string, body: string, parameters?: string[] }
export type RobotFunction = FunctionDefinition & { expanded: boolean, error?: string }

type Value = number | string | boolean | null | ScannedObject | ScannedObject[]
type Expr =
    | { kind: "value", value: Value }
    | { kind: "name", name: string }
    | { kind: "call", name: string, args: Expr[] }
    | { kind: "member", object: Expr, name: string }
    | { kind: "index", object: Expr, index: Expr }
    | { kind: "unary", op: string, value: Expr }
    | { kind: "binary", op: string, left: Expr, right: Expr }
type Statement =
    | { kind: "expression", expression: Expr, line: number }
    | { kind: "assign", name: string, expression: Expr, line: number }
    | { kind: "if", condition: Expr, body: Statement[], otherwise: Statement[], line: number }
    | { kind: "while", condition: Expr, body: Statement[], line: number }
    | { kind: "return", expression: Expr | null, line: number }

type Step = { wait: number } | null
type Execution = Generator<Step, Value, void>
type Command = (...args: Value[]) => Value
type UserFunction = { parameters: string[], body: Statement[] }
type RecordedValue = number | string | boolean | null |
    { nonFinite: "NaN" | "Infinity" | "-Infinity" } |
    ScannedObjectData | ScannedObjectData[]
type CommandResult = { name: string, value: RecordedValue }
export type ProgramSnapshot = {
    definitions: FunctionDefinition[]
    entry: string
    steps: number
    remainingWait: number
    results: CommandResult[]
}

function recordValue(value: Value): RecordedValue {
    if (typeof value === "number" && !Number.isFinite(value)) {
        return { nonFinite: String(value) as "NaN" | "Infinity" | "-Infinity" }
    }
    if (Array.isArray(value)) return value.map(({ name, x, y }) => ({ name, x, y }))
    if (value instanceof ScannedObject) return { name: value.name, x: value.x, y: value.y }
    return value
}

function restoreValue(value: RecordedValue): Value {
    if (Array.isArray(value)) {
        return value.map(object => new ScannedObject(object.name, object.x, object.y))
    }
    if (typeof value === "object" && value !== null) {
        if (isScannedObjectData(value)) return new ScannedObject(value.name, value.x, value.y)
        return Number(value.nonFinite)
    }
    return value
}

function isRecordedValue(value: unknown): value is RecordedValue {
    if (value === null || typeof value === "string" || typeof value === "boolean") return true
    if (typeof value === "number") return Number.isFinite(value)
    if (Array.isArray(value)) return value.every(isScannedObjectData)
    if (isScannedObjectData(value)) return true
    if (typeof value !== "object" || value === null) return false
    return ["NaN", "Infinity", "-Infinity"].includes(
        (value as { nonFinite?: string }).nonFinite ?? ""
    )
}

function formatValue(value: Value): string {
    if (value instanceof ScannedObject) {
        return JSON.stringify({ name: value.name, x: value.x, y: value.y })
    }
    if (Array.isArray(value)) {
        return JSON.stringify(value.map(({ name, x, y }) => ({ name, x, y })))
    }
    return String(value)
}

export function isProgramSnapshot(value: any): value is ProgramSnapshot {
    return value != null && typeof value.entry === "string" &&
        Number.isInteger(value.steps) && value.steps >= 0 && value.steps <= GameConstants.robotProgram.maxSteps &&
        typeof value.remainingWait === "number" && Number.isFinite(value.remainingWait) && value.remainingWait >= 0 &&
        Array.isArray(value.definitions) && value.definitions.every((definition: any) =>
            definition && typeof definition.name === "string" && typeof definition.body === "string" &&
                definition.body.length <= GameConstants.robotProgram.maxSourceLength &&
                (definition.parameters === undefined ||
                    (Array.isArray(definition.parameters) && definition.parameters.every((parameter: unknown) =>
                        typeof parameter === "string" && /^[A-Za-z_]\w*$/.test(parameter)) &&
                        new Set(definition.parameters).size === definition.parameters.length))) &&
        Array.isArray(value.results) && value.results.length <= value.steps &&
        value.results.every((result: any) => result && typeof result.name === "string" &&
            isRecordedValue(result.value))
}

const COMMAND_ARITY: Record<string, [number, number]> = {
    canMove: [0, 0], canMine: [0, 0], canScan: [0, 0], hasCpu: [0, 0], hasDrill: [0, 0],
    getId: [0, 0], getStone: [0, 0], getGas: [0, 0], getLunestone: [0, 0], getCosmorite: [0, 0],
    getFreeStorage: [0, 0], getMeterRange: [0, 0],
    print: [1, 1], getChatText: [0, 1], scan: [0, 0], len: [1, 1],
    move: [2, 2], aim: [2, 2], selectBlock: [1, 1], place: [2, 3],
    weld: [0, 0], shoot: [2, 2], goToMine: [0, 0], goHome: [0, 0],
    moveTo: [2, 2], stop: [0, 0], getX: [0, 0], getY: [0, 0],
    getWorldRadius: [0, 0], getTime: [0, 0], isAtWorldEdge: [0, 0],
    getNearestHostile: [0, 0], random: [0, 0], sin: [1, 1], cos: [1, 1]
}

class ExpressionParser {
    private tokens: string[] = []
    private index = 0

    constructor(source: string) {
        const token = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_]\w*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(==|!=|<=|>=|[\[\]().+\-*/%,<>]))/y
        let pos = 0
        while (pos < source.length) {
            if (!source.slice(pos).trim()) break
            token.lastIndex = pos
            const match = token.exec(source)
            if (!match) throw new Error(GameConstants.errors.unexpectedCharacter(source[pos]))
            this.tokens.push(match[1] ?? match[2] ?? match[3] ?? match[4])
            if (this.tokens.length > GameConstants.robotProgram.maxExpressionTokens) {
                throw new Error(GameConstants.errors.expressionTooLong)
            }
            pos = token.lastIndex
        }
    }

    parse(): Expr {
        const result = this.binary(0)
        if (this.index !== this.tokens.length) {
            throw new Error(GameConstants.errors.unexpectedToken(this.tokens[this.index]))
        }
        return result
    }

    private binary(minimum: number): Expr {
        let left = this.unary()
        const precedence: Record<string, number> = {
            or: 1, and: 2, "==": 3, "!=": 3, "<": 3, "<=": 3, ">": 3, ">=": 3,
            "+": 4, "-": 4, "*": 5, "/": 5, "%": 5
        }
        while (this.index < this.tokens.length) {
            const op = this.tokens[this.index]
            const priority = precedence[op]
            if (priority === undefined || priority < minimum) break
            this.index++
            left = { kind: "binary", op, left, right: this.binary(priority + 1) }
        }
        return left
    }

    private unary(): Expr {
        const token = this.tokens[this.index++]
        if (token === "not") {
            return { kind: "unary", op: token, value: this.binary(3) }
        }
        if (token === "-" || token === "+") {
            return { kind: "unary", op: token, value: this.unary() }
        }
        let expression: Expr
        if (token === "(") {
            expression = this.binary(0)
            this.expect(")")
        } else if (!token) {
            throw new Error(GameConstants.errors.expectedExpression)
        } else if (/^(?:\d|\.)/.test(token)) {
            expression = { kind: "value", value: Number(token) }
        } else if (token[0] === '"' || token[0] === "'") {
            const value = token.slice(1, -1).replace(/\\(.)/g, (_match, char: string) =>
                ({ n: "\n", t: "\t", r: "\r" } as Record<string, string>)[char] ?? char)
            expression = { kind: "value", value }
        } else if (token === "True" || token === "False" || token === "None") {
            expression = { kind: "value", value: token === "None" ? null : token === "True" }
        } else {
            if (!/^[A-Za-z_]\w*$/.test(token)) {
                throw new Error(GameConstants.errors.unexpectedToken(token))
            }
            if (this.tokens[this.index] !== "(") {
                expression = { kind: "name", name: token }
            } else {
                this.index++
                const args: Expr[] = []
                if (this.tokens[this.index] !== ")") {
                    do {
                        args.push(this.binary(0))
                        if (this.tokens[this.index] !== ",") break
                        this.index++
                    } while (true)
                }
                this.expect(")")
                expression = { kind: "call", name: token, args }
            }
        }
        return this.postfix(expression)
    }

    private postfix(expression: Expr): Expr {
        while (this.tokens[this.index] === "[" || this.tokens[this.index] === ".") {
            if (this.tokens[this.index++] === "[") {
                const index = this.binary(0)
                this.expect("]")
                expression = { kind: "index", object: expression, index }
            } else {
                const name = this.tokens[this.index++]
                if (!name || !/^[A-Za-z_]\w*$/.test(name)) {
                    throw new Error(GameConstants.errors.expectedExpression)
                }
                expression = { kind: "member", object: expression, name }
            }
        }
        return expression
    }

    private expect(token: string) {
        if (this.tokens[this.index++] !== token) throw new Error(GameConstants.errors.expectedToken(token))
    }
}

function parseBody(source: string): Statement[] {
    if (source.length > GameConstants.robotProgram.maxSourceLength) {
        throw new Error(GameConstants.errors.functionBodyTooLong)
    }
    const lines = source.replace(/\r\n?/g, "\n").split("\n")
        .map((text, index) => ({ text, number: index + 1 }))
        .filter(line => line.text.trim() && !line.text.trimStart().startsWith("#"))
    let index = 0
    const parseBlock = (indent: number, depth: number): Statement[] => {
        if (depth > GameConstants.robotProgram.maxNestingDepth) {
            throw new Error(GameConstants.errors.tooManyNestedBlocks)
        }
        const statements: Statement[] = []
        while (index < lines.length) {
            const line = lines[index]
            const prefix = line.text.match(/^\s*/)?.[0] ?? ""
            if (prefix.includes("\t")) {
                throw new Error(GameConstants.errors.lineError(line.number, GameConstants.errors.useSpacesForIndentation))
            }
            if (prefix.length < indent) break
            if (prefix.length > indent) {
                throw new Error(GameConstants.errors.lineError(line.number, GameConstants.errors.unexpectedIndentation))
            }
            const text = line.text.trim()
            if (text === "else:") break
            index++
            try {
                const block = text.match(/^(if|while)\s+(.+):$/)
                if (block) {
                    if (index >= lines.length) throw new Error(GameConstants.errors.expectedIndentedBlock)
                    const nextIndent = lines[index].text.match(/^ */)![0].length
                    if (nextIndent <= indent) throw new Error(GameConstants.errors.expectedIndentedBlock)
                    const body = parseBlock(nextIndent, depth + 1)
                    if (block[1] === "while") {
                        statements.push({ kind: "while", condition: new ExpressionParser(block[2]).parse(), body, line: line.number })
                    } else {
                        let otherwise: Statement[] = []
                        if (index < lines.length && lines[index].text === " ".repeat(indent) + "else:") {
                            index++
                            if (index >= lines.length) throw new Error(GameConstants.errors.expectedBlockAfterElse)
                            const elseIndent = lines[index].text.match(/^ */)![0].length
                            if (elseIndent <= indent) throw new Error(GameConstants.errors.expectedBlockAfterElse)
                            otherwise = parseBlock(elseIndent, depth + 1)
                        }
                        statements.push({ kind: "if", condition: new ExpressionParser(block[2]).parse(), body, otherwise, line: line.number })
                    }
                } else if (text === "return" || text.startsWith("return ")) {
                    statements.push({ kind: "return", expression: text === "return" ? null : new ExpressionParser(text.slice(7)).parse(), line: line.number })
                } else {
                    const assignment = text.match(/^([A-Za-z_]\w*)\s*=(?!=)\s*(.+)$/)
                    statements.push(assignment
                        ? { kind: "assign", name: assignment[1], expression: new ExpressionParser(assignment[2]).parse(), line: line.number }
                        : { kind: "expression", expression: new ExpressionParser(text).parse(), line: line.number })
                }
            } catch (error) {
                throw new Error(GameConstants.errors.lineError(
                    line.number,
                    error instanceof Error ? error.message : String(error)
                ))
            }
        }
        return statements
    }
    const result = parseBlock(0, 0)
    if (index < lines.length) {
        throw new Error(GameConstants.errors.lineError(
            lines[index].number,
            GameConstants.errors.unexpectedElse
        ))
    }
    return result
}

export default class PythonFunctions {
    private readonly commands: Record<string, Command>
    private execution: Execution | null = null
    private remainingWait = 0
    private steps = 0
    private onError: ((message: string) => void) | null = null
    private definitions: FunctionDefinition[] = []
    private entry = ""
    private results: CommandResult[] = []
    private replay: { results: CommandResult[], index: number } | null = null

    constructor(private scene: MainScene, private robot: ModularRobot) {
        const number = (value: Value, name: string) => {
            if (typeof value !== "number" || !Number.isFinite(value)) {
                throw new Error(GameConstants.errors.namedRequiresNumbers(name))
            }
            return value
        }
        const requireDishForChat = () => {
            if (!robot.hasDish()) throw new Error(GameConstants.errors.robotChatRequiresDish)
        }
        this.commands = {
            canMove: () => robot.canMove(),
            canMine: () => robot.canMine(),
            canScan: () => robot.canScan(),
            hasCpu: () => robot.hasCpu(),
            hasDrill: () => robot.hasDrill(),
            getId: () => robot.id,
            getStone: () => robot.storedStone,
            getGas: () => robot.storedGas,
            // Saved robot programs may still call the original resource names.
            getLunestone: () => robot.storedStone,
            getCosmorite: () => robot.storedGas,
            getFreeStorage: () => robot.getFreeStorage(),
            getMeterRange: () => robot.getMeterRange(),
            getX: () => robot.getPosition().x,
            getY: () => robot.getPosition().y,
            getWorldRadius: () => scene.worldCircle?.radius ?? 0,
            getTime: () => scene.time.now / 1000,
            isAtWorldEdge: () => robot.isAtWorldEdge(),
            getNearestHostile: () => robot.getNearestHostile(),
            random: () => Math.random(),
            sin: degrees => Math.sin(number(degrees, "sin") * Math.PI / 180),
            cos: degrees => Math.cos(number(degrees, "cos") * Math.PI / 180),
            print: value => { requireDishForChat(); scene.chat.print(formatValue(value)); return null },
            scan: () => robot.scan(),
            len: value => {
                if (typeof value === "string" || Array.isArray(value)) return value.length
                throw new Error(GameConstants.errors.lengthRequiresSequence)
            },
            getChatText: index => {
                requireDishForChat()
                return index === undefined ? scene.chat.getText() : scene.chat.getText(number(index, "getChatText"))
            },
            move: (x, y) => { robot.move(number(x, "move"), number(y, "move")); return null },
            moveTo: (x, y) => { robot.moveTo(number(x, "moveTo"), number(y, "moveTo")); return null },
            stop: () => { robot.stop(); return null },
            aim: (x, y) => { robot.aim(xy(number(x, "aim"), number(y, "aim"))); return null },
            selectBlock: (name) => {
                if (typeof name !== "string") {
                    throw new Error(GameConstants.errors.namedRequiresBlockName("selectBlock"))
                }
                robot.selectBlock(name); return null
            },
            place: (x, y, index = 0) => robot.place(number(x, "place"), number(y, "place"), number(index, "place")),
            weld: () => { robot.weld(); return null },
            shoot: (x, y) => { scene.shootAtPosition(robot, xy(number(x, "shoot"), number(y, "shoot"))); return null },
            goToMine: () => {
                const site = scene.getNearestMineSite(robot.getPosition())
                if (!site) return false
                robot.setGoal(site.getPosition())
                return true
            },
            goHome: () => { robot.setGoal(scene.playerBase.getPosition()); return null }
        }
    }

    run(definitions: FunctionDefinition[], name: string, onError: (message: string) => void) {
        const functions = new Map<string, UserFunction>()
        for (const definition of definitions) {
            if (!/^[A-Za-z_]\w*$/.test(definition.name) ||
                ["True", "False", "None", "if", "else", "while", "return", "and", "or", "not", "wait"].includes(definition.name) ||
                Object.hasOwn(this.commands, definition.name)) {
                throw new Error(GameConstants.errors.invalidFunctionName(definition.name))
            }
            if (functions.has(definition.name)) {
                throw new Error(GameConstants.errors.duplicateFunction(definition.name))
            }
            const parameters = definition.parameters ?? []
            if (parameters.some(parameter => !/^[A-Za-z_]\w*$/.test(parameter)) ||
                new Set(parameters).size !== parameters.length) {
                throw new Error(GameConstants.errors.invalidFunctionName(definition.name))
            }
            try {
                functions.set(definition.name, { parameters, body: parseBody(definition.body) })
            } catch (error) {
                throw new Error(`${definition.name}: ${error instanceof Error ? error.message : String(error)}`)
            }
        }
        if (!functions.has(name)) throw new Error(GameConstants.errors.unknownFunction(name))
        this.cancel()
        this.execution = this.callUser(functions, name, [], 0)
        this.onError = onError
        this.definitions = definitions.map(({ name, body, parameters }) => ({
            name, body, ...(parameters ? { parameters: [...parameters] } : {})
        }))
        this.entry = name
    }

    cancel() {
        this.execution = null
        this.remainingWait = 0
        this.steps = 0
        this.onError = null
        this.definitions = []
        this.entry = ""
        this.results = []
        this.replay = null
    }

    snapshot(): ProgramSnapshot | null {
        if (!this.execution) return null
        return {
            definitions: this.definitions.map(definition => ({ ...definition })),
            entry: this.entry,
            steps: this.steps,
            remainingWait: Math.max(0, this.remainingWait),
            results: this.results.map(result => ({ ...result }))
        }
    }

    restore(snapshot: ProgramSnapshot, onError: (message: string) => void) {
        if (!isProgramSnapshot(snapshot)) throw new Error(GameConstants.errors.invalidRobotSave)
        this.run(snapshot.definitions, snapshot.entry, onError)
        // Rebuild the generator using recorded results without repeating game actions.
        this.replay = { results: snapshot.results, index: 0 }
        try {
            for (let i = 0; i < snapshot.steps; i++) {
                if (!this.execution || this.execution.next().done) throw new Error(GameConstants.errors.invalidRobotSave)
            }
            if (this.replay.index !== snapshot.results.length) throw new Error(GameConstants.errors.invalidRobotSave)
            this.steps = snapshot.steps
            this.remainingWait = snapshot.remainingWait
            this.results = snapshot.results.map(result => ({ ...result }))
        } catch (error) {
            this.cancel()
            throw error
        } finally {
            this.replay = null
        }
    }

    update(delta: number) {
        if (!this.execution) return
        if (this.remainingWait > 0) {
            this.remainingWait -= Math.max(0, delta)
            if (this.remainingWait > 0) return
        }
        try {
            for (let i = 0; i < GameConstants.robotProgram.stepsPerUpdate && this.execution; i++) {
                if (++this.steps > GameConstants.robotProgram.maxSteps) {
                    throw new Error(GameConstants.errors.instructionLimit)
                }
                const result = this.execution.next()
                if (result.done) { this.cancel(); return }
                if (result.value?.wait) { this.remainingWait = result.value.wait; return }
            }
        } catch (error) {
            const report = this.onError
            this.cancel()
            report?.(error instanceof Error ? error.message : String(error))
        }
    }

    private *callUser(
        functions: Map<string, UserFunction>,
        name: string,
        args: Value[],
        depth: number
    ): Execution {
        if (depth >= GameConstants.robotProgram.maxCallDepth) {
            throw new Error(GameConstants.errors.callDepthLimit)
        }
        const definition = functions.get(name)
        if (!definition) throw new Error(GameConstants.errors.unknownFunction(name))
        if (args.length !== definition.parameters.length) {
            throw new Error(GameConstants.errors.functionArgumentCount(name, definition.parameters.length))
        }
        const variables = new Map(
            definition.parameters.map((parameter, index) => [parameter, args[index]])
        )
        try {
            const result = yield* this.executeBlock(functions, definition.body, variables, depth)
            return result.returned ? result.value : null
        } catch (error) {
            throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`)
        }
    }

    private *executeBlock(
        functions: Map<string, UserFunction>,
        body: Statement[],
        variables: Map<string, Value>,
        depth: number
    ): Generator<Step, { returned: boolean, value: Value }, void> {
        for (const statement of body) {
            yield null
            try {
                if (statement.kind === "expression") yield* this.evaluate(functions, statement.expression, variables, depth)
                else if (statement.kind === "assign") variables.set(statement.name, yield* this.evaluate(functions, statement.expression, variables, depth))
                else if (statement.kind === "return") return { returned: true, value: statement.expression ? yield* this.evaluate(functions, statement.expression, variables, depth) : null }
                else if (statement.kind === "if") {
                    const condition = yield* this.evaluate(functions, statement.condition, variables, depth)
                    const result = yield* this.executeBlock(functions, condition ? statement.body : statement.otherwise, variables, depth)
                    if (result.returned) return result
                } else {
                    while (yield* this.evaluate(functions, statement.condition, variables, depth)) {
                        const result = yield* this.executeBlock(functions, statement.body, variables, depth)
                        if (result.returned) return result
                    }
                }
            } catch (error) {
                throw new Error(GameConstants.errors.lineError(
                    statement.line,
                    error instanceof Error ? error.message : String(error)
                ))
            }
        }
        return { returned: false, value: null }
    }

    private *evaluate(
        functions: Map<string, UserFunction>,
        expression: Expr,
        variables: Map<string, Value>,
        depth: number
    ): Execution {
        yield null
        if (expression.kind === "value") return expression.value
        if (expression.kind === "name") {
            if (!variables.has(expression.name)) {
                throw new Error(GameConstants.errors.unknownVariable(expression.name))
            }
            return variables.get(expression.name)!
        }
        if (expression.kind === "member") {
            const object = yield* this.evaluate(functions, expression.object, variables, depth)
            if (!(object instanceof ScannedObject) ||
                !["name", "x", "y"].includes(expression.name)) {
                throw new Error(GameConstants.errors.invalidScanObjectProperty(expression.name))
            }
            if (expression.name === "name") return object.name
            if (expression.name === "x") return object.x
            return object.y
        }
        if (expression.kind === "index") {
            const object = yield* this.evaluate(functions, expression.object, variables, depth)
            const index = yield* this.evaluate(functions, expression.index, variables, depth)
            if (!Array.isArray(object) || typeof index !== "number" ||
                !Number.isInteger(index) || index < 0 || index >= object.length) {
                throw new Error(GameConstants.errors.invalidScanResultIndex)
            }
            const result = object[index]
            if (!result) throw new Error(GameConstants.errors.invalidScanResultIndex)
            return result
        }
        if (expression.kind === "call") {
            const args: Value[] = []
            for (const arg of expression.args) args.push(yield* this.evaluate(functions, arg, variables, depth))
            if (expression.name === "wait") {
                if (args.length !== 1 || typeof args[0] !== "number" ||
                    !Number.isFinite(args[0] * 1000) || args[0] < 0) {
                    throw new Error(GameConstants.errors.waitSeconds)
                }
                yield { wait: args[0] * 1000 }
                return null
            }
            if (Object.hasOwn(this.commands, expression.name)) {
                const [min, max] = COMMAND_ARITY[expression.name]
                if (args.length < min || args.length > max) {
                    const count = min === max ? String(min) : `${min} to ${max}`
                    throw new Error(GameConstants.errors.commandArgumentCount(expression.name, count))
                }
                if (this.replay) {
                    const result = this.replay.results[this.replay.index++]
                    if (!result || result.name !== expression.name) throw new Error(GameConstants.errors.invalidRobotSave)
                    return restoreValue(result.value)
                }
                const execution = this.execution
                const value = this.commands[expression.name](...args)
                if (this.execution === execution) this.results.push({ name: expression.name, value: recordValue(value) })
                return value
            }
            return yield* this.callUser(functions, expression.name, args, depth + 1)
        }
        if (expression.kind === "unary") {
            const value = yield* this.evaluate(functions, expression.value, variables, depth)
            if (expression.op === "not") return !value
            if (typeof value !== "number") throw new Error(GameConstants.errors.unaryNumber)
            return expression.op === "-" ? -value : value
        }
        const left = yield* this.evaluate(functions, expression.left, variables, depth)
        if (expression.op === "and" && !left) return left
        if (expression.op === "or" && left) return left
        const right = yield* this.evaluate(functions, expression.right, variables, depth)
        switch (expression.op) {
            case "and": case "or": return right
            case "==": return left === right
            case "!=": return left !== right
        }
        if (typeof left !== "number" || typeof right !== "number") {
            throw new Error(GameConstants.errors.operatorRequiresNumbers(expression.op))
        }
        switch (expression.op) {
            case "+": return left + right
            case "-": return left - right
            case "*": return left * right
            case "/": if (right !== 0) return left / right; break
            case "%": if (right !== 0) return left % right; break
            case "<": return left < right
            case "<=": return left <= right
            case ">": return left > right
            case ">=": return left >= right
        }
        throw new Error(GameConstants.errors.divisionByZero)
    }
}
