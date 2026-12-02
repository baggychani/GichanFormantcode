import { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import type { ApplicationState } from "../../../ipc/protocol";
import type { DrawPoint, DrawTool, LeftPanel, Tool } from "./types";

export type PlotShortcutOptions = {
  // Dialogs, panels, status
  shortcutHelpOpen: boolean;
  setShortcutHelpOpen: Dispatch<SetStateAction<boolean>>;
  setLeftPanel: (panel: LeftPanel) => void;
  setLeftOpen: Dispatch<SetStateAction<boolean>>;
  setRightOpen: Dispatch<SetStateAction<boolean>>;
  setMessage: (message: string) => void;
  // Tool modes
  tool: Tool;
  setTool: (tool: Tool) => void;
  toggleRulerMode: () => void;
  toggleLabelMode: () => void;
  toggleDrawMode: () => void;
  rulerSettingsOpen: boolean;
  setRulerSettingsOpen: (open: boolean) => void;
  resetTransientRuler: () => void;
  // Drawing
  drawTool: DrawTool | null;
  drawingPoints: DrawPoint[];
  setDrawingPoints: Dispatch<SetStateAction<DrawPoint[]>>;
  setDrawHover: (hover: null) => void;
  drawEditorOpen: boolean;
  finishDrawLine: (points: DrawPoint[]) => void;
  finishDrawPolygon: (points: DrawPoint[]) => void;
  exitDrawMode: () => void;
  activateDrawTool: (tool: DrawTool) => void;
  // Layer selection
  selectedLayer: string;
  selectedLayers: ReadonlySet<string>;
  copySelectedLayerDesign: () => void;
  pasteLayerDesign: () => void;
  clearLayerSelection: () => void;
  // Files and window actions
  sources: ApplicationState["sources"];
  canNavigate: boolean;
  navigatingRef: { current: boolean };
  currentSourcePosition: number;
  navigateByPosition: (position: number) => void;
  saveProject: () => void;
  openComparePlot: () => void;
};

const EDITABLE = "input, textarea, select, [contenteditable='true']";
/** Enter still finishes a drawing from single-line inputs such as the toolbar. */
const MULTILINE_EDITABLE = "textarea, select, [contenteditable='true']";
const DRAW_TOOL_KEYS = new Map<string, DrawTool>([
  ["1", "line"],
  ["2", "area"],
  ["3", "text"],
  ["4", "reference"],
  ["5", "legend"],
]);

function isInEditable(target: EventTarget | null, selector = EDITABLE): boolean {
  return target instanceof Element && target.closest(selector) !== null;
}

function isHelpKey(event: KeyboardEvent): boolean {
  return event.key === "?" || (event.shiftKey && event.key === "/");
}

function handlePlotShortcut(event: KeyboardEvent, o: PlotShortcutOptions): void {
  if (o.shortcutHelpOpen) {
    if (isHelpKey(event)) {
      event.preventDefault();
      o.setShortcutHelpOpen(false);
    }
    return;
  }

  const modifier = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (modifier && key === "s") {
    if (!isInEditable(event.target)) {
      event.preventDefault();
      o.saveProject();
    }
    return;
  }
  if (modifier && key === "c") {
    if (isInEditable(event.target) || !o.selectedLayer) return;
    event.preventDefault();
    o.copySelectedLayerDesign();
    return;
  }
  if (modifier && key === "v") {
    if (isInEditable(event.target)) return;
    if (!o.selectedLayer && o.selectedLayers.size === 0) return;
    event.preventDefault();
    o.pasteLayerDesign();
    return;
  }

  const drawingPath = o.tool === "draw" && (o.drawTool === "line" || o.drawTool === "area");
  if (drawingPath && modifier && key === "z") {
    event.preventDefault();
    o.setDrawingPoints((previous) => previous.slice(0, -1));
    o.setMessage(o.drawTool === "area" ? "현재 영역의 마지막 점을 되돌렸습니다." : "현재 선의 마지막 점을 되돌렸습니다.");
    return;
  }
  if (drawingPath && event.key === "Escape") {
    event.preventDefault();
    if (o.drawingPoints.length > 0) {
      o.setDrawingPoints([]);
      o.setDrawHover(null);
      o.setMessage(o.drawTool === "area" ? "영역 그리기를 취소했습니다." : "선 그리기를 취소했습니다.");
    } else {
      o.exitDrawMode();
      o.setMessage("그리기 모드를 종료했습니다.");
    }
    return;
  }
  if (o.tool === "draw" && (event.key === "Enter" || event.key === "Return")) {
    if (o.drawEditorOpen || isInEditable(event.target, MULTILINE_EDITABLE)) return;
    event.preventDefault();
    if (o.drawTool === "area") o.finishDrawPolygon(o.drawingPoints);
    else if (o.drawTool === "line") o.finishDrawLine(o.drawingPoints);
    return;
  }

  // Everything below is a plain key, never typed into a field.
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (isInEditable(event.target)) return;

  if (key === "a") {
    event.preventDefault();
    o.setLeftPanel("analysis");
    return;
  }
  if (key === "d") {
    event.preventDefault();
    o.setLeftPanel("global-design");
    return;
  }
  if (key === "m") {
    if (o.sources.filter((source) => !source.is_combined).length < 2) return;
    event.preventDefault();
    o.openComparePlot();
    return;
  }
  if (isHelpKey(event)) {
    event.preventDefault();
    o.setShortcutHelpOpen((previous) => !previous);
    return;
  }
  if (event.key === "`" || event.code === "Backquote") {
    event.preventDefault();
    o.setLeftOpen((previous) => !previous);
    o.setRightOpen((previous) => !previous);
    return;
  }
  if (key === "r") {
    event.preventDefault();
    o.toggleRulerMode();
    return;
  }
  if (key === "t") {
    event.preventDefault();
    o.toggleLabelMode();
    return;
  }
  if (key === "p") {
    event.preventDefault();
    o.toggleDrawMode();
    return;
  }

  if (event.key === "Escape") {
    if (o.tool === "ruler") {
      event.preventDefault();
      o.resetTransientRuler();
      o.setRulerSettingsOpen(false);
      return;
    }
    if (o.rulerSettingsOpen) {
      event.preventDefault();
      o.setRulerSettingsOpen(false);
      return;
    }
    if (o.tool === "draw") {
      event.preventDefault();
      o.exitDrawMode();
      return;
    }
    if (o.tool === "label") {
      event.preventDefault();
      o.setTool("select");
      return;
    }
    if (o.selectedLayer || o.selectedLayers.size > 0) {
      event.preventDefault();
      o.clearLayerSelection();
      return;
    }
  }

  const drawToolForKey = DRAW_TOOL_KEYS.get(event.key);
  if (o.tool === "draw" && drawToolForKey) {
    event.preventDefault();
    o.activateDrawTool(drawToolForKey);
    return;
  }
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    o.navigateByPosition(event.key === "Home" ? 0 : o.sources.length - 1);
    return;
  }
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (!o.canNavigate || o.navigatingRef.current) return;
  event.preventDefault();
  o.navigateByPosition(o.currentSourcePosition + (event.key === "ArrowLeft" ? -1 : 1));
}

/**
 * Plot window keyboard shortcuts. The listener is registered once and reads
 * the latest values from a ref, so callers can pass fresh closures each render.
 */
export function usePlotShortcuts(options: PlotShortcutOptions): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handlePlotShortcut(event, optionsRef.current);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
