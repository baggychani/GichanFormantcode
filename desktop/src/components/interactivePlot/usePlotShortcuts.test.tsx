import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ApplicationState } from "../../../ipc/protocol";
import { type PlotShortcutOptions, usePlotShortcuts } from "./usePlotShortcuts";

const sources: ApplicationState["sources"] = [
  { index: 0, name: "첫째.tsv", path: "C:/자료/첫째.tsv", has_f3: false, is_combined: false, is_pre_lobanov: false },
  { index: 1, name: "둘째.tsv", path: "C:/자료/둘째.tsv", has_f3: false, is_combined: false, is_pre_lobanov: false },
];

function createOptions(overrides: Partial<PlotShortcutOptions> = {}): PlotShortcutOptions {
  return {
    shortcutHelpOpen: false,
    setShortcutHelpOpen: vi.fn(),
    setLeftPanel: vi.fn(),
    setLeftOpen: vi.fn(),
    setRightOpen: vi.fn(),
    setMessage: vi.fn(),
    tool: "select",
    setTool: vi.fn(),
    toggleRulerMode: vi.fn(),
    toggleLabelMode: vi.fn(),
    toggleDrawMode: vi.fn(),
    rulerSettingsOpen: false,
    setRulerSettingsOpen: vi.fn(),
    resetTransientRuler: vi.fn(),
    drawTool: "line",
    drawingPoints: [],
    setDrawingPoints: vi.fn(),
    setDrawHover: vi.fn(),
    drawEditorOpen: false,
    finishDrawLine: vi.fn(),
    finishDrawPolygon: vi.fn(),
    exitDrawMode: vi.fn(),
    activateDrawTool: vi.fn(),
    selectedLayer: "",
    selectedLayers: new Set(),
    copySelectedLayerDesign: vi.fn(),
    pasteLayerDesign: vi.fn(),
    clearLayerSelection: vi.fn(),
    sources,
    canNavigate: true,
    navigatingRef: { current: false },
    currentSourcePosition: 0,
    navigateByPosition: vi.fn(),
    saveProject: vi.fn(),
    openComparePlot: vi.fn(),
    ...overrides,
  };
}

function setup(overrides: Partial<PlotShortcutOptions> = {}) {
  const options = createOptions(overrides);
  const hook = renderHook((props: PlotShortcutOptions) => usePlotShortcuts(props), {
    initialProps: options,
  });
  return { options, ...hook };
}

function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

function appendInput(tag: "input" | "textarea" = "input") {
  const field = document.createElement(tag);
  document.body.appendChild(field);
  return field;
}

describe("usePlotShortcuts", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("moves between files with arrows, Home and End", () => {
    const { options } = setup({ currentSourcePosition: 0 });

    expect(press("ArrowRight").defaultPrevented).toBe(true);
    press("End");
    press("Home");

    expect(options.navigateByPosition).toHaveBeenNthCalledWith(1, 1);
    expect(options.navigateByPosition).toHaveBeenNthCalledWith(2, 1);
    expect(options.navigateByPosition).toHaveBeenNthCalledWith(3, 0);
  });

  it("does not navigate while a navigation is already in flight", () => {
    const { options } = setup({ navigatingRef: { current: true } });

    press("ArrowRight");

    expect(options.navigateByPosition).not.toHaveBeenCalled();
  });

  it("reads the latest values after a rerender without re-registering", () => {
    const addListener = vi.spyOn(window, "addEventListener");
    const { options, rerender } = setup({ currentSourcePosition: 0 });
    const next = createOptions({ currentSourcePosition: 1 });

    rerender(next);
    press("ArrowLeft");

    expect(next.navigateByPosition).toHaveBeenCalledWith(0);
    expect(options.navigateByPosition).not.toHaveBeenCalled();
    expect(addListener.mock.calls.filter(([type]) => type === "keydown")).toHaveLength(1);
    addListener.mockRestore();
  });

  it("ignores single-key shortcuts while typing in a field", () => {
    const { options } = setup();
    const field = appendInput();

    press("r", {}, field);
    expect(options.toggleRulerMode).not.toHaveBeenCalled();

    press("r");
    expect(options.toggleRulerMode).toHaveBeenCalledOnce();
  });

  it("saves the project with Ctrl+S except from inside a field", () => {
    const { options } = setup();
    const field = appendInput();

    press("s", { ctrlKey: true }, field);
    expect(options.saveProject).not.toHaveBeenCalled();

    expect(press("s", { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(options.saveProject).toHaveBeenCalledOnce();
  });

  it("switches draw tools by number only in draw mode", () => {
    const { options, rerender } = setup({ tool: "select" });

    press("4");
    expect(options.activateDrawTool).not.toHaveBeenCalled();

    const drawing = createOptions({ tool: "draw" });
    rerender(drawing);
    press("4");
    press("5");

    expect(drawing.activateDrawTool).toHaveBeenNthCalledWith(1, "reference");
    expect(drawing.activateDrawTool).toHaveBeenNthCalledWith(2, "legend");
  });

  it("cancels the line in progress before leaving draw mode on Escape", () => {
    const { options, rerender } = setup({
      tool: "draw",
      drawTool: "line",
      drawingPoints: [{ x: 1, y: 2 }],
    });

    press("Escape");
    expect(options.setDrawingPoints).toHaveBeenCalledWith([]);
    expect(options.setDrawHover).toHaveBeenCalledWith(null);
    expect(options.exitDrawMode).not.toHaveBeenCalled();

    const empty = createOptions({ tool: "draw", drawTool: "line", drawingPoints: [] });
    rerender(empty);
    press("Escape");
    expect(empty.exitDrawMode).toHaveBeenCalledOnce();
  });

  it("finishes an area on Enter, even from a single-line input", () => {
    const points = [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }];
    const { options } = setup({ tool: "draw", drawTool: "area", drawingPoints: points });

    press("Enter", {}, appendInput("input"));
    expect(options.finishDrawPolygon).toHaveBeenCalledWith(points);

    press("Enter", {}, appendInput("textarea"));
    expect(options.finishDrawPolygon).toHaveBeenCalledOnce();
  });

  it("only listens for the help key while the help dialog is open", () => {
    const { options } = setup({ shortcutHelpOpen: true });

    press("r");
    press("?");

    expect(options.toggleRulerMode).not.toHaveBeenCalled();
    expect(options.setShortcutHelpOpen).toHaveBeenCalledWith(false);
  });

  it("opens compare mode only with two or more real files", () => {
    const combinedOnly: ApplicationState["sources"] = [
      sources[0],
      { ...sources[1], is_combined: true },
    ];
    const { options, rerender } = setup({ sources: combinedOnly });

    press("m");
    expect(options.openComparePlot).not.toHaveBeenCalled();

    const twoFiles = createOptions();
    rerender(twoFiles);
    press("m");
    expect(twoFiles.openComparePlot).toHaveBeenCalledOnce();
  });
});
