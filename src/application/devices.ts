import type { DeviceInfo, InputSnapshot } from "../domain/device.js";

export interface ConnectedDevice {
  readonly info: DeviceInfo;
  onSnapshot(handler: (snapshot: InputSnapshot) => void): void;
  onUnplug(handler: () => void): void;
  disconnect(): Promise<void>;
}

export interface DeviceSource {
  /** The same physical interface keeps this identity across picker requests. */
  readonly identity: object;
  readonly info: DeviceInfo;
  open(): Promise<ConnectedDevice>;
}

export const deviceLimit = 2;

/** Reserve a slot before opening. A chooser and auto-reconnect can race. */
export class DevicePair {
  private readonly devices = new Map<object, ConnectedDevice | null>();

  async connect(source: DeviceSource, onDisconnect: (device: ConnectedDevice) => void) {
    const { identity } = source;
    if (this.devices.has(identity)) throw new Error("This device is already connected.");
    if (this.devices.size >= deviceLimit) throw new Error("Disconnect one device before adding another.");
    this.devices.set(identity, null);
    try {
      const device = await source.open();
      this.devices.set(identity, device);
      device.onUnplug(() => {
        if (this.devices.get(identity) !== device) return;
        this.devices.delete(identity);
        onDisconnect(device);
        void device.disconnect().catch(() => undefined); // USB may already be gone.
      });
      return device;
    } catch (error) {
      this.devices.delete(identity);
      throw error;
    }
  }

  async disconnect(device: ConnectedDevice) {
    for (const [id, current] of this.devices) {
      if (current !== device) continue;
      // Keep the slot reserved until the browser has closed the handle.
      this.devices.set(id, null);
      try {
        await device.disconnect();
      } finally {
        this.devices.delete(id);
      }
      return;
    }
  }
}
