# Browser tests

Only the checks that protect the most important things:

| File | Checks |
|---|---|
| `model-files` | saving to model files (integration) and to the card configuration, loading, the card editor – no lost data |
| `floors-per-building` | stacked floors, basement depth, adding/removing floors, several buildings |
| `editor-outlines` | drawing exterior walls: joining parts, cutting, separate buildings, interior walls |
| `roof-lights-shapes` | different wall height under each gable slope, own shape for one floor, linking lights, light button stays in place on hover |

Each file starts the dev server (port 8798, or `HB_TEST_PORT`) and a headless Chrome with software WebGL and drives the card with the mock Home Assistant from `dev/mock.js`.

```bash
npm test                 # all four (a few minutes)
npm test -- floors       # only files whose name contains "floors"
```

Chrome is found automatically; otherwise set `CHROME`. Screenshots go to `tests/out/` (ignored by git). `floors-per-building` also checks the owner's real model when `dev/local/mano-namas.json` exists.
