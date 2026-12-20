import type { Object3D } from "three";
import { deviceLimit } from "../../application/devices.js";
import type { DeviceInfo, InputSnapshot } from "../../domain/device.js";
import {
  InputChanges,
  controllers,
  controllerIndex,
  games,
  missingInputs,
  parseBindings,
  type Bindings,
  type Game,
} from "../../domain/flight-map.js";
import { loadBindings, saveBindings, exportBindings } from "../../infrastructure/flight-store.js";
import mcguMap from "../../maps/mcg-ultimate.json";
import stecsMap from "../../maps/stecs-max-mk2.json";
import * as view from "../model/view.js";
import { byId, el } from "./dom.js";
import "../styles/flight.css";

const ui = <T extends HTMLElement = HTMLElement>(name: string) => byId<T>("flight-" + name);
const field = (id: string) => ui<HTMLInputElement>(id);
const game = ui<HTMLSelectElement>("game"),
  slots = ui<HTMLSelectElement>("slots");
const input = field("input"),
  action = field("action"),
  search = field("search");
const say = (text: string) => {
  ui("status").textContent = text;
};
const entries = view.groups.map((items, index) =>
  items
    .flatMap((obj) => {
      const directions: string[] = obj.userData.slots;
      return directions.map((slot) => ({ obj, slot, id: [controllers[index].id, obj.name, slot].join("/") }));
    })
    .sort((a, b) => Number(a.obj.name === "Grip") - Number(b.obj.name === "Grip")),
);
type Row = (typeof entries)[number][number];
const ids = new Set(entries.flat().map((r) => r.id));
const data = loadBindings(ids);
const presetFiles = {
  mcgu: { label: "MCG Ultimate", file: mcguMap },
  stecs: { label: "STECS", file: stecsMap },
};
const presets = controllers.map(({ id }, i) => {
  const { label, file } = presetFiles[id];
  const bindings = parseBindings(file, new Set(entries[i].map((row) => row.id)));
  return { label, bindings };
});
const presetButton = ui<HTMLButtonElement>("preset");
let index = 0,
  current: Row,
  guiding = false,
  connected: DeviceInfo | undefined,
  detector: InputChanges | null = null;
let devices: readonly DeviceInfo[] = [];
const rows = () => entries[index];
const name = (r: Row) => r.obj.name + (r.slot === "Press" ? "" : " · " + r.slot);
const saved = (r: Row) => data[r.id] ?? { input: "" };
const assignment = (r: Row) => saved(r)[game.value as Game] ?? "";
const dirty = () => input.value !== saved(current).input || action.value !== assignment(current);
const summary = (r: Row) => [saved(r).input, assignment(r)].filter(Boolean).join(" · ");
const candidates = new Set<string>();

function button(text: string, click: () => void) {
  const b = el("button", { className: "btn" }, text);
  b.onclick = click;
  return b;
}

function list() {
  const q = search.value.toLowerCase().replaceAll(" ", "");
  const visible = rows().filter((r) => (name(r) + summary(r)).toLowerCase().replaceAll(" ", "").includes(q));
  const host = ui("list");
  const scroll = host.scrollTop;
  const buttons = visible.map((r) => {
    const b = button(name(r), () => select(r));
    b.setAttribute("aria-pressed", String(r === current));
    b.append(el("span", {}, summary(r) || "—"));
    return b;
  });
  host.replaceChildren(...buttons);
  host.scrollTop = scroll;
  const chosen = host.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (chosen && !q) {
    const delta = chosen.getBoundingClientRect().top - host.getBoundingClientRect().top;
    if (delta < 0 || delta + chosen.offsetHeight > host.clientHeight) host.scrollTop += delta;
  }
  if (!visible.length) host.textContent = "No matching controls";
  ui("count").textContent =
    rows().filter((r) => saved(r).input).length + " / " + rows().length + " identified";
  updatePresetButton();
}

function updatePresetButton() {
  const { label, bindings } = presets[index];
  presetButton.hidden = !bindings;
  if (!bindings) return;
  presetButton.textContent = `Load ${label} preset`;
  presetButton.disabled = !Object.keys(bindings).some((id) => !data[id]?.input);
  presetButton.title = presetButton.disabled
    ? "All preset inputs are mapped"
    : "Fill blank inputs and keep saved assignments";
}

function pins() {
  view.annotate(
    view.groups[index].map((obj) => {
      const values = rows()
        .filter((r) => r.obj === obj && saved(r).input)
        .map((r) => saved(r).input);
      return [obj, values.length > 1 ? values[0] + " +" + (values.length - 1) : (values[0] ?? "")];
    }),
  );
}

function instruction(r: Row) {
  const s = r.slot;
  if (s === "Press") return "Press";
  if (s.endsWith("lockwise")) return "Turn " + s.toLowerCase();
  if (s.includes("Stage")) return "Pull to " + s;
  if (r.obj.name === "Mode") return "Turn to position " + s;
  if (s === "Pull") return "Squeeze";
  if (s === "Low" || s === "High") return s === "Low" ? "Squeeze partway" : "Squeeze fully";
  if (s === "Axis" && r.obj.name === "Brake lever") return "Squeeze and release";
  if (s === "Axis" && r.obj.name === "Thumb axis") return "Turn the dial";
  if (s === "Axis") return "Move back and forth";
  if (s === "Twist") return "Twist the grip";
  if (s === "Click") return "Pull until it clicks";
  return "Move · " + s;
}

function resetCapture() {
  ui("signals").replaceChildren();
  candidates.clear();
  detector?.resetAxes();
}

function select(r: Row, zoom = true, mark = true) {
  current = r;
  slots.replaceChildren(...(r.obj.userData.slots as string[]).map((s) => new Option(s, s)));
  slots.value = r.slot;
  ui("tip").hidden = true;
  ui("name").textContent = r.obj.name;
  ui("prompt").textContent = guiding ? instruction(r) : "Selected control";
  ui("action-label").textContent = game.value;
  input.value = saved(r).input;
  action.value = assignment(r);
  resetCapture();
  ui("guide").textContent = guiding ? "Finish" : "Calibrate";
  ui("skip").hidden = ui("retry").hidden = !guiding;
  ui("save").textContent = guiding ? "Save & next" : "Save";
  view.highlight(r.obj, r.slot, guiding, zoom || guiding, mark);
  list();
  if (guiding)
    say(
      connected
        ? "Move the highlighted control, then confirm its input."
        : "Connect the matching VKB or enter its input manually.",
    );
}

function status() {
  const full = devices.length === deviceLimit;
  ui("connect").textContent = connected ? "Connected" : full ? "Both slots in use" : "Connect VKB";
  ui<HTMLButtonElement>("connect").disabled = !!connected || full;
  say(
    connected ? "Listening · Drag to rotate · Scroll to zoom" : "Preview · Drag to rotate · Scroll to zoom",
  );
}

function syncDevice() {
  const match = devices.find((info) => controllerIndex(info) === index);
  if (connected === match && detector) return;
  connected = match;
  detector = connected ? new InputChanges(connected) : null;
  resetCapture();
  status();
  if (connected && !guiding && !dirty() && !rows().some((r) => saved(r).input)) toggleGuide();
}

export function selectedProduct() {
  return controllers[index].pid;
}

function change(i: number) {
  guiding = false;
  index = i;
  search.value = "";
  view.show(i);
  ui("stick").setAttribute("aria-pressed", String(!i));
  ui("throttle").setAttribute("aria-pressed", String(!!i));
  ui("panel").textContent = i ? "STEM" : "Brake";
  ui("atem").hidden = ui("thumb").hidden = !i;
  ui("title").textContent = controllers[i].name;
  select(rows()[0], false, false);
  pins();
  detector = null;
  syncDevice();
}

function advance() {
  const next = rows()
    .slice(rows().indexOf(current) + 1)
    .find((r) => !saved(r).input);
  if (next) return select(next);
  guiding = false;
  select(current, false);
  say("Pass complete. Calibrate again to revisit skipped inputs.");
}

function save() {
  const value = input.value.trim();
  if (guiding && !value) return say("Press the highlighted control or skip it.");
  const next = {
    ...saved(current),
    input: /^\d+$/.test(value) ? "Button " + value : value,
    [game.value]: action.value.trim(),
  };
  data[current.id] = next;
  input.value = next.input;
  action.value = assignment(current);
  const stored = saveBindings(data);
  pins();
  if (guiding) advance();
  else {
    list();
    say("Saved in this browser");
  }
  if (!stored) say("Storage unavailable. Export the map before closing.");
}

function capture(signal: string) {
  if (candidates.has(signal)) return;
  candidates.add(signal);
  const pick = () => {
    input.value = signal;
    for (const b of ui("signals").children) b.setAttribute("aria-pressed", String(b.textContent === signal));
  };
  ui("signals").append(button(signal, pick));
  if (candidates.size === 1) pick();
  const duplicate = rows().find((r) => r !== current && saved(r).input === signal);
  if (duplicate) say(signal + " also maps to " + name(duplicate));
  else if (candidates.size > 1) say("Several inputs detected. Choose the one to save.");
}

export function receive(source: DeviceInfo, snapshot: InputSnapshot) {
  if (!detector || source !== connected) return;
  const signals = detector.read(snapshot);
  if (!signals.length) return;
  say(signals.join(" · "));
  if (guiding) signals.forEach(capture);
  else if (!dirty()) {
    const match = rows().find((r) => signals.includes(saved(r).input));
    if (match && match !== current) select(match);
    else if (match) view.highlight(match.obj, match.slot, false, true);
  }
}

function applyMap(next: Bindings, message: string) {
  Object.assign(data, next);
  select(current, false);
  pins();
  say(saveBindings(data) ? message : "Storage unavailable. Export the map before closing.");
}

function loadPreset() {
  const { label, bindings } = presets[index];
  if (!bindings) return;
  const additions = missingInputs(data, bindings);
  const count = Object.keys(additions).length;
  if (!count || (dirty() && !confirm(`Discard the unsaved edit and fill blank ${label} inputs?`))) return;
  guiding = false;
  applyMap(additions, `${label} preset loaded · ${count} added · Saved assignments kept`);
}

async function importMap() {
  try {
    const file = field("file").files?.[0];
    const next = file && file.size <= 500000 ? parseBindings(JSON.parse(await file.text()), ids) : null;
    if (!next || !Object.keys(next).length) return say("Choose a valid VKB Scope 3D map.");
    if (!confirm("Merge this map and replace matching entries?")) return;
    applyMap(next, "Map imported");
  } catch {
    say("Could not read this map.");
  } finally {
    field("file").value = "";
  }
}

function hover(obj: Object3D | null, e: PointerEvent) {
  const tip = ui("tip");
  tip.hidden = !obj;
  if (!obj) return;
  const bindings = rows()
    .filter((r) => r.obj === obj && summary(r))
    .map((r) => r.slot + " · " + summary(r));
  tip.textContent = [obj.name, ...bindings].join("\n");
  const target = e.target as HTMLElement;
  tip.style.left = Math.max(4, Math.min(e.offsetX + 12, target.clientWidth - 228)) + "px";
  tip.style.top = Math.max(4, Math.min(e.offsetY + 10, target.clientHeight - tip.offsetHeight)) + "px";
}

function toggleGuide() {
  guiding = !guiding;
  search.value = "";
  select(guiding ? (rows().find((r) => !saved(r).input) ?? current) : current);
  if (!guiding) status();
}

function choose(obj: Object3D, slot?: string) {
  const row = rows().find((r) => r.obj === obj && (!slot || r.slot === slot));
  if (row) select(row, !!slot);
}

function cameraButtons() {
  ui("focus").onclick = view.focus;
  ui("face").onclick = view.face;
  ui("rear").onclick = view.rearView;
  ui("overview").onclick = view.overview;
  ui("panel").onclick = view.panel;
  ui("atem").onclick = view.atemView;
  ui("thumb").onclick = view.thumbView;
}

function setup() {
  cameraButtons();
  game.replaceChildren(...games.map((s) => new Option(s, s)));
  ui("guide").onclick = toggleGuide;
  presetButton.onclick = loadPreset;
  ui("skip").onclick = advance;
  ui("retry").onclick = () => {
    select(current);
    input.value = "";
    say("Ready for another press");
  };
  ui("save").onclick = save;
  ui("stick").onclick = () => change(0);
  ui("throttle").onclick = () => change(1);
  game.onchange = () => {
    action.value = assignment(current);
    ui("action-label").textContent = game.value;
    list();
  };
  search.oninput = list;
  slots.onchange = () => choose(current.obj, slots.value);
  view.picking((obj) => choose(obj), hover);
  ui("export").onclick = () => exportBindings(data);
  ui("import").onclick = () => field("file").click();
  field("file").onchange = importMap;
}
setup();

export function display(visible: boolean, live: readonly DeviceInfo[]) {
  view.setVisible(visible);
  devices = live;
  if (!visible) {
    detector = null;
    return;
  }
  if (!current) {
    const first = live.map(controllerIndex).find((i) => i >= 0) ?? 0;
    change(location.hash === "#stecs" ? 1 : first);
  } else syncDevice();
}
