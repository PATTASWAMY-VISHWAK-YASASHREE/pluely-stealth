# Pluely Stealth Build (Windows)

A community build of the **GPL-3.0 open-source** Pluely overlay
([iamsrikanthnani/pluely](https://github.com/iamsrikanthnani/pluely), the
`v0.1.9` source tree) with the stealth features restored, the pro gates
removed, and a standalone Windows binary.

Upstream v1+ is closed source. This build is based on the last open-source
release, with the gaps between the two filled in. The upstream README is kept
untouched in [`README.upstream.md`](./README.upstream.md), and the original
GPL-3.0 [`LICENSE`](./LICENSE) applies to everything in this repo.

---

## Download

Grab the latest Windows build from the
[Releases page](https://github.com/PATTASWAMY-VISHWAK-YASASHREE/pluely-stealth/releases).

| File | What it is |
| --- | --- |
| `Pluely.exe` | The app. Standalone, no node/npm, no dev server. |
| `WebView2Loader.dll` | Required next to `Pluely.exe` (WebView2 runtime loader). |

Unzip both into the same folder and run `Pluely.exe`. If the app complains
about `WebView2Loader.dll`, it is not sitting next to the exe.

The app uses the WebView2 runtime that ships with Edge/Chrome on Windows 10
and 11, so there is usually nothing else to install.

---

## What this build changes

### Stealth restored

- **Invisible to screen capture.** The overlay window is excluded from screen
  shares, recordings and screenshots on Windows via
  `SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE)`. Tauri only implements
  the equivalent (`content_protected`) on macOS, so this is implemented
  directly against user32. Toggle it in **Settings → Stealth Mode** (on by
  default).
- **Never steals focus.** The overlay does not activate when it appears.
- **Icon stealth.** The taskbar icon can be hidden from
  **Settings → App Icon Stealth Mode**.
- **Invisible cursor.** The custom cursor can be hidden from
  **Settings → Cursor & Keyboard Shortcuts**.
- The screenshot *selection overlay* deliberately stays visible, so you can see
  what you are selecting.

### Drag and resize, no pro account

- **Drag the overlay from anywhere.** Grab the glass bar anywhere that is not
  a control and move it. The window position is remembered across restarts.
- **Resize it.** Four arrow grips in the corners of the bar (visible on
  hover) plus native edge resizing. The size is remembered across restarts.
- **Arrow-key window movement** (`ctrl` + arrow keys) is registered without
  requiring a license, and the key bindings can be customised freely.

### Pro gates removed

These no longer need a license key:

| Feature | Where |
| --- | --- |
| Window dragging | overlay |
| Window resizing | overlay |
| Arrow-key window movement + shortcut customisation | Settings → Cursor & Keyboard Shortcuts |
| Screenshot **selection mode** (drag a region) | Settings → Screenshot |
| Theme + window transparency | Settings → Theme Customization |
| Response length, response language, auto-scroll | Settings → Response Settings |
| Image attachments and audio recording in chats | Chats |

The only things still tied to a license are the **Pluely-hosted API**
(the hosted model catalogue, usage dashboard and the Pluely prompt library) —
point it at your own provider in **Dev space → AI Providers** instead.

### Glassy transparent overlay

- The window and the glass bar are translucent, so whatever is behind them
  stays visible, with a stronger backdrop blur and saturation on the card and
  popovers, and a text shadow so the text stays readable over any background.
- Transparency is adjustable in **Settings → Theme Customization**.

### Fixed along the way

- The dashboard no longer renders as a blank white page (the transparent
  window background was leaking into the opaque dashboard window).
- `ctrl + \` now genuinely hides and shows the overlay window instead of only
  emptying it, so the invisible window no longer swallows mouse clicks.
- Bogus window sizes/positions are no longer persisted, so the overlay can no
  longer come back off-screen or 160 px wide.

---

## Build from source

Requirements: Node 20+, Rust (GNU toolchain on Windows works), and the
WebView2 runtime.

```bash
npm install
npm run tauri build
```

The result is in `src-tauri/target/release/`.

### Building on Windows without MSVC

The Rust side builds fine with the GNU toolchain:

```bash
# src-tauri/.cargo/config.toml
[target.x86_64-pc-windows-gnu]
linker = "C:/w64devkit/bin/x86_64-w64-mingw32-gcc.exe"
```

Two Windows-specific gotchas that are handled in this tree:

- `windres` (used to embed the app icon) breaks when the project path
  contains a space, because the path is passed to the preprocessor unquoted.
  Build from a space-free path, or map one with `subst`.
- `cargo build` alone produces a **dev** binary that loads
  `http://localhost:1420`. The `custom-protocol` feature (enabled by default
  here) is what embeds the frontend so the app runs standalone.

---

## Notes

- The app identifier is `com.srikanthnani.pluely.dev`, so it runs side by side
  with the official Pluely install without touching its data.
- Local chats and settings live in a local SQLite database; your API keys
  stay on your machine.
- Windows capture exclusion requires Windows 10 2004 or newer.

## License

GPL-3.0, inherited from the upstream project. See [`LICENSE`](./LICENSE).
