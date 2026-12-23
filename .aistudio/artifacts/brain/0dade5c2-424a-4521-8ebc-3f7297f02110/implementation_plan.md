# AeroIcon Studio — Precision Select Gizmo, Text Editor, Shape Flyout & Axis Snapping

Upgrades the editing tools with pixel-accurate **Auto-Select** and minimal center-pivot transform handles, a **Contextual Tool Options Bar** right above the canvas, a fixed **Text Editor** with system font loading and **Bold / Italic / Underline** styling, a **merged Shape tool** with corner flyout arrow, **brush resizing**, and **Ctrl X/Y axis snapping** for both selection moves and brush strokes.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All confirmed choices from clarification are reflected directly below while preserving every existing feature (3 workspace themes, 48 functional presets, per-resolution overrides, alpha transparency, Preview Mode, and binary `.ico` export).

- **Confirmed Decision — Controls Location**: A **contextual toolbar strip right above the canvas** dynamically displays options for the active tool (`Auto-Select`, `Brush Size`, `Shape Fill/Stroke`, `Font / B / I / U / Size / Color`).
- **Confirmed Decision — Select Tool Handles**:
  - **Bottom-right handle**: Resize (holding **Shift** preserves aspect ratio).
  - **Top-right handle**: Rotate smoothly using the **element center coordinate as pivot**.
  - **Element pixels**: Click and drag directly on opaque pixels to move.
  - **Empty transparent area**: Click to deselect and hide the selection frame.

---

## 1. Overview & Core Concept

- **What Changes**: Makes direct canvas manipulation intuitive and exact — click any part of the icon to pick its layer, drag to move, grab bottom-right to scale, grab top-right to spin around its center, snap straight lines with **Ctrl** on both Move and Brush/Eraser, style real text with system fonts, and free up vertical space in the toolbox by combining all primitive shapes behind one flyout button.

---

## 2. User Experience & Visual Design

### Contextual Tool Options Bar (Above Canvas)

A clean, single-row adaptive strip sits directly inside the top of the canvas stage panel and adapts to the active tool:

- **Select Tool**: `Auto-Select` checkbox · selected layer name (or `No layer selected`) · live `X / Y / Scale / Rot` numeric summary · quiet keycap hints (`Shift: Ratio`, `Ctrl: X/Y`).
- **Brush / Eraser Tool**: Active color picker · **Brush Size** slider + numeric `px` input + live circular brush preview · **Opacity** slider · `Hard Pixel` checkbox · quiet hint (`Ctrl: Snap X/Y`).
- **Shape Tool**: Active subtool toggle pills (`Rect`, `Rounded`, `Ellipse`, `Line`) · `Fill` checkbox · **Stroke Width** slider + color picker.
- **Text Tool** *(or whenever a Text layer is selected)*: Live **Text input** (auto-focused when placing new text on canvas!) · **Font selector** (curated system/web fonts + **Load System Fonts** button) · **B** / **I** / **U** style buttons · **Size** input/slider · **Color** picker.

### Precision Select Tool Interaction

- **Pixel-Accurate Hit Testing (`Auto-Select`)**: When `Auto-Select` is checked, clicking the canvas checks rendered alpha from the topmost visible unlocked layer downward and selects the first layer with an opaque pixel under the pointer. Clicking completely transparent empty canvas deselects (`selectedLayerId = null`).
- **Bounding Box & Dual Handles**: When a layer is selected and the Select tool is active, a crisp non-exported SVG overlay renders the layer's tight bounding box around its center pivot:
  - Subtle **center crosshair dot** marking the exact rotation pivot.
  - **Bottom-right square handle** for scaling (holding **Shift** locks uniform aspect ratio; releasing **Shift** allows free `scaleX` / `scaleY` resizing).
  - **Top-right circular handle** for rotating around the layer's exact center coordinate.
- **Axis Snapping (`Ctrl`)**: Holding **Ctrl** while dragging to move locks displacement strictly to whichever axis (`X` or `Y`) moves farther from the drag start point, displaying a subtle dashed axis guide line across the canvas.

### Merged Shape Tool with Corner Flyout Arrow

- Replaces the 4 separate `Line`, `Rectangle`, `Rounded Rect`, and `Ellipse` buttons in the left toolbox with **1 unified Shape button** displaying the currently active subtool icon plus a crisp **bottom-right corner arrow triangle** (`◢`).
- Clicking the corner arrow (or right-clicking / long-clicking the button) opens a compact flyout popover beside the toolbox listing `Rectangle`, `Rounded Rect`, `Ellipse`, and `Line`.

### Fixed Text Editor Tool

- Clicking the canvas with the **Text** tool places a crisp new text layer at the click coordinate, immediately selects it, keeps the **Text** contextual bar open, and **auto-focuses** the text input field so the user can type immediately.
- **Font Access**: Provides a built-in list of crisp cross-platform system & studio fonts (`Segoe UI`, `Arial`, `Verdana`, `Tahoma`, `Trebuchet MS`, `Georgia`, `Times New Roman`, `Courier New`, `Impact`, `Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`) plus an optional **Load System Fonts** button that queries installed local OS fonts via the browser Font Access API (`queryLocalFonts`) when supported.
- **Full Styling**: Supports **Bold**, **Italic**, **Underline**, **Font Size**, and **Color** (plus existing outline/shadow options inside the Inspector Adjust tab), accurately drawn on the Canvas2D output and exported into every `.ico` resolution.

### Brush Resizing & Ctrl Straight-Line Snap

- Users can resize the brush/eraser directly from the contextual bar above the canvas (slider, exact numeric `px` box, or `[` / `]` keyboard shortcuts) with a live visual dot showing relative tip size.
- Holding **Ctrl** while dragging with **Brush** or **Eraser** snaps the stroke straight along the horizontal **X** or vertical **Y** axis from the initial pointer-down point, showing a live axis guide and clean preview line before committing on release.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Offscreen Alpha Hit-Testing Per Layer**
  - *Chosen Approach*: Compute true per-layer bounding boxes and alpha hit-tests by rendering individual candidate layers onto a reusable offscreen scratch canvas (scaled neatly to 128×128 for speed).
  - *Why*: Folder silhouettes, emblems, shapes, and text all have complex transparent contours — bounding-box-only clicking would falsely grab transparent corners and block clicking elements underneath.
- **Decision 2 — Non-Uniform Scale Support (`scaleX` / `scaleY`)**
  - *Chosen Approach*: Bottom-right resize updates both `scaleX` and `scaleY` independently by default (rotated into the layer's local coordinate frame), and locks `scaleX / scaleY` aspect ratio whenever **Shift** is held.
  - *Why*: Matches standard graphic design muscle memory and honors the requested **Shift** aspect-ratio constraint.
- **Decision 3 — Progressive System Font Loading**
  - *Chosen Approach*: Ship a rich default font menu that works instantly offline in every browser, enhanced with a one-click **Load System Fonts** trigger using `window.queryLocalFonts()` where supported (falling back gracefully with a clear toast if unsupported/denied).
  - *Why*: Never blocks the user with permission popups on arrival while still enabling real OS font enumeration on demand.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        Toolbox (Left Rail)                             │
│  [Select] [Brush] [Eraser] [Fill] [Dropper] [Shape ◢] [Text] [Color]   │
│                                              └─ Flyout: Rect/Round/    │
│                                                 Ellipse/Line           │
└───────────────────────────────┬────────────────────────────────────────┘
                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 CanvasStage (Center Workspace)                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ Contextual Tool Options Bar                                      │  │
│  │ • Select: [x] Auto-Select · Layer stats · Shift/Ctrl hints       │  │
│  │ • Brush:  Size slider/px + dot preview · Opacity · Hard · Color  │  │
│  │ • Shape:  Rect|Round|Ellipse|Line · Fill · Stroke · Color        │  │
│  │ • Text:   Input (auto-focus) · Font/+Sys · [B][I][U] · Size/Col  │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ Alpha Checkerboard + Live Canvas2D                               │  │
│  │ + Interactive SVG Transform Gizmo:                               │  │
│  │   • Top-right circular Rotate Handle (center pivot)              │  │
│  │   • Bottom-right square Resize Handle (Shift = keep ratio)       │  │
│  │   • Ctrl X/Y axis snap dashed guide line (Move & Brush/Eraser)   │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### Data Model Additions

- **`TextLayerData`**: Extend `fontFamily` to `string` (supporting any system font), add optional `italic?: boolean` and `underline?: boolean` flags alongside `fontWeight` (`400 | 700`), `fontSize`, and `color`.
- **`ShapeSubTool`**: `'rect' | 'roundRect' | 'ellipse' | 'line'` stored cleanly in app state so the merged `Shape` button remembers the user's last selected subtool.
- **`LayerBounds`**: Computed tight alpha bounding box `{ cx, cy, width, height, minX, minY, maxX, maxY, rotation }` in master 256×256 coordinates used for both Auto-Select hit-testing and SVG transform gizmo placement.
