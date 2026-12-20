import { MonitoringSession } from "../../application/session.js";
import { isVkb, type DeviceInfo, type InputSnapshot } from "../../domain/device.js";
import { controllerIndex, controllers, InputChanges } from "../../domain/flight-map.js";
import { deviceKey } from "../../domain/layout.js";
import { AxisPanel } from "./axis-panel.js";
import { ButtonPanel } from "./button-panel.js";
import { HatPanel } from "./hat-panel.js";
import { BlueprintEditor, type DeviceField } from "./blueprint-editor.js";
import { StatStrip } from "./stat-strip.js";
import { byId } from "./dom.js";

export type View = "panels" | "blueprint" | "flight";

function metadata(info: DeviceInfo) {
  const pages = info.layouts.flatMap((layout) => layout.vendorPages);
  return [
    deviceKey(info.vendorId, info.productId),
    isVkb(info.vendorId) ? "VKB" : "generic HID",
    `${info.layouts.length} input report${info.layouts.length === 1 ? "" : "s"}`,
    pages.length ? `vendor pages ${pages.map((p) => "0x" + p.toString(16)).join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

// Keep the primary panel IDs stable for existing links and apply a suffix
// to the second copy. Event handlers always address their own elements.
function fields(root: HTMLElement) {
  const nodes = new Map(Array.from(root.querySelectorAll<HTMLElement>("[id]"), (node) => [node.id, node]));
  const field: DeviceField = (name) => {
    const element = nodes.get(name);
    if (!element) throw new Error("Missing controller field " + name);
    return element;
  };
  const number = (index: number) => {
    for (const [id, node] of nodes) node.id = index ? id + "-2" : id;
  };
  return { field, number };
}

export function deviceView(info: DeviceInfo, close: () => void, showError: (message: string) => void) {
  const template = byId<HTMLTemplateElement>("device-template");
  const root = template.content.firstElementChild?.cloneNode(true) as HTMLElement;
  const { field, number } = fields(root);
  const session = new MonitoringSession(info);
  const changes = new InputChanges(info, 0.015);
  const name = controllers[controllerIndex(info)]?.name ?? info.productName;
  field("device-name").textContent = name;
  field("device-name").title = info.productName;
  field("device-meta").textContent = metadata(info);
  root.setAttribute("aria-label", name);
  field("disconnect").onclick = close;
  const activity = activityLabel(field("last-input"));
  field("reset").onclick = () => {
    session.reset();
    activity.reset();
  };
  const draw = panels(field, info, showError);
  function ingest(snapshot: InputSnapshot) {
    session.ingest(snapshot);
    const signals = changes.read(snapshot);
    if (signals.length) activity.record(signals.join(" · "), snapshot.at);
  }
  function paint(view: View, now: number) {
    activity.paint(now);
    if (view !== "flight") draw(view, session.report());
  }
  return { root, number, ingest, paint, show: (view: View) => show(field, view) };
}

function show(field: DeviceField, view: View) {
  field("dashboard").classList.toggle("hidden", view !== "panels");
  field("blueprint-view").classList.toggle("hidden", view !== "blueprint");
  field("reset").classList.toggle("hidden", view !== "panels");
}

function activityLabel(node: HTMLElement) {
  let last = "Waiting for input";
  let at = -Infinity;
  return {
    reset() {
      last = "Waiting for input";
      at = -Infinity;
    },
    record(label: string, time: number) {
      last = label;
      at = time;
    },
    paint(now: number) {
      const active = String(now - at < 480);
      if (node.dataset.active !== active) node.dataset.active = active;
      if (node.textContent !== last) node.textContent = node.title = last;
    },
  };
}

function panels(field: DeviceField, info: DeviceInfo, showError: (message: string) => void) {
  const stats = new StatStrip(field("stats"));
  const axes = new AxisPanel(field("axes"));
  const buttons = new ButtonPanel(field("buttons"));
  const hats = new HatPanel(field("hats"));
  const editor = new BlueprintEditor(field, info, showError);
  return (view: View, report: ReturnType<MonitoringSession["report"]>) => {
    if (view === "blueprint") return editor.update(report);
    stats.update(report);
    axes.update(report.axes);
    buttons.update(report.buttons);
    hats.update(report.hats);
  };
}
