# House Builder (house-builder-card)

**English** · [Lietuviškai](README.lt.md)

A 3D house model for your Home Assistant dashboard that you draw yourself: buildings, roofs, windows, doors, rooms, interior walls, stairs, surfaces, fences with gates, lights, furniture and plants. Lights, gates and other devices are linked to HA entities. The card works offline; three.js is included in the card file.

## Install with HACS

The repository can be added in two ways:

- **Integration (recommended).** It brings the card *and* keeps house models as YAML files in `/config/house_builder/`, so each card can choose its model.
  1. HACS → ⋮ → *Custom repositories* → `https://github.com/pampyras/ha-house-builder`, type **Integration**. Download "House Builder".
  2. Restart Home Assistant, then *Settings → Devices & services → Add integration → House Builder*.
  3. Reload the browser page. No dashboard resource is needed: **delete** an older `/hacsfiles/ha-house-builder/…` or `/local/house-builder-card.js` resource.
- **Dashboard (card only).** Same repository, type **Dashboard**. HACS adds the resource. The model is then kept inside the card configuration (`model:`); files and choosing a model need the integration.

If your dashboards are managed in YAML, add the resource yourself (`/hacsfiles/ha-house-builder/house-builder-card.js`, type `module`) when you use the Dashboard type.

## Install manually

1. Copy `dist/house-builder-card.js` to `/config/www/`.
2. Add a resource: *Settings → Dashboards → ⋮ → Resources* → `/local/house-builder-card.js?v=0.4.0`, type **JavaScript module**. Increase `?v=` after each update.

## Add the card

A "panel" view works best:

```yaml
type: custom:house-builder-card
height: calc(100vh - 56px)
```

Administrators see an **Edit house** button. Until the first save a simple two-floor starter house is shown.

## Saving and model files

- **With the integration**, **Save** writes `/config/house_builder/<name>.yaml` and sets `model_file: <name>` in *this* card. Choose the file (or *New file…*) in the editor's site settings before saving. The previous version is kept as `<name>.yaml.bak`.
- Pick the model of a card in the dashboard's card editor (a list of the files), or in YAML:

  ```yaml
  type: custom:house-builder-card
  model_file: house
  ```

  Several cards can show the same file; open cards reload when it is saved. Files are part of Home Assistant backups. You can edit them by hand (YAML; quote `'on'`/`'off'` when you mean text) – the card reads the file when the page loads.
- **Without the integration**, Save writes the model into this card's configuration (`model:`). Dashboards in YAML mode cannot be changed by the card: copy the model from **Export**, or install the integration (files are written even then; add `model_file:` to the card yourself).
- Updating the card never changes your model. Older models are converted when they are opened; the converted model is written on the next save. **Export** / **Import** move a model between houses or keep a copy.
- Moving an existing card to a file: open the editor, check the file name in the site settings and press Save – the card switches to `model_file:` and the big `model:` block disappears from the dashboard.

## Options

| Key | Default | Purpose |
|---|---|---|
| `height` | `80vh` | Card height |
| `language` | HA language | `lt` or `en`. If not set: Lithuanian when HA is in Lithuanian, otherwise English |
| `quality` | `high` | `low`: no shadows and fewer lights, for weak devices |
| `room_shadows` | `6` | How many room lights cast shadows at once |
| `light_icons` | `true` | Round buttons over lights that have an entity: tap switches the light, hold (or right-click) opens brightness, colour temperature, colour and effect – only what the light supports |
| `min_distance` | `8` | How close you can zoom in, in metres |
| `night_brightness` | `50` | How light the night is: `0` (dark) … `100` (very light). Also in the editor's *Site* settings; the card option wins |
| `sky` | `true` | Sun and clouds by day, moon (in its real phase) and stars at night; the number of clouds follows the weather. `false` hides them. Also in the editor's *Site* settings |
| `show_values` | `false` | Room and marker labels list their devices with values. The **Show values** button in the view switches it in each browser |
| `start_level` | `yard` | Start view (`yard` or a floor id) |
| `weather` | first `weather.*` | Sky, rain, snow, fog and lightning follow this entity |
| `effects` | `auto` | `auto` (follow the weather), `off`, `rain`, `snow`, `storm` (rain with lightning) or `fog`. The editor has the same choice in the site settings |
| `extensions` | `[]` | Extension modules, e.g. `['/local/my-furniture.js']` |
| `model_file` | – | Model file `/config/house_builder/<name>.yaml` (integration) |
| `model` | – | The model inside the card configuration (without the integration) |

## Drawing walls

The **Wall** tool has four types:

- **Exterior wall (all floors)**: click the corners and close the outline. You get a building with the same shape on every floor.
- **Exterior wall (this floor)**: changes only the selected floor. The building is split into floors with their own outlines; uncovered parts of a lower floor become a terrace. An outline drawn inside the existing one replaces that floor's shape.
- **Interior wall (this floor)**: a free line on the selected floor.
- **Interior wall (all floors)**: the same wall on each floor of the building.

To add a part to an existing building, start an exterior wall on one of its walls, draw the new part and return to a wall. A closed outline that touches the building is joined too. A line inside the building cuts a part out. For a separate building next to it, use the **Building** tool.

`Shift` keeps 45° angles, `Enter` finishes. To reshape a rectangular building, press **Free shape**, then drag corners or the middle points of walls. Double-click a wall point to add a corner, double-click a corner to remove it. Rooms move together with the exterior wall. In the building settings, **Different shape per floor** separates the floors and **Make all floors match this one** joins them again.

A gable roof on a rectangular building can have a different wall height under each slope (**Wall height under the slope** in the roof settings): the ridge moves and the pitch stays the same.

To give one floor its own outline (e.g. a larger ground floor), press the ▱ button next to that floor in the building's *Floors* section and drag its corners and walls; the other floors stay as they are.

A hip roof fits convex shapes exactly. On L or U shapes, hip and gable roofs cover the surrounding rectangle and are cut to the outline; a flat roof is the simplest choice there.

## Floors and basement

Floors are set per building: select a building and open its *Floors* section. Floors are stacked: you enter only the ground floor's **Floor above ground** and the **Height** of each floor, plus one **Slab thickness**. All other floor levels are calculated: upper floors go up from the ground floor, basements go down. A building's basement depth comes from its lowest basement floor. When a floor moves, its windows, objects, the building's walls and the stairs move along. Several buildings can share a floor (the same floor tab): a new building drawn with the exterior wall tool uses the existing floors, and *Share a floor of another building* adds one; the form shows which floors are shared.

Select a building and use **Add floor above** or **Add basement** in its *Floors* section. The walls are raised (or the basement is dug) and the new floor gets its own tab. **New floor copies** chooses which floor's rooms, interior walls, doors and windows are copied; by default the ground floor, or *Nothing* for an empty floor. Furniture and lights are not copied. Buildings with a different shape per floor get a new part on top. Remove a floor with its ✕ button: the walls get lower (or upper floors move down) and the floor's windows go away; if no other building uses the floor, its rooms and objects are removed too. The view shows tabs only for floors that some building, room or object uses.

## Objects and devices

**Lights**: every light with a `light.*` or `switch.*` entity gets a round button in the view (indoor ones on their floor, outdoor ones in the yard view). Tap to switch it on or off; hold it for brightness, colour temperature, colour and effects. Lights with the same device on one floor (or outside) share one button with a number. In a light's settings, **Same device for all similar lights here** gives all lights of that kind in the room (or outside) the same device, e.g. a light group or a switch for all garden lanterns. The same controls are shown in room panels for lights that are on.

Any object (sofa, tree, car…) can have a **main device** and a list of **other devices**. Clicking the object opens a panel with their controls. **Show a label with its state** adds a label above the object.

- **TV**: on a cabinet or on the wall. When its device is on, the screen shows the picture and title of what is playing (`media_player`), a camera, your own picture, a clock or an animation.
- **LED strip along the ceiling** (in lights): place it in a room and it follows the room's walls at the ceiling; you can skip walls. Colour and brightness come from the light entity. Place it outside a room for a straight strip.
- **Show only when**: an object can be shown only while an entity has a given state, e.g. a car while `device_tracker.car` is `home`. The state may be a list (`home, on`), a number comparison (`>20`, `<5`) or empty (shown while the entity is on / home / open). You can also hide the object for that state instead. The editor always shows every object.
- **Car**: choose the colour and paint (metallic, gloss, matte). For a realistic car with textures use a 3D model.
- **Your own 3D models**: a **Car** can use a real car model, and **Own 3D model (GLB)** places any `.glb` / `.gltf` file (furniture, a boat, a trampoline…). Put the file into `/config/www/models/` and enter `/local/models/my-car.glb` as the address. The model is scaled so its longest side matches **Model size**, stands on the ground and keeps the orientation from the file; use **Turn the model** if it faces the wrong way. For a car, a model facing +z (the glTF convention) points the same way as the built-in car. Free models: e.g. Poly Pizza, Sketchfab (*Download → glTF binary*); check the licence. Draco-compressed models are not supported; keep files small (a few MB), the whole file is downloaded by every browser that shows the card. If the file cannot be loaded, the built-in shape is shown and the editor shows the error.
- **Info card** (in markers): a card that stays in the 3D view and shows the name and current state of the chosen entities (temperatures, lights, doors…). Inside a room it is shown on that floor, outside in the yard view. Click it for the controls.
- **U-shaped stairs**: two flights with a landing. The opening in the floor above is cut automatically when the height matches that floor.

## Trying the weather effects

- In the editor: click an empty place (nothing selected), then in the *Site* section of the right panel set **Weather effects** to *Always rain*, *Always snow*, *Always thunderstorm* or *Always fog*. Save, or press Cancel to return to the weather.
- In the card: `effects: snow` (or `rain`, `storm`, `fog`).
- With the real weather: in HA *Developer tools → States* temporarily set your `weather.*` entity to `snowy`, `pouring`, `lightning-rainy` or `fog`. The integration overwrites it at its next update.
- In development: `http://localhost:8765/?weather=snowy` (`rainy`, `pouring`, `lightning-rainy`, `hail`, `fog`).

## Model

Coordinates are in metres. On the plan `x` goes right and `z` goes down (street side); `y` is height.

- `levels`: floors `{id, name, y, h}`. `y` is the floor height, `y + h` the cut height.
- `buildings`: `{x, z, w, d, rot, h, t, basement, wall, roof, openings, levels, skip, auto, pts}`.
  - `pts`: free outline in local coordinates, shared by all floors. Walls are then named `e0`, `e1`, …
  - `auto: true`: the size follows the building's rooms.
  - `roof.type`: `gable | hip | shed | flat | none`; `roof.features`: `solar`, `skylight`, `chimney`.
  - `openings`: windows and doors in exterior walls `{side, type, at, w, h, sill, room}`.
  - `group`, `base`: parts of a building whose shape differs per floor; walls run from `base` to `h`. `roof.type: deck` is a slab / terrace.
- `rooms`: `{level, building, pts, area, lights[], items[], temp, hum, motion, camera}`. Edges that are not on the building outline become interior walls.
- `walls`: drawn interior walls `{level (null = all floors), pts, t, mat}`.
- `doors`: doors and openings in interior walls `{level, x, z, w, h, type: door|opening, swing, flip}`.
- `surfaces`, `fences` (with `gates`), `objects`, `materials` (custom textures), `site`, `north`.

## Extensions

See `examples/hb-extension-example.js`. The module's `default` export receives the `HB` registry:

```js
export default (HB) => {
  HB.register('materials', { id: 'my_brick', name: { en: 'My brick', lt: 'Mano plyta' }, kinds: ['wall'], url: '/local/tex/brick.jpg', size: 1 });
  HB.register('objects', { id: 'my_bench', name: 'My bench', cat: 'furniture', params: [...], build(ctx, p) { ... } });
};
```

Names can be text or `{ en, lt }`. Registries: `materials`, `objects`, `openings`, `roofFeatures`, `fences`. An object's `build(ctx, p)` gets:

- geometry helpers: `ctx.box`, `ctx.cyl`, `ctx.bar`, `ctx.merge`, `ctx.wuv`;
- materials: `ctx.mat(id|'#hex', opts)`, `ctx.std`, `ctx.glass`;
- `ctx.ceiling(drop)` and `ctx.strip(a, b, y, color)` (the room's ceiling outline, a glowing strip), `ctx.screen(w, h, [x,y,z])` (a TV screen);
- `ctx.glow(geometry, [x,y,z], {dist})` (a glowing surface and light driven by the object's `entity`), `ctx.ring`, `ctx.branches`;
- `ctx.THREE`, `ctx.root`, `ctx.rnd`.

## Development

You need Node.js 20+ (Windows, macOS or Linux).

```bash
npm install
npm run dev          # http://localhost:8765 – preview with a mock hass, reloads when src/ changes
                     # http://localhost:8765/?lang=en – in English
                     # ?weather=snowy, ?weather=pouring, ?el=-10 (night)
npm run build        # src + three → dist/house-builder-card.js
npm run check        # Lithuanian translations + code format (Prettier)
npm run format       # format the code
npm test             # browser tests (tests/README.md); npm test -- floors runs some of them
```

To try it in a real Home Assistant without installing, start the server with your HA address and temporarily add the resource `http://localhost:8765/house-builder-card.js` (JavaScript module). This works only in a browser on the same computer. Disable the card's other resource meanwhile.

```powershell
$env:HA_URL = "http://homeassistant.local:8123"; npm run dev
```

UI text is written in English in the code. Other languages are dictionaries in `src/hb-i18n.js` keyed by the English text (Lithuanian is there now). To add a language, add a dictionary there with `addLanguage('de', { 'Edit house': 'Haus bearbeiten', … })`; missing entries show in English. The card picks the dictionary from the HA language or `language:`.

Code map: the card is split into `src/card/` (labels, panel, editor parts); `CLAUDE.md` describes the structure and rules for changes.

Model files: `scripts/test_storage.py` tests the integration's file storage (needs only PyYAML). In development (`npm run dev`) the integration and the dashboard configuration are imitated in the browser: `?file=house` opens a model file, `?nointegration` shows the card without the integration.

### Release

`npm run release -- minor` (or `patch`, `major`, or an exact version such as `0.6.0`) does everything: it raises the version in `package.json`, builds (the card is copied into `custom_components/house_builder/frontend/` and the integration gets the same version), commits all changes, creates the tag `vX.Y.Z` and pushes `main` and the tag to GitHub. GitHub Actions then creates the release with the card file attached, and HACS shows it as a new version instead of a commit id.

Options: `--dry` only shows what would happen, `--no-push` does everything locally, `-m "text"` adds a line to the commit message. The script stops if you are not on `main`, if GitHub has commits you do not have, or if the tag already exists.

## License

Free for personal, hobby, educational and other noncommercial use under the [PolyForm Noncommercial License 1.0.0](LICENSE). Commercial use is not allowed without a separate permission from the author. The bundled three.js keeps its MIT license ([three/LICENSE](three/LICENSE)).
