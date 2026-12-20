/** Read every HID report. Repaint the two independent views once per frame. */
import { DevicePair, deviceLimit, type ConnectedDevice, type DeviceSource } from "./application/devices.js";
import { controllerIndex } from "./domain/flight-map.js";
import { isSupported, grantedDevices, requestDevice } from "./infrastructure/webhid-adapter.js";
import { deviceView, type View } from "./ui/components/device-view.js";
import { byId } from "./ui/components/dom.js";
import "./ui/styles/app.css";
import "./ui/styles/devices.css";

const devices = new DevicePair();
const views = new Map<ConnectedDevice, ReturnType<typeof deviceView>>();
const flightConnect = byId<HTMLButtonElement>("flight-connect");
const host = byId("devices");
let flight: typeof import("./ui/components/flight-map.js") | undefined;
let loading = false;
let view: View = ["#3d", "#stecs", "#keybinds"].includes(location.hash) ? "flight" : "panels";
let frame = 0;

function showError(error: unknown) {
  const message = byId("error");
  message.textContent = error instanceof Error ? error.message : String(error);
  message.classList.remove("hidden");
}

function paint(now: number) {
  for (const panel of views.values()) panel.paint(view, now);
  frame = views.size ? requestAnimationFrame(paint) : 0;
}

function start(device: ConnectedDevice) {
  const panel = deviceView(device.info, () => void disconnect(device), showError);
  panel.number(views.size);
  views.set(device, panel);
  host.append(panel.root);
  device.onSnapshot((snapshot) => {
    if (!views.has(device)) return;
    panel.ingest(snapshot);
    if (view === "flight") flight?.receive(device.info, snapshot);
  });
  applyView();
  if (!frame) frame = requestAnimationFrame(paint);
}

function remove(device: ConnectedDevice) {
  views.get(device)?.root.remove();
  views.delete(device);
  for (const panel of views.values()) panel.number(0);
  byId("error").classList.add("hidden");
  applyView();
}

async function disconnect(device: ConnectedDevice) {
  remove(device);
  try {
    await devices.disconnect(device);
  } catch (error) {
    showError(error);
  }
}

function applyView() {
  const model = view === "flight";
  host.classList.toggle("paired", views.size === deviceLimit);
  host.classList.toggle("compact", model);
  for (const panel of views.values()) panel.show(view);
  for (const id of ["panels", "blueprint", "flight"])
    byId("view-" + id).setAttribute("aria-pressed", String(view === id));
  byId("flight").classList.toggle("hidden", !model);
  byId("intro").classList.toggle("hidden", views.size > 0 || model || !isSupported());
  byId("unsupported").classList.toggle("hidden", isSupported() || model);
  byId("add-device").classList.toggle("hidden", views.size !== 1);
  flightConnect.hidden = !isSupported();
  if (model && !flight) void loadFlight();
  else
    flight?.display(
      model,
      [...views.keys()].map((device) => device.info),
    );
}

async function loadFlight() {
  if (loading) return;
  loading = true;
  flightConnect.disabled = true;
  try {
    flight = await import("./ui/components/flight-map.js");
    applyView();
  } catch (error) {
    byId("flight-status").textContent = "Cannot load the 3D view. Check WebGL 2 and reload.";
    console.error(error);
  } finally {
    loading = false;
  }
}

async function open(source: DeviceSource) {
  try {
    const device = await devices.connect(source, remove);
    start(device);
  } catch (error) {
    showError(error);
  }
}

async function connect(vkbOnly: boolean, productId?: number) {
  byId("error").classList.add("hidden");
  try {
    const source = await requestDevice(vkbOnly, productId);
    if (source) await open(source);
  } catch (error) {
    showError(error);
  }
}

async function restore() {
  const granted = await grantedDevices();
  const known = granted.filter((source) => controllerIndex(source.info) !== -1);
  // Restore the VKB pair together. Avoid opening unrelated HID devices
  // when a browser also remembers a previous generic diagnostics session.
  const sources = known.length ? known : granted.slice(0, 1);
  for (const source of sources) {
    if (views.size === deviceLimit) break;
    await open(source);
  }
}

declare const __BUILD__: string;

function init() {
  window.addEventListener("hashchange", () => {
    if (location.hash !== "#keybinds") return;
    view = "flight";
    applyView();
    if (flight) byId("flight-keybinds").click();
  });
  byId("build").textContent = `build ${__BUILD__}`;
  for (const id of ["panels", "blueprint", "flight"] as const) {
    byId("view-" + id).onclick = () => {
      view = id;
      applyView();
    };
  }
  applyView();
  if (!isSupported()) return;
  byId("connect").onclick = () => void connect(true);
  byId("connect-any").onclick = () => void connect(false);
  byId("add-device").onclick = () => void connect(false);
  flightConnect.onclick = () => void connect(true, flight?.selectedProduct());
  void restore().catch(showError);
}

init();
