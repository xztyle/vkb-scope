import type { SessionReport } from "../../application/session.js";
import type { DeviceInfo } from "../../domain/device.js";
import { deviceKey, emptyLayout, withPoint, type DeviceLayout } from "../../domain/layout.js";
import {
  clearLayout,
  downloadLayout,
  loadLayout,
  pickLayoutFile,
  saveLayout,
} from "../../infrastructure/layout-store.js";
import { clearImage, loadImage, measure, pickImage, saveImage } from "../../infrastructure/image-store.js";
import { builtInLayout } from "../../layouts/index.js";
import { Blueprint } from "./blueprint.js";

export type DeviceField = (name: string) => HTMLElement;

/** All placement, photo and layout actions belong to exactly one controller. */
export class BlueprintEditor {
  private readonly blueprint: Blueprint;
  private readonly edit: HTMLElement;
  private readonly hint: HTMLElement;
  private layout: DeviceLayout;
  private mapping = false;
  private photoRevision = 0;

  constructor(field: DeviceField, info: DeviceInfo, showError: (message: string) => void) {
    const key = deviceKey(info.vendorId, info.productId);
    this.blueprint = new Blueprint(field("blueprint"));
    this.edit = field("map-edit");
    this.hint = field("map-hint");
    this.layout = loadLayout(key) ?? builtInLayout(key) ?? emptyLayout(key, info.productName);
    this.blueprint.setLayout(this.layout);
    this.blueprint.onPlace = (id, point) => this.save(withPoint(this.layout, id, point));
    this.edit.onclick = () => this.setMapping(!this.mapping);
    this.configureFiles(field, showError);
    this.configureImage(field, key, showError);
  }

  private save(layout: DeviceLayout) {
    this.layout = layout;
    saveLayout(layout);
    this.blueprint.setLayout(layout);
  }

  private configureFiles(field: DeviceField, showError: (message: string) => void) {
    field("map-export").onclick = () => downloadLayout(this.layout);
    field("map-import").onclick = async () => {
      const imported = await pickLayoutFile();
      if (!imported) return;
      if (imported.deviceKey !== this.layout.deviceKey)
        return showError("This layout belongs to another controller.");
      this.save(imported);
    };
    field("map-clear").onclick = () => {
      const { deviceKey, deviceName } = this.layout;
      clearLayout(deviceKey);
      this.layout = emptyLayout(deviceKey, deviceName);
      this.blueprint.setLayout(this.layout);
    };
  }

  private configureImage(field: DeviceField, key: string, showError: (message: string) => void) {
    const stored = loadImage(key);
    if (stored)
      void measure(stored)
        .then((image) => {
          if (this.photoRevision === 0) this.blueprint.setBackdrop(image);
        })
        .catch(() => undefined);
    field("map-image").onclick = async () => {
      const picked = await pickImage();
      if (!picked) return;
      if (!saveImage(key, picked.dataUrl)) return showError("Photo too large to store. Try a smaller image.");
      this.photoRevision++;
      this.blueprint.setBackdrop(picked);
    };
    field("map-image-clear").onclick = () => {
      this.photoRevision++;
      clearImage(key);
      this.blueprint.setBackdrop(null);
    };
  }

  private setMapping(next: boolean) {
    this.mapping = next;
    this.blueprint.setEditing(next);
    this.edit.setAttribute("aria-pressed", String(next));
    this.edit.textContent = next ? "Done mapping" : "Map buttons";
    this.hint.textContent = "";
  }

  update(report: SessionReport) {
    this.blueprint.update(report);
    if (!this.mapping) return;
    const armed = this.blueprint.armedButton();
    const where = this.blueprint.hasBackdrop() ? "on the photo" : "on the diagram";
    this.hint.textContent = armed
      ? `Now click where ${armed.replace("btn-", "button ")} sits ${where}`
      : "Press a button on this device to place it";
  }
}
