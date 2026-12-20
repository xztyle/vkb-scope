# VKB Scope

Read-only, browser-based diagnostics for VKB flight controllers — and any other
joystick-shaped HID device.

Plug in a stick or throttle, open the page, and see every button light up as you
press it and every axis move as you sweep it. It watches for the failures that
actually happen to flight gear: **axis drift**, **contact chatter**, **spikes**,
and inputs that never report at all.

It replaces the *Test* tab of VKB's Windows configurator, and runs on Linux,
macOS and Windows without installing anything.

## Read-only, by construction

VKB Scope **never writes to your device**. It cannot change your configuration,
your calibration or your firmware. This isn't a promise in the docs — the WebHID
adapter exposes no way to send output or feature reports at all
([`webhid-adapter.ts`](src/infrastructure/webhid-adapter.ts)), so there is no
code path that could write even by mistake.

If you need to *configure* a VKB device, use VKB's own tool. This is a
diagnostic instrument, not a configurator.

## What it detects

| Check | What it means |
|---|---|
| **Drift** | The axis moves while you aren't touching it. Measured as peak-to-peak noise only while the axis is genuinely at rest, so your own movement isn't counted as drift. |
| **Spikes** | A single report jumps more than 15% of full travel — usually a failing sensor or a bad connection. |
| **Chatter** | Two button edges closer together than 25 ms, i.e. contact bounce from a worn switch. |
| **Coverage** | How much of each axis's declared range you've actually reached. An axis that won't hit its stops is a calibration or hardware problem. |
| **Centre offset** | Where a self-centring axis actually rests, relative to true centre. |
| **Report rate** | Live reports per second — a device that stalls or disconnects shows up immediately. |

## Connect the stick and throttle together

Choose **Connect VKB device** for the first controller, then **Add device** for
the second. The two readouts sit side by side on wide screens and stack on
small ones. Each shows its own last input, live diagnostics and Blueprint.
**Reset stats** and **Disconnect** only affect the controller above them.
Scope reconnects both supported VKBs on reload if the browser still grants access.

In **3D map**, both input readouts stay visible. Select the stick or throttle
to inspect and calibrate it. Only that controller can fill the selected input.
If both report Button 1, their assignments stay separate.

## Views

**Panels** — the detailed readout: per-axis tracks with explored range, the full
button grid, hat dials, and health notes.

**Blueprint** — a schematic of the inputs: an XY gate for the first two axes,
gauges for the rest, and buttons as numbered nodes, all live.

The blueprint starts as a schematic of *what the device reports*, because a HID
report descriptor says "128 buttons" and never says which one is the pinky
trigger — a physically accurate picture cannot be derived from the protocol.

### 3D map

Open **3D map** or use `#stecs` to open the throttle directly. You can rotate
and zoom both models before connecting. They approximate the Gunfighter Mk.IV
with MCG Ultimate (`231d:0125`) and STECS Max Mk.II (`231d:012e`), including
its STEM and ATEM panels. Swappable modules and firmware settings can differ.

1. Select a model and choose **Connect VKB**. If its map is empty,
   **Calibrate** starts automatically when the device connects.
2. Move the highlighted control as shown. Each motion repeats unless your
   system asks for reduced motion. Use **Focus** to return to the target.
3. Check the detected button number, hat direction or axis. For a two-stage
   trigger, choose the signal for the requested stage. Use **Retry** to recapture.
4. Optionally type the action for Star Citizen or Elite Dangerous. Choose
   **Save & next**. Use **Skip** for controls your setup does not report.
5. Select **Finish** to browse. Press a mapped button to locate it, click a
   part to inspect its directions, or search for an input or game action.

Switch between **Button IDs** and **Game actions** above the model. Pick a
game to see your imported or manually saved actions. Lines point to the
assigned controls. A **+N** marks additional actions. Hover over a control
or select a direction in the side panel to see its other assignments.
Search still finds button numbers in either view. Scope remembers the
label view and game in this browser.

This guide records a reference map. It never recalibrates your hardware or
changes game settings. Both games share the same physical inputs and keep
separate action names. Scope stores the map in this browser for this site.
Use **Export map** and **Import map** to transfer it between sites or browsers.
These files are separate from Blueprint layouts. The 3D view needs WebGL 2.
The browser loads its rendering code only when you open it.

### Import Star Citizen and Elite Dangerous keybinds

1. Open [Import keybinds](https://xztyle.github.io/vkb-scope/#keybinds) or
   drop your files onto the **3D map**. You can add one file from each game
   together or pick them from different folders.
2. Check the controller beside each device. Scope recognises the Gunfighter
   MCG Ultimate and STECS Max Mk.II by name or USB ID. Choose the controller
   yourself if the file only says `js1` or `js2`. Expand the action count
   to preview what Scope found.
3. Choose **Import**. Select a game and search for an action, click a part
   or press a button. Each input shows all its actions for that game.

| Game | File to choose |
|---|---|
| Star Citizen | Under `StarCitizen/LIVE/USER/Client/0`, pick `Profiles/default/actionmaps.xml` or an [exported layout](https://support.robertsspaceindustries.com/hc/en-us/articles/360000183328-Create-export-and-import-custom-profiles) from `Controls/Mappings`. Only the joystick assignments present in the file can be imported. |
| Elite Dangerous | Pick the active `.binds` file, such as `Custom.4.2.binds`, in `%LOCALAPPDATA%/Frontier Developments/Elite Dangerous/Options/Bindings`. On Steam Proton, start at `steamapps/compatdata/359320/pfx/drive_c/users/steamuser/AppData/Local`. |

Scope reads the files locally. It skips keyboard and mouse actions. A modifier
on a joystick action stays with that action. **Unmapped** means the game
uses an input that has no physical match on your 3D map. You can still
search for it. Calibrating that input later links the action automatically.

If your controller map has gaps, you can use the built-in presets to fill
them during import. Your own labels and saved inputs take priority. After
changing a game setting, import its file again. **Update keybinds** replaces
only the imported actions for the selected game and controller pairs.
**Export map** includes imported actions. The original game files stay unchanged.

### MCG Ultimate and STECS Max Mk.II presets

Each preset fills blank inputs only on the selected controller. It keeps
your saved inputs and game actions. The button is disabled when you already
have all the preset inputs.

#### Gunfighter Mk.IV with MCG Ultimate

Open the [3D map](https://xztyle.github.io/vkb-scope/#3d), select **Gunfighter
Mk.IV** and choose **Load MCG Ultimate preset**. The [grip map](src/maps/mcg-ultimate.json)
has 40 assignments across 12 controls. The flip trigger axis is blank.
The export uses **Axis Dial** for both the brake lever and the first stage
of the main trigger. Check these two controls on your grip.

#### STECS Max Mk.II

Open the [STECS 3D map](https://xztyle.github.io/vkb-scope/#stecs) and choose
**Load STECS preset**. The [original export](src/maps/stecs-max-mk2.json) contains 87 assignments
across 42 controls. It leaves **MB2 up**, **MB2 down** and the separate
**Gear lever axis** entry blank. All three lever positions use **Axis Dial**.
Check two shared numbers if your configuration differs. Mode 1 and 2 both
use Button 4. EN1 counterclockwise and SW1 up both use Button 64.

### Mapping your device in Blueprint

Use your own photo to place button numbers on any controller.

1. **Load device photo** — a photo of your controller, or the vendor's product
   render. It's downscaled and stored in your browser, and becomes the backdrop
   the buttons sit on.
2. Click **Map buttons**
3. **Press a button on the device** — it arms, and the hint tells you which
4. **Click where it sits** on the photo
5. Repeat for the buttons you care about, then click **Done mapping**

Your layout saves to the browser immediately, so it's there next time.

### Sharing it, so nobody else has to

Layouts resolve in this order:

1. **your own**, from browser storage — your edits always win
2. **a built-in layout** shipped with the app for that VID:PID
3. the default grid

So a layout only has to be drawn once, by one person, for everyone with that
device to benefit. Exported layouts contain positions only — no image — so they
stay small and carry no licensing baggage from a vendor photo. To contribute yours: **Export layout**, then add the JSON to
[`src/layouts/index.ts`](src/layouts/index.ts) keyed by `vvvv:pppp` and open a
pull request.

`src/layouts` ships empty on purpose — the entries should be real exports from
real hardware, not positions guessed from product photos, which would be worse
than the honest generic grid.

## Browser support

VKB Scope uses **[WebHID](https://developer.mozilla.org/en-US/docs/Web/API/WebHID_API)**,
which means:

- ✅ Chrome, Chromium, Edge, Brave, Vivaldi, Opera
- ❌ **Firefox and Safari** — they don't implement WebHID, and there is no
  workaround. Zen, LibreWolf and other Firefox forks are also unsupported.

## Linux: device permissions

On Linux the raw HID node is root-only by default, so the browser can't open it
and no device appears in the chooser. Fix it once:

```bash
sudo tee /etc/udev/rules.d/99-vkb.rules >/dev/null <<'EOF'
KERNEL=="hidraw*", ATTRS{idVendor}=="231d", MODE="0660", TAG+="uaccess"
SUBSYSTEM=="usb", ATTRS{idVendor}=="231d", MODE="0660", TAG+="uaccess"
EOF

sudo udevadm control --reload-rules
sudo udevadm trigger --subsystem-match=hidraw --action=add
```

If `uaccess` doesn't grant access on your distro (it depends on logind seeing an
active session), add `GROUP="users"` to both rules — or use a group you're
actually in.

> This same permission problem is why VKB's own configurator is widely reported
> as "not detecting the device" under Wine. It usually isn't Wine's fault.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Serve the static bundle over HTTPS or use `npm run preview` on localhost.
All models and scripts ship with the app. Controller data stays in the browser.

## How it's put together

```
src/
  domain/           pure models and diagnostics logic — no browser APIs
    device.ts       device/report models, axis normalisation
    diagnostics.ts  drift, chatter and spike detection; thresholds live here
  application/
    session.ts      owns the monitors for one connected device
  infrastructure/
    webhid-adapter.ts  the ONLY module that touches navigator.hid
    hid-report.ts      generic HID report-descriptor parser and decoder
  ui/
    model/          3D controller geometry, animation and camera controls
    components/     small panels that own their DOM and update in place
    styles/         design tokens, then everything else
```

The report parser is deliberately generic — it walks the descriptor items and
accumulates bit offsets, so it isn't limited to VKB hardware. Any device that
declares buttons, axes or hats should render.

Diagnostics ingest **every** report, while the DOM repaints on
`requestAnimationFrame`. VKB gear can report at 250 Hz+; throttling the paint
keeps the UI smooth without dropping samples.

## Contributing

Issues and PRs welcome — especially reports from devices other than the ones
tested. If a device renders wrong, the useful details are its VID:PID, what the
device is, and what appeared versus what you expected.

Tuning thresholds is the other easy contribution: they're all in one place at
the top of [`diagnostics.ts`](src/domain/diagnostics.ts).

## Licence

MIT — see [LICENSE](LICENSE).

Not affiliated with, endorsed by, or supported by VKB-Sim.
