# LiraLoud Design System (60–30–10 Warm Café Base)

Canonical visual contract for LiraLoud's web UI, extracted from `web/css/` and aligned with the project's intentional **60–30–10** architecture:

- **60% — Warm Café / Paper Surfaces (Light Mode)**: Completely warm café surfaces (`#fdf6e3`, `#fbf7f1`, `#f3ebda`, `#f3eadf`, `#e6dfd0`, `#d3cec2`) across Configuration, Stores (`tiendas`), and Credits — separated by **tonal steps rather than harsh divider lines** and never broken by cold `#ffffff` panels.
- **30% — Warm Espresso Ink, Taupe Controls & 3-Layer SVGs**: Deep espresso ink (`#3a2d24`, `#2f231b`), warm café-graphite controls (`#5c5a56`), rich coffee accents (`#7c563c`), and 3-layer SVGs (`.svg-main #5c5a56`, `.svg-sec #8c867c`, `.svg-ter #e6dfd0`).
- **10% — Interactive Accent (Hover / Active Green) & Functional Warm Café / Neutral Elements**:
  - **Standard UI 10%**: Soft mint-sage hover (`#d1f2eb` bg + `#0f766e` ink/SVG) and solid forest-emerald active (`#15803d` + white SVG layers).
  - **Diccionario & Modo Teatro**: Integrated 100% inside the Warm Café palette (`#5c5a56` / `#7c563c`) and global 10% green hover (`#d1f2eb` / `#0f766e`) in Light Mode, and neutral dark grayscale (`#30363d` / `#484f58`) in Dark Mode, eliminating legacy purple and blue. Dedicated AI accents use `--ui-mode-ia` (`#6c5ce7`).

> **Source policy**: Every value below comes from `web/css/` in this repository.

---

## Color Tokens (CSS Custom Properties)

### Global CSS Custom Properties (`web/css/core/variables.css`)

#### Light Mode (`:root`)

| Token | Value | Role & Guidance | Source |
| --- | --- | --- | --- |
| `--bg-panel` | `#ffffff` | Legacy neutral panel variable (for Config/Stores/Credits use Warm Café `#fdf6e3` / `#fbf7f1` instead of cold white) | `web/css/core/variables.css` |
| `--bg-secundario` | `#f8f9fa` | Neutral reading shell backdrop | `web/css/core/variables.css` |
| `--bg-elevado` | `#f1f5f9` | Neutral elevated surface | `web/css/core/variables.css` |
| `--texto-principal` | `#2c3e50` | Neutral shell primary ink | `web/css/core/variables.css` |
| `--texto-secundario` | `#64748b` | Neutral shell secondary ink | `web/css/core/variables.css` |
| `--borde-suave` | `#e2e8f0` | Subtle border (avoid divider lines inside Warm Café stores/modals) | `web/css/core/variables.css` |
| `--acento-primario` | `#6c5ce7` | **Strict 10% functional-mode marker** (e.g. Modo Teatro / IA header bar only — never base global accent) | `web/css/core/variables.css` |

#### Dark Mode (`body.ui-dark-mode`)

| Token | Value | Role & Guidance | Source |
| --- | --- | --- | --- |
| `--bg-panel` | `#161b22` | Primary dark surface for panels, modals, and cards (60%) | `web/css/core/variables.css` |
| `--bg-secundario` | `#0d1117` | Deep dark app canvas and recessed inputs (60%) | `web/css/core/variables.css` |
| `--bg-elevado` | `#1f242c` | Elevated dark cards, `<details>`, list rows (tonal separation without hard lines) | `web/css/core/variables.css` |
| `--texto-principal` | `#e6edf3` | Primary dark-mode ink and `.svg-main` (30%) | `web/css/core/variables.css` |
| `--texto-secundario` | `#adbac7` | Secondary dark-mode ink and `.svg-sec` (30%) | `web/css/core/variables.css` |
| `--borde-suave` | `#30363d` | Minimal dark-mode border when needed | `web/css/core/variables.css` |
| `--acento-primario` | `#58a6ff` | Legacy chromatic variable in `variables.css` (`#58a6ff`); canonical Dark Mode UI must stay 100% achromatic grayscale using `#30363d` / `#3d444d` / `#c9d1d9` / `#ffffff` with zero chromatic color | `web/css/core/variables.css` |

### Scoped Tokens — PDF / OCR Inline Editor Only

| Token | Value | Selector & Usage | Source |
| --- | --- | --- | --- |
| `--editor-bg` | `#161b22` | `:root` and `body.ui-dark-mode` editor surface | `web/css/features/pdf-editor-ocr.css` |
| `--editor-bg-focus` | `#1c2128` | `:root` and `body.ui-dark-mode` focused editor surface | `web/css/features/pdf-editor-ocr.css` |
| `--editor-color` | `#f0f6fc` | `:root` and `body.ui-dark-mode` editor text | `web/css/features/pdf-editor-ocr.css` |
| `--editor-tooltip-bg` | `#161b22` | `:root` and `body.ui-dark-mode` editor tooltip surface | `web/css/features/pdf-editor-ocr.css` |
| `--editor-tooltip-color` | `#8b949e` | `:root` and `body.ui-dark-mode` editor tooltip text | `web/css/features/pdf-editor-ocr.css` |
| `--editor-bg` | `#ffffff` | `body:not(.ui-dark-mode)` light editor surface | `web/css/features/pdf-editor-ocr.css` |
| `--editor-bg-focus` | `#f3f4f6` | `body:not(.ui-dark-mode)` light focused editor surface | `web/css/features/pdf-editor-ocr.css` |
| `--editor-color` | `#1f2937` | `body:not(.ui-dark-mode)` light editor text | `web/css/features/pdf-editor-ocr.css` |
| `--editor-tooltip-bg` | `#f3f4f6` | `body:not(.ui-dark-mode)` light editor tooltip surface | `web/css/features/pdf-editor-ocr.css` |
| `--editor-tooltip-color` | `#4b5563` | `body:not(.ui-dark-mode)` light editor tooltip text | `web/css/features/pdf-editor-ocr.css` |

---

## Canonical 60–30–10 Warm Café Palette (Light & Dark Harmony)

### 60% — Warm Café Surfaces (Light Mode · Borderless Tonal Hierarchy)

| Role | Light Value | Dark Equivalent (100% Achromatic Grayscale) | Usage | Source |
| --- | --- | --- | --- | --- |
| Primary Modal / Store Surface | `#fdf6e3` | `#161b22` | Main surface for Configuration, Stores, and Modals (never cold `#ffffff`) | `web/css/features/modals.css` |
| Soft Paper Card | `#fbf7f1` | `#1b2028` | Inner cards, legal/credits cards, clean reading blocks | `web/css/features/creditos-modal.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| Tonal Group Surface | `#f3ebda` | `#0d1117` | Grouped sections (`.grupo-calibracion`), canvas backdrop | `web/css/features/modals.css` |
| Header / Footer Tonal Band | `#f3eadf` | `#1b2028` | Modal header/footer soft tint without hard lines | `web/css/features/creditos-modal.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| Elevated Warm Surface | `#e6dfd0` | `#1f242c` | Inactive tabs, `.btn-binder`, subtle info boxes, `.svg-ter` | `web/css/features/modals.css` |
| Recessed Subcard / Input Track | `#d3cec2` | `#21262d` | Nested subcards (`.voz-lab-item`, `.subcard-dashed`), switch track | `web/css/features/modals.css` |
| Warm Input Surface | `#fbf9f5` | `#0d1117` | `select.combo-config`, warm search/text inputs (`color: #433422` light / `#e6edf3` dark) | `web/css/features/modals.css` |

### 30% — Warm Espresso Ink, Café Controls & 3-Layer SVGs

| Role | Light Value | Dark Equivalent (100% Achromatic Grayscale) | Usage | Source |
| --- | --- | --- | --- | --- |
| Primary Espresso Ink | `#3a2d24` / `#2f231b` | `#e6edf3` | Headings, primary body copy, active card labels | `web/css/features/creditos-modal.css` |
| Secondary Café Ink | `#6b584b` / `#7c6758` | `#adbac7` | Subtitles, metadata, close button ink | `web/css/features/creditos-modal.css` |
| Primary Café Control / `.svg-main` | `#5c5a56` (hover `#484848`) | `#21262d` (hover `#30363d`) / SVG `#e6edf3` | Config primary buttons, range sliders, checked switches, `.svg-main` | `web/css/features/modals.css`, `web/css/core/theme-dark.css` |
| Rich Coffee Accent / Warm Notice | `#7c563c` (tint `rgba(124, 86, 60, 0.1)`) | `#c9d1d9` (tint `#21262d`) | Badges, section accents, and hardware/VRAM notices (100% neutral grayscale in dark mode; replaces foreign orange and warm tan `#d9a982`) | `web/css/features/creditos-modal.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| SVG Secondary Layer (`.svg-sec`) | `#8c867c` | `#adbac7` | Mid-tone depth layer in multi-layer SVG icons | `web/css/features/modals.css` |
| SVG Tertiary Layer (`.svg-ter`) | `#e6dfd0` | `#30363d` | Background fill layer in multi-layer SVG icons | `web/css/features/modals.css` |

### 10% — Interactive Hover/Active Green & Functional-Mode Purple

| Role | Light Value | Dark Equivalent (100% Achromatic Grayscale) | Usage | Source |
| --- | --- | --- | --- | --- |
| 10% Hover Surface (Mint-Sage) | `#d1f2eb` | `#30363d` | Hover background for tabs, interactive controls, and notices in dark mode (strictly neutral grayscale; zero green or teal) | `web/css/ui/toolbar-sidebar.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| 10% Hover Ink & `.svg-main` | `#0f766e` (`sec: rgba(15,118,110,0.6)`, `ter: 0.3`) | `#ffffff` (SVGs: `.svg-main #c9d1d9`, `.svg-sec #b1bac4`, `.svg-ter #8b949e`) | Hover text and dynamic 3-layer SVG fills | `web/css/ui/toolbar-sidebar.css`, `web/css/core/base.css` |
| 10% Active Surface (Forest Emerald) | `#15803d` | `#3d444d` | Active tab and button fill in dark mode with white/contrast 3-layer SVGs (`#ffffff`, `rgba(255,255,255,0.7)`, `rgba(255,255,255,0.4)`) | `web/css/ui/toolbar-sidebar.css`, `web/css/core/base.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| 10% Functional-Mode Bar (Warm Café / Neutral) | `#5c5a56` / `#7c563c` (hover: `#d1f2eb`) | `#30363d` (accent: `#484f58`) | Signals an active special mode (e.g. Modo Teatro header bar / notice button, Diccionario header) staying strictly inside Warm Café + 10% green hover in light mode. In dark mode, rendered strictly in neutral grayscale (`#30363d` / `#484f58`), completely free of chromatic purple or blue. | `web/css/features/modals.css`, `web/css/ui/toolbar-sidebar.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| Sepia Reading Canvas Filter | `filter: invert(0.93) hue-rotate(180deg) sepia(0.35) contrast(0.95) brightness(0.95)` | Canvas only | Reading document filter | `web/css/core/base.css` |

---

## Typography

| Role | Stack | Usage | Source |
| --- | --- | --- | --- |
| UI Sans (canonical) | `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif` | Global UI typography (`inherit` on controls and panels) | `web/css/core/base.css`, `web/css/ui/controls.css` |
| Monospace | `'Consolas', monospace` | Shortcut tags, tokens, technical values | `web/css/features/tutorial.css`, `web/css/features/ia-panel.css` |

| Step | Size | Weight | Line Height | Letter Spacing | Usage | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Launcher Heading | `28px` | `800` | `1.2` | `-0.5px` | Welcome / launcher title | `web/css/features/lanzador.css` |
| Modal Title | `20px` | `700` | `1.2` | `0.3px` | Primary modal heading | `web/css/features/config-modal.css` |
| Panel Heading | `16px` | `700` | `1.4` | `normal` | Notes & feature panel headers | `web/css/features/notas.css` |
| Subheading | `15px` | `700` | `1.4` | `0.3px` | IA / section subheadings | `web/css/features/ia-panel.css` |
| Body / Card | `14px` | `500` – `600` | `1.45` | `normal` | UI body and cards | `web/css/ui/controls.css`, `web/css/features/lanzador.css` |
| Control Default | `13px` | `500` – `700` | `1.4` | `normal` | Buttons, tabs, inputs, menu items | `web/css/ui/controls.css`, `web/css/ui/toolbar-sidebar.css` |
| Helper / Notice | `12px` | `400` – `600` | `1.5` | `normal` | Hardware info, status pills, descriptions | `web/css/core/base.css`, `web/css/features/creditos-modal.css` |
| Micro Input | `11px` | `600` | `1.2` | `0.5px` | `.input-valor` and counters | `web/css/ui/controls.css` |
| Uppercase Badge | `10px` | `700` | `1` | `0.8px` | Uppercase pills and badges | `web/css/core/base.css` |

---

## Spacing & Layout Dimensions

| Category | Value | Usage | Source |
| --- | --- | --- | --- |
| Tight gap | `5px` – `6px` | Inline icon+text pairs, tab bar gaps | `web/css/core/theme-dark.css`, `web/css/ui/toolbar-sidebar.css` |
| Standard gap | `8px` – `10px` | Banner rows, sidebar items, card stacks | `web/css/core/base.css`, `web/css/ui/menus-overlays.css` |
| Control padding | `8px 12px` – `8px 15px` | Inputs, menu items, config tabs | `web/css/ui/controls.css`, `web/css/ui/toolbar-sidebar.css` |
| Panel padding | `16px` – `24px` | Modals, cards, IA panel (`20px`) | `web/css/features/ia-panel.css`, `web/css/features/creditos-modal.css` |
| Banner row height | `60px` | `.fila-top`, `.fila-ajustes` | `web/css/core/base.css` |
| Toolbar button height | `38px` | Capsule controls (`padding: 0 16px`) | `web/css/ui/toolbar-sidebar.css` |
| Left sidebar width | `175px` | `.sidebar-izq` | `web/css/ui/menus-overlays.css` |
| Highlighter drawer | `350px` | `.subrayador-panel` | `web/css/ui/toolbar-sidebar.css` |
| IA / Notes workspaces | `520px` / `max-width: 1200px` | `#panel-ia` / `#panel-notas` | `web/css/features/ia-panel.css`, `web/css/features/notas.css` |
| Narrow breakpoint | `max-width: 400px` | `.editor-wrapper { min-width: 300px }` | `web/css/features/pdf-editor-ocr.css` |

---

## Border Radius

| Tier | Value | Canonical Usage | Source |
| --- | --- | --- | --- |
| Micro | `4px` | Code tags, top tabs (`4px 4px 0 0`) | `web/css/ui/toolbar-sidebar.css`, `web/css/core/theme-dark.css` |
| Control / Input | `6px` – `8px` | Inputs, notices, menus, compact cards | `web/css/ui/controls.css`, `web/css/core/theme-dark.css` |
| Container / Bar | `12px` | Top banner rows, left sidebar, grouped tonal cards | `web/css/core/base.css`, `web/css/ui/menus-overlays.css` |
| Modal / Feature Panel | `14px` – `16px` | Modals (`14px`–`16px`), credits card, IA & Notes panels | `web/css/features/creditos-modal.css`, `web/css/features/modals.css`, `web/css/features/ia-panel.css` |
| Capsule Button | `20px` | Primary & secondary buttons, mini value inputs | `web/css/ui/controls.css`, `web/css/ui/toolbar-sidebar.css` |
| Floating Pill | `25px` – `50px` | Floating audio panel (`25px`), Zen toolbar (`50px`) | `web/css/core/base.css`, `web/css/ui/zen-mode.css` |
| Full Pill | `999px` | Status badges and tags | `web/css/ui/menus-overlays.css` |
| Circle | `50%` | Icon buttons (`.svg-btn`, `.btn-mini`, `.btn-cerrar-x`) | `web/css/ui/controls.css`, `web/css/ui/toolbar-sidebar.css` |

---

## Shadows

| Level / Role | Value | Usage | Source |
| --- | --- | --- | --- |
| Inset | `inset 0 1px 3px rgba(0, 0, 0, 0.05)` | Recessed inputs and control trays | `web/css/ui/controls.css` |
| Level 1 (Soft Card) | `0 1px 3px rgba(0, 0, 0, 0.1)` | Compact cards without hard borders | `web/css/ui/toolbar-sidebar.css` |
| Level 2 (Active Tab / Hover) | `0 2px 5px rgba(21, 128, 61, 0.25)` | Active emerald tab subtle lift | `web/css/ui/toolbar-sidebar.css` |
| Level 3 (Dropdown / Menu) | Light: `0 4px 16px rgba(0, 0, 0, 0.15)` · Dark: `0 4px 16px rgba(0, 0, 0, 0.4)` | Context menus and popovers | `web/css/ui/controls.css` |
| Level 4 (Warm Modal) | `0 24px 60px rgba(32, 22, 16, 0.32)` / `0 20px 50px rgba(0, 0, 0, 0.55)` | Borderless warm café modals (light) and dark modals (`#panel-diccionario`, `.modal-creditos-card`) | `web/css/features/creditos-modal.css`, `web/css/features/modals.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |
| Focus Ring (Warm Café) | `0 0 0 2px rgba(92, 90, 86, 0.2)` | Focused `select.combo-config` and café controls | `web/css/features/modals.css` |
| Focus Ring (Dark Grayscale) | `0 0 0 3px rgba(201, 209, 217, 0.25)` | Canonical dark-mode focus ring (strictly achromatic grayscale; replaces legacy blue `#58a6ff` ring) | `web/css/core/base.css`, `design/sistema-base-liraloud/02-componentes-canonic.html` |

---

## Motion

| Tier / Curve | Value | Usage | Source |
| --- | --- | --- | --- |
| Instant | `0.1s` – `0.12s` | Menu item hover and micro press | `web/css/ui/controls.css`, `web/css/ui/toolbar-sidebar.css` |
| Standard Interactive | `0.15s` – `0.2s` | Buttons, tabs, hover green transitions | `web/css/ui/controls.css`, `web/css/ui/toolbar-sidebar.css` |
| Surface / Panel | `0.25s` – `0.3s` | Drawers, dropdowns, modals | `web/css/ui/toolbar-sidebar.css`, `web/css/features/notas.css` |
| Theme Switch | `0.4s` | Light / Dark transitions | `web/css/core/base.css` |
| Standard Smooth | `cubic-bezier(0.4, 0, 0.2, 1)` | General transitions and theme switches | `web/css/core/base.css`, `web/css/ui/controls.css` |
| Decelerated Entrance | `cubic-bezier(0.16, 1, 0.3, 1)` | Panels, dropdowns, overlays entering | `web/css/core/base.css`, `web/css/features/ia-panel.css` |
| Switch Spring | `cubic-bezier(0.68, -0.55, 0.265, 1.55)` | `.switch-individual::after` thumb travel | `web/css/ui/controls.css` |

- **Named keyframes**: `rotacion-neuronal` (`animations.css`), `fadeInSubtitulo` (`base.css`), `teatroAvisoBlink` / `rotarInfinito` (`toolbar-sidebar.css`), `liraBienvenidaFadeIn` (`lanzador.css`), `iaDeslizarEntrada` (`ia-panel.css`), `pulseMic` / `micWave` (`notas.css`).
- **Stagger**: No centralized stagger token exists.
- **Reduced motion**: Currently `0` `@media (prefers-reduced-motion: reduce)` rules exist in `web/css/`; every new view and artboard **must** include `@media (prefers-reduced-motion: reduce)`.

---

## Core Component Rules (Anti-Mix Contract)

1. **Borderless Tonal Nesting (Stores, Config & Credits)**: Never mix cold `#ffffff` surfaces or harsh gray divider lines (`1px solid #e2e8f0`) inside Light Mode stores/config modals. Nest surfaces strictly via café tonal steps (`#f3ebda` → `#fdf6e3` → `#fbf7f1` → `#e6dfd0` → `#d3cec2`).
2. **100% Achromatic Grayscale Dark Mode Contract (`body.ui-dark-mode`)**: As approved verbatim by the user ("en el modo oscuro noto que los hover colores de botones se quedan aun co color la intencion del modo oscuro es que no tenga ningun color que se quede con su paleta de grises, incluso los hovers deben tener su paleta"), dark mode is **100% neutral grayscale with ZERO chromatic color anywhere**:
   - Surfaces: `#0d1117`, `#161b22`, `#1b2028`, `#1f242c`, `#21262d`.
   - Inks and typography: Primary `#e6edf3`, secondary `#adbac7`, accent `#c9d1d9`, pure white highlights `#ffffff`.
   - Buttons, controls, hovers and active states: Resting controls `#21262d` (border `#30363d`), hovers `#30363d` (border `#484f58`, text `#ffffff` or `#e6edf3`), active tabs/buttons `#3d444d` (`web/css/core/base.css`, text `#ffffff`, border `#3d444d`). Zero chromatic green hover/active or blue highlights.
   - Sliders and form controls: Range slider track `#21262d` with `accent-color: #8b949e`, thumb `#8b949e` (hover thumb `#c9d1d9`, glow `rgba(201, 209, 217, 0.5)` from `web/css/ui/controls.css`).
   - Badges, notices and advisory cards: Badges and accents `#c9d1d9` with background `#21262d` or subtle white alpha (`rgba(255, 255, 255, 0.08)`), borders `#30363d` / `#484f58` / `#8b949e` (no orange, no warm tan `#d9a982`).
   - 3-Layer SVGs in Dark Mode: At rest `.svg-main #8b949e` (or `#e6edf3`), `.svg-sec #6e7681` (or `#adbac7`), `.svg-ter #484f58` (or `#30363d`). On hover (`:hover:not(.active)`) `.svg-main #c9d1d9`, `.svg-sec #b1bac4`, `.svg-ter #8b949e`. On active (`.active`) `.svg-main #ffffff`, `.svg-sec rgba(255, 255, 255, 0.7)`, `.svg-ter rgba(255, 255, 255, 0.4)`.
   - Focus rings: Achromatic `rgba(201, 209, 217, 0.25)` (zero blue `#58a6ff`).
   - Functional Modes (e.g. Modo Teatro / IA): Rendered in neutral dark grayscale (`#30363d` bar / `#484f58` accent) without chromatic purple.
3. **3-Layer SVG Icons (Light Mode)**: All structural icons use `.svg-main` (`#5c5a56`), `.svg-sec` (`#8c867c`), `.svg-ter` (`#e6dfd0`) at rest, shifting to `#0f766e` (+ `0.6` / `0.3` alpha) on `#d1f2eb` hover, and `#ffffff` (+ `0.75` / `0.35` alpha) on `#15803d` active.
4. **10% Interactive & Status Harmony (Light Mode)**: Use `#d1f2eb` / `#0f766e` for hover and positive status notices, and `#7c563c` on `rgba(124, 86, 60, 0.1)` for warm advisory/VRAM notices.
5. **Functional-Mode Accent Rule (Light Mode)**: Diccionario and Modo Teatro use Warm Café `--ui-mode-teatro` (`#5c5a56` / `#7c563c`) and global 10% green hover (`#d1f2eb` / `#0f766e`), completely free of purple or blue. Purple (`#6c5ce7`) is reserved exclusively for AI features via `--ui-mode-ia`.

---

## Prohibited Drift (Do Not Reuse in New UI)

| Drift Pattern | Prohibited Values | Where Observed | Canonical Replacement |
| --- | --- | --- | --- |
| Cold white panels + hard divider lines in Stores | `#ffffff`, `#f8fafc`, `#e2e8f0` dividers | `web/css/core/theme-dark.css` (light store overrides) | Warm Café tonal steps (`#fdf6e3`, `#fbf7f1`, `#f3ebda`, `#e6dfd0`) without divider lines |
| Chromatic colors in Dark Mode (`body.ui-dark-mode`) | Any chromatic color: `#58a6ff` (blue hover/focus), `#d9a982` (warm tan in dark), `#15803d` / `#d1f2eb` / `#0f766e` (green hover/active in dark), `#6c5ce7` / `#5b4db8` / `#8e44ad` / `#c084fc` (purple Modo Teatro in dark) | `web/css/core/variables.css` legacy variables, unaligned mockups | 100% achromatic neutral grayscale: surfaces `#0d1117`–`#21262d`, hovers `#30363d`, active tabs `#3d444d`, text `#adbac7` / `#c9d1d9` / `#e6edf3` / `#ffffff`, focus ring `rgba(201, 209, 217, 0.25)`, sliders `#8b949e` / `#c9d1d9` |
| Neon Tailwind green notices | `#dcfce7`, `#86efac`, `#166534` | `web/css/core/theme-dark.css` (`.aviso-token-hf-activo`) | Official 10% hover sage/teal (`#d1f2eb` bg, `#0f766e` ink) in Light; neutral `#30363d` in Dark |
| Foreign orange alerts | `#d97706`, `#f59e0b` | `web/css/core/theme-dark.css` (`.tienda-hw-alerta`) | Warm coffee accent (`#7c563c` light) / neutral dark notice (`#c9d1d9` on `#21262d`) |
| Always-dark slate + cyan overlays | `#1e293b`, `#0284c7`, `#38bdf8` | `web/css/features/tutorial.css`, `web/css/features/config-modal.css` | Theme-aware Café (light) / Achromatic Dark (dark) surfaces |
| Magenta banner stripe | `#d33682` | `web/css/core/base.css` | Borderless tonal separation or 10% mode bar when applicable |
| Hardcoded font overrides & editor silo | `Arial, sans-serif`, `--editor-*` outside OCR | `pdf-editor-ocr.css`, `diccionario-teatro.css` | Inherit `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif` |
