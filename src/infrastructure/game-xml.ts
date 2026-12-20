import { actionLabel, gameInput, identifyController, starBinding, type GameDevice } from "../domain/game-inputs.js";
import type { Game } from "../domain/flight-map.js";

export interface GameFile {
  game: Game;
  devices: GameDevice[];
}

const attr = (node: Element, key: string) => node.getAttribute(key)?.trim() ?? "";

function addDevice(devices: Map<string, GameDevice>, id: string, name: string): GameDevice {
  const device = devices.get(id) ?? { id, name, inputs: {}, unsupported: new Set<string>() };
  devices.set(id, device);
  return device;
}

function record(device: GameDevice, key: string, name: string, extras: string[]) {
  const input = gameInput(key);
  if (!input) {
    device.unsupported.add(key.slice(0, 70));
    return;
  }
  const detail = extras.length ? " (" + extras.join(" · ") + ")" : "";
  const label = actionLabel(name) + detail;
  if (!label || label.length > 512) throw new Error("Invalid action name.");
  device.inputs[input] ??= [];
  const actions = device.inputs[input];
  if (!actions.includes(label)) actions.push(label);
}

function starProducts(root: Element) {
  const names = new Map<string, string>();
  for (const node of root.querySelectorAll("options, joystick")) {
    if (node.tagName !== "joystick" && attr(node, "type") !== "joystick") continue;
    const product = attr(node, "Product") || attr(node, "product") || attr(node, "name");
    if (product) names.set("js" + attr(node, "instance"), product);
  }
  return names;
}

function starCitizen(root: Element): GameFile {
  const products = starProducts(root);
  const devices = new Map<string, GameDevice>();
  for (const node of root.querySelectorAll("actionmap > action > rebind")) {
    const binding = starBinding(attr(node, "input"));
    const name = node.parentElement?.getAttribute("name");
    if (!binding || !name) continue;
    const { id, key, mods } = binding;
    const activation = attr(node, "activationMode");
    const extras = mods.length ? ["with " + mods.join(" + ")] : [];
    if (activation && activation !== "default") extras.push(actionLabel(activation));
    record(addDevice(devices, id, products.get(id) || ""), key, name, extras);
  }
  return { game: "Star Citizen", devices: [...devices.values()] };
}

function eliteModifiers(node: Element) {
  const device = attr(node, "Device");
  const mods = new Set<string>();
  for (const mod of node.querySelectorAll("Modifier")) {
    const other = attr(mod, "Device");
    const key = attr(mod, "Key");
    if (!key || (device === other && key === attr(node, "Key"))) continue;
    const source = other === device || other === "Keyboard" ? "" : (identifyController(other)?.toUpperCase() ?? other) + " ";
    mods.add(source + (gameInput(key) ?? actionLabel(key.replace(/^Key_/, ""))));
  }
  return [...mods];
}

function eliteDangerous(root: Element): GameFile {
  const devices = new Map<string, GameDevice>();
  for (const node of root.querySelectorAll("Primary, Secondary, Binding")) {
    const product = attr(node, "Device");
    const key = attr(node, "Key");
    if (!node.parentElement || !product || !/^(?:Pos_|Neg_)?Joy_/i.test(key)) continue;
    const index = attr(node, "DeviceIndex");
    const id = product + (index ? " #" + index : "");
    const mods = eliteModifiers(node);
    const extras = mods.length ? ["with " + mods.join(" + ")] : [];
    if (/^pos_/i.test(key)) extras.push("positive");
    if (/^neg_/i.test(key)) extras.push("negative");
    record(addDevice(devices, id, product), key, node.parentElement.tagName, extras);
  }
  return { game: "Elite Dangerous", devices: [...devices.values()] };
}

export function readGameXml(xml: string): GameFile {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("Choose an original game XML file.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("The XML is incomplete or invalid.");
  const root = doc.documentElement;
  if (root.tagName === "ActionMaps" || root.tagName === "ActionProfiles") return starCitizen(root);
  if (root.tagName === "Root") return eliteDangerous(root);
  throw new Error("Choose a Star Citizen XML or an Elite Dangerous .binds file.");
}

export async function readGameFile(file: File): Promise<GameFile> {
  if (file.size > 4_000_000) throw new Error("File exceeds 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const encoding = bytes[0] === 255 ? "utf-16le" : bytes[0] === 254 ? "utf-16be" : "utf-8";
  const result = readGameXml(new TextDecoder(encoding).decode(bytes));
  if (!result.devices.length) throw new Error("No joystick actions found. Choose a profile with custom bindings.");
  return result;
}
