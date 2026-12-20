import { controllers, type Bindings, type Game } from "../../domain/flight-map.js";
import {
  actionCount, identifyController, unmatched, type Controller, type GameDevice, type GameProfile,
} from "../../domain/game-inputs.js";
import type { FlightMap } from "../../infrastructure/flight-store.js";
import { readGameFile, type GameFile } from "../../infrastructure/game-xml.js";
import { byId, el } from "./dom.js";
import "../styles/keybinds.css";

interface Options {
  map: FlightMap;
  missing: (controller: Controller) => Bindings;
  apply: (profiles: GameProfile[], additions: Bindings) => boolean;
}

interface Source {
  game: Game;
  device: GameDevice;
  target: HTMLSelectElement;
  detail: HTMLDetailsElement;
}

const dialog = byId<HTMLDialogElement>("keybinds");
const files = byId<HTMLInputElement>("keybinds-files");
const presets = byId<HTMLInputElement>("keybinds-presets");
const apply = byId<HTMLButtonElement>("keybinds-apply");
const sources = byId("keybinds-sources");
const errors = byId("keybinds-errors");
const total = byId("keybinds-total");
let dialogSession = 0;

function sourceRow(game: Game, device: GameDevice, host: HTMLElement, update: () => void): Source {
  const target = el("select");
  const detail = el("details");
  const name = device.name.split("{")[0].trim();
  const label = [device.id, name !== device.id ? name : ""].filter(Boolean).join(" · ");
  target.setAttribute("aria-label", game + " " + label);
  target.add(new Option("Skip device", ""));
  for (const c of controllers) target.add(new Option(c.name, c.id));
  target.value = identifyController(device.name) ?? "";
  target.onchange = update;
  const row = el("div", { className: "keybinds-device" }, [el("span", { title: label }, label), target]);
  host.append(row, detail);
  return { game, device, target, detail };
}

function describe(source: Source, mapped: string[]) {
  const { inputs, unsupported } = source.device;
  const unplaced = new Set(unmatched(inputs, mapped));
  const count = Object.values(inputs).flat().length;
  const label = [count + (count === 1 ? " action" : " actions")];
  if (source.target.value && unplaced.size) label.push(unplaced.size + " unmapped");
  if (unsupported.size) label.push(unsupported.size + " unsupported");
  const rows = el("div", { className: "keybinds-preview" });
  for (const [input, actions] of Object.entries(inputs)) {
    const missing = unplaced.has(input) && !!source.target.value;
    const key = el("span", {}, missing ? input + " · Unmapped" : input);
    const row = el("div", { className: missing ? "unplaced" : "" }, [key, actions.join(" · ")]);
    if (missing) rows.prepend(row);
    else rows.append(row);
  }
  for (const code of unsupported) rows.append(el("div", { className: "unplaced" }, "Skipped " + code));
  source.detail.replaceChildren(el("summary", {}, label.join(" · ")), rows);
}

function deviceInputs(data: Bindings, id: string) {
  return Object.entries(data).filter(([key]) => key.startsWith(id + "/")).map(([, item]) => item.input);
}

function preview(rows: Source[], options: Options) {
  const additions: Bindings = {};
  const profiles: GameProfile[] = [];
  let duplicate = false, canFill = false;
  for (const source of rows) {
    const { game, device, target } = source;
    const controller = controllers.find((c) => c.id === target.value)?.id;
    if (!controller || !Object.keys(device.inputs).length) {
      describe(source, []);
      continue;
    }
    const missing = options.missing(controller);
    if (Object.keys(missing).length) canFill = true;
    if (presets.checked) Object.assign(additions, missing);
    describe(source, deviceInputs({ ...options.map.data, ...additions }, controller));
    if (profiles.some((p) => p.game === game && p.controller === controller)) duplicate = true;
    profiles.push({ game, controller, inputs: device.inputs });
  }
  byId("keybinds-fill").hidden = !canFill;
  return { additions, profiles, duplicate };
}

function showPlan(rows: Source[], options: Options) {
  const { additions, profiles, duplicate } = preview(rows, options);
  const count = actionCount(profiles);
  dialog.classList.toggle("has-files", rows.length > 0);
  const replace = profiles.some((p) =>
    options.map.profiles.some((old) => p.game === old.game && p.controller === old.controller),
  );
  apply.disabled = !count || duplicate;
  apply.textContent = replace ? "Update keybinds" : "Import";
  total.textContent = count ? count + (count === 1 ? " action" : " actions") : "No files selected";
  if (rows.length && !count) total.textContent = "Select a device with supported inputs";
  if (duplicate) total.textContent = "Choose one source per device and game";
  const note = byId("keybinds-note");
  note.textContent = rows.length
    ? "Unmapped inputs stay searchable. Your labels and saved inputs are kept."
    : "Add both games together or one at a time. Files stay on this device. Keyboard and mouse actions are skipped.";
  if (replace) note.textContent += " This updates only the selected games and devices.";
  apply.onclick = () => {
    if (options.apply(profiles, additions)) dialog.close();
  };
}

function fileCard(file: File, result: GameFile, rows: Source[], update: () => void) {
  const remove = el("button", { className: "btn" }, "Remove");
  const title = el("div", {}, [el("strong", {}, result.game), el("small", {}, file.name)]);
  const card = el("section", { className: "keybinds-file" }, [el("header", {}, [title, remove])]);
  const added = result.devices.map((d) => sourceRow(result.game, d, card, update));
  rows.push(...added);
  remove.onclick = () => {
    for (const row of added) rows.splice(rows.indexOf(row), 1);
    card.remove();
    update();
  };
  sources.append(card);
}

export function setupKeybinds(options: Options) {
  let rows: Source[] = [];
  const update = () => showPlan(rows, options);
  const open = () => {
    if (dialog.open) return;
    dialogSession++;
    rows = [];
    presets.checked = true;
    sources.replaceChildren();
    errors.replaceChildren();
    update();
    dialog.showModal();
  };
  const load = (list: FileList) => {
    open();
    void addFiles([...list], rows, update);
  };
  byId("flight-keybinds").onclick = open;
  dialog.onclose = () => {
    if (location.hash === "#keybinds") history.replaceState(null, "", "#3d");
  };
  byId("keybinds-close").onclick = () => dialog.close();
  presets.onchange = update;
  setupFiles(load);
  if (location.hash === "#keybinds") open();
}

async function addFiles(batch: File[], rows: Source[], update: () => void) {
  errors.replaceChildren();
  if (batch.length + sources.childElementCount > 8) {
    errors.textContent = "Choose up to eight files at a time.";
    return;
  }
  const session = dialogSession;
  apply.disabled = true;
  for (const file of batch) {
    try {
      const profile = await readGameFile(file);
      if (session !== dialogSession || !dialog.open) return;
      fileCard(file, profile, rows, update);
    } catch (error) {
      if (session !== dialogSession || !dialog.open) return;
      const reason = error instanceof Error ? error.message : "Could not read file.";
      errors.append(el("p", {}, file.name + " · " + reason));
    }
  }
  update();
}

function setupFiles(load: (list: FileList) => void) {
  byId("keybinds-pick").onclick = () => files.click();
  files.onchange = () => {
    if (files.files?.length) load(files.files);
    files.value = "";
  };
  const flight = byId("flight");
  flight.ondragover = (e) => {
    if (e.dataTransfer?.types.includes("Files")) {
      e.preventDefault();
      dialog.classList.add("dragging");
    }
  };
  flight.ondragleave = () => dialog.classList.remove("dragging");
  flight.ondrop = (e) => {
    e.preventDefault();
    dialog.classList.remove("dragging");
    if (e.dataTransfer?.files.length) load(e.dataTransfer.files);
  };
}
