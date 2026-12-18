import { describe, expect, it } from "vitest"
import PublicChat from "../main/PublicChat"

describe("public chat filters", () => {
    it("matches case-insensitively and preserves message order", () => {
        const chat = new PublicChat()
        chat.print("[Hint]: Watch out")
        chat.print("Enemy nearby")
        chat.print("[HINT]: Find cover")

        expect(chat.getFilteredText("hint")).toBe(
            "[Hint]: Watch out\n[HINT]: Find cover"
        )
    })

    it("returns all messages for an empty or whitespace-only filter", () => {
        const chat = new PublicChat()
        chat.print("one\ntwo")

        expect(chat.getFilteredText("")).toBe("one\ntwo")
        expect(chat.getFilteredText("  ")).toBe("one\ntwo")
    })

    it("notifies subscribers for each line and stops after unsubscribe", () => {
        const chat = new PublicChat()
        const messages: string[] = []
        const unsubscribe = chat.subscribe(message => messages.push(message))

        chat.print("one\ntwo")
        unsubscribe()
        chat.print("three")

        expect(messages).toEqual(["one", "two"])
    })
})
