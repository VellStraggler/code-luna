import { afterEach, describe, expect, it, vi } from "vitest"
import FactoryGUI from "../gui/FactoryGUI"
import { BlockDefinition } from "../bots/parts-and-blocks/BlockDefinition"
import { PartDefinition } from "../bots/parts-and-blocks/PartDefinition"

class Element {
    className = ""
    textContent = ""
    disabled = false
    style: Record<string, string> = {}
    children: Element[] = []
    classList = { toggle: vi.fn() }
    listeners: Record<string, () => void> = {}
    append(...children: Element[]) { this.children.push(...children) }
    addEventListener(name: string, callback: (event: any) => void) {
        this.listeners[name] = () => callback({ stopPropagation() {}, preventDefault() {} })
    }
    click() { if (!this.disabled) this.listeners.click?.() }
    remove() {}
}

function createGUI() {
    vi.stubGlobal("document", { createElement: () => new Element() })
    const scene: any = { textures: { exists: () => true }, events: { once: vi.fn() }, cancelAction: vi.fn() }
    const gui: any = new FactoryGUI(scene, new Element() as any)
    const factory: any = {
        selectedBlock: BlockDefinition.frame,
        selectedParts: new Set([PartDefinition.partCpu, PartDefinition.partDrill]),
        isOutputBlocked: () => false,
        getPrintCost: () => ({ gas: 0, stone: 0 })
    }
    gui.setFactory(factory)
    return { gui, factory }
}

afterEach(() => vi.unstubAllGlobals())

describe("factory GUI block selection", () => {
    it("clears parts that exceed the newly selected block's capacity", () => {
        const { gui, factory } = createGUI()
        gui.blockButtons.get(BlockDefinition.aluminum).click()
        expect(factory.selectedBlock).toBe(BlockDefinition.aluminum)
        expect(factory.selectedParts.size).toBe(0)
        expect(gui.blockLabel.textContent).toBe("Block type: Aluminum, Storage: 2")
        expect(gui.partLabel.textContent).toBe("Parts (0/1):")
        expect(gui.partButtons.get(PartDefinition.partCpu).classList.toggle).toHaveBeenLastCalledWith("selected", false)
    })

    it("deselects the selected block and disables part selection without one", () => {
        const { gui, factory } = createGUI()
        gui.blockButtons.get(BlockDefinition.frame).click()
        expect(factory.selectedBlock).toBeNull()
        expect(factory.selectedParts.size).toBe(0)
        expect(gui.blockLabel.textContent).toBe("Block type: None, Storage: 0")
        expect(gui.partLabel.textContent).toBe("Parts (0/0):")
        expect(gui.partButtons.get(PartDefinition.partCpu).disabled).toBe(true)
        expect(gui.status.textContent).toBe("Select a block first.")
    })

    it("retains the selection when it fits", () => {
        const { gui, factory } = createGUI()
        gui.blockButtons.get(BlockDefinition.sleek).click()
        expect([...factory.selectedParts]).toEqual([PartDefinition.partCpu, PartDefinition.partDrill])
        expect(gui.blockLabel.textContent).toBe("Block type: Sleek, Storage: 1")
        expect(gui.partLabel.textContent).toBe("Parts (2/2): CPU, Drill")
    })

    it("updates names when parts change and formats multiword names", () => {
        const { gui } = createGUI()
        expect(gui.blockLabel.textContent).toBe("Block type: Frame, Storage: 0.5")
        expect(gui.partLabel.textContent).toBe("Parts (2/4): CPU, Drill")
        gui.partButtons.get(PartDefinition.partCpu).click()
        gui.partButtons.get(PartDefinition.partTransmitter).click()
        gui.partButtons.get(PartDefinition.partQR).click()
        expect(gui.partLabel.textContent).toBe("Parts (3/4): Drill, Radio Transmitter, QR")
        gui.blockButtons.get(BlockDefinition.wheel).click()
        expect(gui.blockLabel.textContent).toBe("Block type: Wheel, Storage: 0")
        expect(gui.partLabel.textContent).toBe("Parts (0/0):")
    })

    it("limits part selection while allowing deselection and replacement", () => {
        const { gui, factory } = createGUI()
        gui.blockButtons.get(BlockDefinition.sleek).click()
        const cpu = gui.partButtons.get(PartDefinition.partCpu)
        const drill = gui.partButtons.get(PartDefinition.partDrill)
        const transmitter = gui.partButtons.get(PartDefinition.partTransmitter)
        expect(cpu.disabled).toBe(false)
        expect(drill.disabled).toBe(false)
        expect(transmitter.disabled).toBe(true)
        transmitter.click()
        transmitter.listeners.click()
        expect([...factory.selectedParts]).toEqual([PartDefinition.partCpu, PartDefinition.partDrill])
        cpu.click()
        expect(transmitter.disabled).toBe(false)
        transmitter.click()
        expect([...factory.selectedParts]).toEqual([PartDefinition.partDrill, PartDefinition.partTransmitter])
        expect(cpu.disabled).toBe(true)
        expect(gui.partLabel.textContent).toBe("Parts (2/2): Drill, Radio Transmitter")
    })

    it("replaces a selected part when the block has one part slot", () => {
        const { gui, factory } = createGUI()
        factory.selectedBlock = BlockDefinition.aluminum
        factory.selectedParts.clear()
        gui.update()
        const cpu = gui.partButtons.get(PartDefinition.partCpu)
        const drill = gui.partButtons.get(PartDefinition.partDrill)

        cpu.click()
        expect([...factory.selectedParts]).toEqual([PartDefinition.partCpu])
        expect(drill.disabled).toBe(false)
        drill.click()

        expect([...factory.selectedParts]).toEqual([PartDefinition.partDrill])
        expect(cpu.disabled).toBe(false)
        expect(gui.partLabel.textContent).toBe("Parts (1/1): Drill")
    })

    it("disables all part choices for a block with no part slots", () => {
        const { gui, factory } = createGUI()
        gui.blockButtons.get(BlockDefinition.wheel).click()
        const cpu = gui.partButtons.get(PartDefinition.partCpu)
        expect(cpu.disabled).toBe(true)
        cpu.listeners.click()
        expect(factory.selectedParts.size).toBe(0)
        gui.blockButtons.get(BlockDefinition.frame).click()
        expect(cpu.disabled).toBe(false)
        cpu.click()
        expect(factory.selectedParts.has(PartDefinition.partCpu)).toBe(true)
    })
})
