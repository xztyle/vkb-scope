/**
 * The only module that touches navigator.hid.
 *
 * Read-only by construction: this adapter exposes no way to send output or
 * feature reports, so the tool physically cannot write to a device.
 */

import type { ConnectedDevice, DeviceSource } from "../application/devices.js";
import type { DeviceInfo, InputSnapshot } from "../domain/device.js";
import { collectLayouts, decodeReport } from "./hid-report.js";

export const VKB_VENDOR_ID = 0x231d;

export type SnapshotHandler = (snapshot: InputSnapshot) => void;

export const isSupported = (): boolean => typeof navigator !== "undefined" && navigator.hid !== undefined;

function describe(device: HIDDevice): DeviceInfo {
  return {
    vendorId: device.vendorId,
    productId: device.productId,
    productName: device.productName || "Unnamed HID device",
    layouts: collectLayouts(device.collections),
  };
}

function source(device: HIDDevice): DeviceSource {
  const info = describe(device);
  return { identity: device, info, open: () => attach(device, info) };
}

async function attach(device: HIDDevice, info: DeviceInfo): Promise<ConnectedDevice> {
  if (!device.opened) await device.open();
  const handlers: SnapshotHandler[] = [];

  const listener = inputListener(info, handlers);
  let onUnplug: (() => void) | undefined;
  const unplugged = (event: Event) => {
    if ("device" in event && event.device === device) onUnplug?.();
  };
  navigator.hid?.addEventListener("disconnect", unplugged);
  device.addEventListener("inputreport", listener);

  return {
    info,
    onUnplug: (handler) => {
      onUnplug = handler;
    },
    onSnapshot: (handler) => {
      handlers.push(handler);
    },
    disconnect: async () => {
      navigator.hid?.removeEventListener("disconnect", unplugged);
      device.removeEventListener("inputreport", listener);
      handlers.length = 0;
      if (device.opened) await device.close();
    },
  };
}

/** Prompt the user to pick a device. `vkbOnly` narrows the chooser to VKB gear. */
export async function requestDevice(vkbOnly: boolean, productId?: number): Promise<DeviceSource | null> {
  const hid = navigator.hid;
  if (!hid) throw new Error("WebHID is not available in this browser.");
  const vendorId = VKB_VENDOR_ID;
  const filters = vkbOnly ? [productId === undefined ? { vendorId } : { vendorId, productId }] : [];
  const devices = await hid.requestDevice({ filters });
  const sources = devices.map(source);
  return sources.find((item) => item.info.layouts.length > 0) ?? sources[0] ?? null;
}

/** Enumerate previously granted devices without opening them. */
export async function grantedDevices(): Promise<DeviceSource[]> {
  const devices = (await navigator.hid?.getDevices()) ?? [];
  return devices.map(source).filter((item) => item.info.layouts.length > 0);
}

function inputListener(info: DeviceInfo, handlers: SnapshotHandler[]) {
  return (event: HIDInputReportEvent): void => {
    // Match strictly by report id. Devices commonly send several input reports
    // and only one of them carries controls — VKB gear interleaves ids 8/11/12
    // alongside the joystick report. Falling back to "the first layout" here
    // decodes those unrelated reports as if they were the joystick one, which
    // looks exactly like a device spraying garbage. Unknown ids are skipped.
    // (Devices with a single unnumbered report arrive as id 0, which the
    // parser also records as 0, so they still match.)
    const layout = info.layouts.find((l) => l.reportId === event.reportId);
    if (!layout) return;
    const snapshot = decodeReport(layout, event.data, performance.now());
    for (const handler of handlers) handler(snapshot);
  };
}
