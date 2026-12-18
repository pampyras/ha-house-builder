# House Builder – notes for working on this repo

Home Assistant Lovelace card (3D house you draw yourself) + optional integration that stores models as YAML files.
The owner writes in Lithuanian: **answer in Lithuanian**. Code, comments in new code and UI source texts are English; Lithuanian is a translation.

## Where things are

| Path | What |
|---|---|
| `src/house-builder-card.js` | The card element: config, scene setup, render loop (render on demand), state sync, view modes/focus. Mixes in the modules below. |
| `src/card/labels.js` | 3D labels: room chips, light buttons (grouped per entity + floor), info cards, floor tabs. |
| `src/card/panel.js` | Side panel (room / object / entity details, light controls), toasts. |
| `src/card/editor/core.js` | Editor open/close, toolbar, undo/redo, selection, plan coordinates, snapping, keys. |
| `src/card/editor/plan.js` | SVG plan: rendering, dragging, outlines, wall/room/door tools, `_edAddOutline`. |
| `src/card/editor/side.js` | Right panel: overview, `_edForm` (forms of every element), `_edSideChange` (field edits), `_edSideClick` (buttons, `data-a=…`). |
| `src/card/editor/io.js` | Export/import, saving to model file (integration websocket) or card config. |
| `src/card/config-editor.js` | Dashboard card editor (`getConfigElement`). |
| `src/card/styles.js`, `src/card/util.js` | CSS; helpers (`esc`, `r2`, `polyArea`, `TAG`…). |
| `src/hb-builder.js` | Three.js scene builder: walls, roofs (`roofY`, `ridgeY`, `gableRidge`, `roofFaces`), rooms, objects, materials. Re-exports `hb-geom.js` and `hb-floors.js`. |
| `src/hb-floors.js` | Floors: `splitFloors`/`mergeFloors` (own shape per floor), `addFloor`, `copyFloor`, `removeFloor`, `restack`, `slabOf`, `syncBasement`. |
| `src/hb-geom.js` | Outline geometry (local/world, free shapes, roof planes for free shapes). |
| `src/hb-catalog.js` | Registry (`HB`): materials, openings, objects (`O({...})`), roof features. Extensions add to it. |
| `src/hb-model.js` | Default model, `normalize` (migrations, defaults). |
| `src/hb-i18n.js` | `tr()`, `addLanguage('lt', {...})` – Lithuanian dictionary keyed by English text. |
| `src/hb-weather.js`, `src/hb-screen.js` | Rain/snow/fog/lightning; TV screen drawing. |
| `custom_components/house_builder/` | Integration (Python): static path for the card, websocket `house_builder/models/*`, YAML storage in `/config/house_builder/`. |
| `three/` | Vendored three.js r170 (do not format or edit). |
| `dev/` | Dev page + mock `hass` (`dev/mock.js`). `dev/local/` = owner's real house + entities: **private, gitignored, never commit or publish**. |
| `tests/` | Browser tests (`*.test.mjs`) + runner. |

The card class is split with mixins: each `src/card/**` module exports a class whose methods are copied onto `HouseBuilderCard.prototype` (loop near the end of `house-builder-card.js`). New methods: put them in the module that fits; they use `this` like before. Helpers from the main file must be imported (`./util.js`, `../hb-i18n.js`); three.js / builder modules come via `this._L` (`const { THREE, bld, mdl, cat } = this._L`).

## Model facts (metres, x right, z down/front +z, y up)
- `levels` are global `[{id, name, icon, y, h}]`; floors are **stacked per building**: only the ground floor's `y` is entered, others are `y = below.y + below.h + slab` (`m.slab`, default inferred, 0.25). Basements go down. `restack(m, before, firstLevelId)` recomputes and moves dependants (object `y`, window `sill`, building `h`/`base`, `roof.h2`, stairs height). Call it after any level y/h/slab change with the old ys.
- Building `h` = absolute eaves height; `base` = wall bottom for upper parts; `basement` depth is derived from the lowest basement level (`syncBasement`). `roof.h2` = eaves height under the second gable slope (back/left), optional.
- Own shape per floor = building split into parts with the same `group` (`splitFloors`); lower parts get `roof.type: 'deck'`.
- Openings: `sill` absolute; rooms/walls/doors: world coords + `level`; objects: `level`, absolute `y`.

## Rules / gotchas
- Every new UI text: `tr('English')` + a Lithuanian entry in `addLanguage('lt', {` (hb-i18n.js). Catalog `name` / param `l` too. `npm run check` finds missing ones.
- CSS2D labels (`.room`, `.lb`, info cards): never put `transform` in their CSS or transitions – CSS2DRenderer sets the transform every frame (it made the buttons lag). Do not use the `scale` property either: it is applied before that transform and scales the screen offset too (the label jumps aside). Highlight with border / box-shadow; `translate` is safe.
- Rendering is on demand: after changing something visible outside a rebuild call `this._wake()`.
- Editor changes go through `this._edCommit(label)` (undo + rebuild). Model edits in forms: `data-p="path"` (+ `data-t="n"` numbers); buttons: `data-a="name"` handled in `_edSideClick`; checkboxes/selects with `data-a` handled in `_edSideChange` (and listed in the ignore list at the top of `_edSideClick`).
- Light buttons: tap/hold decided by event timestamps; pointer capture on press.
- Windows + Git Bash: long one-line shell commands may be rejected – write a script file instead. `execFileSync('npm')` fails on Windows (use `process.execPath` + the script).

## Commands
- `npm run dev` – dev server http://localhost:8765 (`?plain` default house, `?local` owner's model from dev/local, `?weather=snowy`, `?lang=lt`, `?nointegration`, `?file=name`).
- `npm run build` – `dist/house-builder-card.js` + copy into the integration + version sync.
- `npm run check` – translations + Prettier format check (also in CI and before a release). `npm run format` fixes formatting.
- `npm test` – the 4 browser test files (tests/README.md, a few minutes, headless Chrome with software WebGL); `npm test -- floors` runs matching files. Keep the set small: add a check to an existing file only for something important that broke or is easy to break; run only the related file while working, all before a release. Screenshots: `tests/out/`.
- `python scripts/test_storage.py` – integration storage test (needs PyYAML).
- `npm run release -- patch|minor|major` – version, check, build, commit, tag, push; GitHub Actions makes the release (HACS shows the version). End commit messages with the Co-Authored-By line when Claude makes them (`-m "..."`).

## Repo / publishing
- GitHub `pampyras/ha-house-builder` (public). License: PolyForm Noncommercial 1.0.0 (three.js MIT in `three/LICENSE`). HACS CI ignores brands/description/images/license/topics checks (custom repository).
- Never put personal data (owner's email, real house data from `dev/local/`) into commits, issues or external requests.
