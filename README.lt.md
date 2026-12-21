# Namo konstruktorius (house-builder-card)

[English](README.md) · **Lietuviškai**

3D namo modelis Home Assistant skydeliui, kurį susibraižai pats. Jame yra pastatai, stogai, langai, durys, kambariai, vidinės sienos, laiptai, dangos, tvoros su vartais, šviestuvai, baldai ir augalai. Šviesos, vartai ir kiti įrenginiai susiejami su HA objektais. Kortelė veikia be interneto, nes three.js įtrauktas į kortelės failą.

## Struktūra

| Aplankas | Turinys |
|---|---|
| `src/` | Originalus kodas, jį redaguoti; kortelė išskaidyta į `src/card/` (žymos, skydelis, redaktoriaus dalys), sandara aprašyta `CLAUDE.md` |
| `dist/` | Sugeneruotas `house-builder-card.js`, kurį įdiegia HACS (`npm run build`) |
| `three/` | three.js r170 (MIT): `three.module.min.js`, `OrbitControls.js`, `CSS2DRenderer.js`, `GLTFLoader.js`, `BufferGeometryUtils.js` |
| `examples/` | Plėtinio pavyzdys (savi objektai ir medžiagos) |
| `custom_components/house_builder/` | Integracija: modelių failai ir ta pati kortelė |
| `dev/` | Vietinė peržiūra su netikru `hass` objektu |
| `scripts/` | Kūrimo serveris ir surinkimas (esbuild), vertimų patikra, išleidimas |
| `tests/` | Naršyklės testai (`npm test`) |

Failai `src/`:
- `house-builder-card.js`: kortelė, peržiūra, kambarių skydelis, redaktorius.
- `hb-builder.js`: modelis → three.js scena (sienos su angomis, stogai, pjūvio užpildas, vidinės sienos, durys, tvoros, objektai).
- `hb-catalog.js`: registrai ir įtaisyti elementai (medžiagos, objektai, angų tipai, stogo detalės, tvoros).
- `hb-geom.js`: plano geometrija (laisvas pastato kontūras, stogo plokštumos).
- `hb-floors.js`: skirtinga pastato forma pagal aukštus.
- `hb-weather.js`: lietus ir sniegas.
- `hb-screen.js`: televizoriaus ekranas.
- `hb-i18n.js`: kalbos. Kodas parašytas angliškai, kitos kalbos – žodynai, kurių raktas yra angliškas tekstas (dabar yra lietuvių). Naują kalbą pridėsi `addLanguage('de', { 'Edit house': 'Haus bearbeiten', … })`; trūkstami vertimai rodomi angliškai.
- `hb-model.js`: modelio schema, `normalize()`, migracijos ir pradinis modelis.

## Įdiegimas per HACS

Saugyklą galima pridėti dviem būdais:

- **Integracija (rekomenduojama).** Įdiegia kortelę *ir* saugo namų modelius YAML failuose aplanke `/config/house_builder/`, todėl kiekviena kortelė gali pasirinkti savo modelį.
  1. HACS → ⋮ → *Custom repositories* → `https://github.com/pampyras/ha-house-builder`, tipas **Integration**. Atsisiųsk „House Builder“.
  2. Perkrauk Home Assistant, tada *Nustatymai → Įrenginiai ir paslaugos → Pridėti integraciją → House Builder*.
  3. Perkrauk naršyklės puslapį. Skydelio resurso nebereikia: **ištrink** seną `/hacsfiles/ha-house-builder/…` ar `/local/house-builder-card.js` resursą.
- **Dashboard (tik kortelė).** Ta pati saugykla, tipas **Dashboard**. HACS prideda resursą. Tada modelis laikomas kortelės nustatymuose (`model:`); failams ir modelio pasirinkimui reikia integracijos.

Jei skydeliai valdomi per YAML ir naudoji Dashboard tipą, resursą pridėk ranka (`/hacsfiles/ha-house-builder/house-builder-card.js`, tipas `module`).

## Įdiegimas rankiniu būdu

1. Nukopijuok `dist/house-builder-card.js` į `/config/www/` (three.js jau viduje).
2. Pridėk resursą: *Nustatymai → Skydeliai → ⋮ → Resursai* → `/local/house-builder-card.js?v=0.4.0`, tipas **JavaScript modulis**. Po kiekvieno atnaujinimo padidink `?v=`.

## Kortelės pridėjimas

Į skydelį pridėk kortelę (geriausia skydelio tipo „panel“ rodinyje):

```yaml
type: custom:house-builder-card
height: calc(100vh - 56px)
```

Kol modelis neišsaugotas, rodomas paprastas dviejų aukštų pradinis namas.

## Išsaugojimas ir modelių failai

- **Su integracija** mygtukas „Išsaugoti“ įrašo `/config/house_builder/<pavadinimas>.yaml` ir *šiai* kortelei nustato `model_file: <pavadinimas>`. Failą (ar *Naujas failas…*) pasirink redaktoriaus sklypo nustatymuose prieš saugodamas. Ankstesnė versija lieka kaip `<pavadinimas>.yaml.bak`.
- Kurį modelį rodo kortelė, pasirenkama skydelio kortelės redaktoriuje (failų sąrašas) arba YAML:

  ```yaml
  type: custom:house-builder-card
  model_file: namas
  ```

  Tą patį failą gali rodyti kelios kortelės; atidarytos kortelės persikrauna, kai failas išsaugomas. Failai patenka į HA atsargines kopijas. Juos galima taisyti ranka (YAML; jei turi omeny tekstą, rašyk `'on'`/`'off'` su kabutėmis) – kortelė failą nuskaito atidarant puslapį.
- **Be integracijos** „Išsaugoti“ įrašo modelį į šios kortelės nustatymus (`model:`). YAML režimo skydelių kortelė pakeisti negali: modelį nusikopijuok per **Eksportą** arba įdiek integraciją (failas įrašomas ir tada, o `model_file:` į kortelę įrašyk pats).
- Atnaujinimas modelio nekeičia. Seni modeliai atidarant paverčiami nauju formatu, o paverstas modelis įrašomas kito išsaugojimo metu. **Eksportas** / **Importas** – modelio kopija ar perkėlimas.
- Esamą kortelę perkelti į failą: atidaryk redaktorių, sklypo nustatymuose patikrink failo pavadinimą ir spausk „Išsaugoti“ – kortelė pereis prie `model_file:`, o didelis `model:` blokas iš skydelio dings.

## Kortelės nustatymai

| Raktas | Numatyta | Paskirtis |
|---|---|---|
| `height` | `80vh` | Kortelės aukštis |
| `quality` | `high` | `low`: be šešėlių, mažiau šviesų (silpniems įrenginiams) |
| `room_shadows` | `6` | Kiek kambarių šviesų vienu metu meta šešėlius |
| `light_icons` | `true` | Apvalūs mygtukai virš šviestuvų, turinčių objektą: paspaudus perjungia šviesą, palaikius (ar dešiniu pelės mygtuku) atsidaro ryškumas, spalvos temperatūra, spalva ir efektai – tik tai, ką šviestuvas palaiko |
| `min_distance` | `8` | Kiek arčiausiai galima priartinti, metrais |
| `night_brightness` | `50` | Kokia šviesi naktis: `0` (tamsi) … `100` (labai šviesi). Yra ir redaktoriaus *Sklypo* nustatymuose; kortelės nustatymas svarbesnis |
| `sky` | `true` | Dieną saulė ir debesys, naktį mėnulis (tikros fazės) ir žvaigždės; debesų kiekis – pagal orus. `false` – nerodyti. Yra ir redaktoriaus *Sklypo* nustatymuose |
| `show_values` | `false` | Kambarių ir žymų etiketėse rodomi jų įrenginiai su reikšmėmis. Vaizde mygtukas **Rodyti reikšmes** tai perjungia kiekvienoje naršyklėje |
| `start_level` | `yard` | Pradinis rodinys (`yard` arba aukšto id) |
| `language` | HA kalba | `en`, `lt` (ar kita kalba, jei jai yra žodynas). Be šio nustatymo naudojama HA kalba; jei jai žodyno nėra – angliškai |
| `weather` | pirmas `weather.*` | Pagal šį objektą rodomas dangus, lietus, sniegas, rūkas ir žaibai |
| `effects` | `auto` | `auto` (pagal orus), `off`, `rain`, `snow`, `storm` (lietus su žaibais) arba `fog`. Tas pats pasirinkimas yra redaktoriuje, sklypo nustatymuose |
| `extensions` | `[]` | Plėtinių moduliai, pvz. `['/local/mano-baldai.js']` |
| `model_file` | – | Modelio failas `/config/house_builder/<pavadinimas>.yaml` (integracija) |
| `model` | – | Modelis kortelės nustatymuose (be integracijos) |

## Sienų brėžimas

Įrankis **Siena** turi keturis tipus:

- **Lauko siena (visi aukštai)**: spausk kampus ir uždaryk kontūrą. Gausis pastatas, kurio forma vienoda visuose aukštuose.
- **Lauko siena (šis aukštas)**: keičia tik pasirinktą aukštą. Pastatas padalijamas į aukštus su atskirais kontūrais; neuždengta apatinio aukšto dalis tampa terasa. Kontūras, nubrėžtas esamo viduje, pakeičia aukšto formą.
- **Vidinė siena (šis aukštas)**: laisva laužtė pasirinktame aukšte.
- **Vidinė siena (visi aukštai)**: ta pati siena kiekviename pastato aukšte.

Prie esamo pastato dalį prijungsi taip: pradėk lauko sieną ant jo sienos, nubrėžk naują dalį ir grįžk į sieną. Prisijungia ir uždaras kontūras, kuris liečia pastatą. Linija pastato viduje dalį iškerpa. Atskiram pastatui šalia naudok įrankį **Pastatas**.

`Shift` laiko 45° kampus, `Enter` užbaigia. Stačiakampį pastatą laisvu paversi mygtuku **Laisva forma**. Tada tempk kampus arba sienų vidurio taškus: dukart spaudus sienos tašką atsiranda kampas, dukart spaudus kampą jis pašalinamas. Kambariai juda kartu su lauko siena. Pastato nustatymuose **Skirtinga forma pagal aukštus** atskiria aukštus, **Suvienodinti visus pagal šį** vėl juos sujungia.

Keturšlaitis stogas tiksliai prisitaiko prie iškilų formų. Ant L ar U formos jis (kaip ir dvišlaitis) dengia visą gaubiantį stačiakampį ir nukerpamas pagal kontūrą; tokiai formai paprasčiausias yra plokščias.


Dvišlaičio stogo stačiakampiame pastate po kiekvienu šlaitu gali būti skirtingas sienos aukštis (stogo nustatymuose **Sienos aukštis po šlaitu**): kraigas pasislenka, nuolydis lieka tas pats.

Kad vienas aukštas turėtų savo kontūrą (pvz. didesnis pirmas aukštas), pastato skiltyje *Aukštai* spausk ▱ mygtuką prie to aukšto ir tempk jo kampus bei sienas; kiti aukštai lieka tokie patys.
## Aukštai ir rūsys

Aukštai nustatomi kiekvienam pastatui: pažymėk pastatą ir atsidaryk jo skiltį *Aukštai*. Aukštai dedami vienas ant kito: nurodai tik pirmo aukšto **Grindys virš žemės**, kiekvieno aukšto **Aukštį** ir vieną **Perdangos storį**. Kitų aukštų grindų lygis apskaičiuojamas: aukštesni aukštai kyla nuo pirmo, rūsiai leidžiasi žemyn. Pastato rūsio gylis išeina iš žemiausio jo rūsio aukšto. Pasislinkus aukštui, kartu pasislenka jo langai, daiktai, pastato sienos ir laiptai. Keli pastatai gali turėti bendrą aukštą (tas pats aukšto skirtukas): lauko sienos įrankiu nubrėžtas naujas pastatas naudoja esamus aukštus, o *Naudoti kito pastato aukštą* jį prideda; forma parodo, kurie aukštai bendri.

Pažymėk pastatą ir jo skiltyje *Aukštai* spausk **Pridėti aukštą viršuje** arba **Pridėti rūsį**. Sienos paaukštinamos (arba iškasamas rūsys), o naujas aukštas gauna savo skirtuką. **Naujas aukštas kopijuoja** nurodo, kurio aukšto kambariai, vidinės sienos, durys ir langai nukopijuojami: numatyta – pirmas aukštas, *Nieko* – tuščias aukštas. Baldai ir šviestuvai nekopijuojami. Pastatams su skirtinga aukštų forma viršuje pridedama nauja dalis. Aukštą pašalinsi jo ✕ mygtuku: sienos nusileidžia (arba aukštesni aukštai pasislenka žemyn), dingsta to aukšto langai; jei aukšto nenaudoja kiti pastatai, pašalinami ir jo kambariai bei daiktai. Vaizde skirtukai rodomi tik tiems aukštams, kuriuos naudoja pastatas, kambarys ar daiktas.

## Daiktai ir įrenginiai

**Šviestuvai**: kiekvienas šviestuvas su `light.*` ar `switch.*` objektu gauna apvalų mygtuką (vidaus – savo aukšto vaizde, lauko – kiemo vaizde). Paspaudus šviesa įjungiama arba išjungiama, palaikius atsidaro ryškumas, spalvos temperatūra, spalva ir efektai. Šviestuvai su tuo pačiu įrenginiu viename aukšte (ar lauke) turi vieną bendrą mygtuką su skaičiumi. Šviestuvo nustatymuose **Tas pats įrenginys visiems tokiems šviestuvams čia** visiems tokiems šviestuvams kambaryje (ar lauke) priskiria tą patį įrenginį, pvz. šviesų grupę ar jungiklį visiems sodo žibintams. Tie patys valdikliai rodomi ir kambario skydelyje prie įjungtų šviestuvų.

Bet kuris daiktas (sofa, medis, automobilis…) gali turėti **pagrindinį įrenginį** ir **kitų įrenginių** sąrašą. Spustelėjus daiktą atsidaro jų valdymo skydelis. **Rodyti žymą su būsena** virš daikto prideda užrašą.

- **Televizorius**: ant spintelės arba ant sienos. Kai jo įrenginys įjungtas, ekranas rodo grojamo turinio paveikslėlį ir pavadinimą (`media_player`), kamerą, savą paveikslėlį, laikrodį arba animaciją.
- **LED juosta palei lubas** (prie šviestuvų): padėk kambaryje ir ji apeis visas sienas palei lubas; sienas galima praleisti. Spalva ir ryškumas imami iš šviesos objekto. Ne kambaryje tai tiesi juosta.
- **Rodyti tik kai**: daiktą galima rodyti tik tada, kai objekto būsena tokia, pvz. automobilį, kai `device_tracker.auto` yra `home`. Būsena gali būti sąrašas (`home, on`), skaičiaus palyginimas (`>20`, `<5`) arba tuščia (rodoma, kai įjungta / namie / atidaryta). Galima ir atvirkščiai – tokiai būsenai esant daiktą slėpti. Redaktoriuje matomi visi daiktai.
- **Automobilis**: pasirenkama spalva ir dažai (metalik, blizgūs, matiniai). Tikroviškam automobiliui su tekstūromis naudok 3D modelį.
- **Savi 3D modeliai**: **Automobilis** gali naudoti tikro automobilio modelį, o **Savas 3D modelis (GLB)** įdeda bet kurį `.glb` / `.gltf` failą (baldą, valtį, batutą…). Failą įkelk į `/config/www/models/`, o adresu įrašyk `/local/models/mano-auto.glb`. Modelis pritaikomas taip, kad ilgiausia kraštinė būtų lygi **Modelio dydžiui**, pastatomas ant žemės ir lieka pasuktas kaip faile; jei žiūri ne ta kryptimi, naudok **Pasukti modelį**. Automobilio modelis, atsuktas į +z (glTF įprastas), žiūri ta pačia kryptimi kaip įtaisytasis. Nemokamų modelių rasi pvz. Poly Pizza, Sketchfab (*Download → glTF binary*); patikrink licenciją. Draco suspausti modeliai nepalaikomi; failus laikyk mažus (keli MB), nes jį atsisiunčia kiekviena naršyklė, rodanti kortelę. Jei failo įkelti nepavyksta, rodoma įtaisytoji forma, o redaktorius parodo klaidą.
- **Informacinė kortelė** (prie žymų): kortelė, kuri visada matoma 3D vaizde ir rodo pavadinimą bei pasirinktų įrenginių būsenas (temperatūras, šviesas, duris…). Kambaryje ji rodoma to aukšto vaizde, lauke – kiemo vaizde. Spustelėjus atsidaro valdymas.
- **U formos laiptai**: du maršai su aikštele. Anga viršutinio aukšto grindyse išpjaunama pati, jei laiptų aukštis sutampa su tuo aukštu.

## Oro efektų bandymas

- Redaktoriuje: spustelėk tuščią vietą (kad niekas nebūtų pažymėta), dešiniojo skydelio skiltyje *Sklypas* nustatyk **Oro efektai** pasirink *Visada lietus*, *Visada sniegas*, *Visada perkūnija* arba *Visada rūkas*. Išsaugok arba spausk „Atšaukti“ ir vėl bus rodomi tikri orai.
- Kortelėje: `effects: snow` (arba `rain`, `storm`, `fog`).
- Su tikrais orais: HA *Kūrėjo įrankiai → Būsenos* laikinai nustatyk savo `weather.*` būseną `snowy`, `pouring`, `lightning-rainy` arba `fog`. Integracija ją perrašys kito atnaujinimo metu.
- Kuriant: `http://localhost:8765/?weather=snowy` (`rainy`, `pouring`, `lightning-rainy`, `hail`, `fog`).

## Modelis (trumpai)

Koordinatės metrais. Plane `x` eina į dešinę, `z` žemyn (gatvės pusė), `y` reiškia aukštį.

- `levels`: aukštai `{id, name, y, h}`. `y` yra grindų aukštis, `y + h` pjūvio aukštis.
- `buildings`: stačiakampiai pastatai `{x, z, w, d, rot, h, t, basement, wall, roof, openings, levels, skip, auto}`.
  - `pts`: laisvas kontūras vietinėmis koordinatėmis (bendras visiems aukštams). Tada sienos vadinamos `e0`, `e1`, …
  - `auto: true` reiškia, kad pastato kontūras skaičiuojamas iš jo kambarių (`rooms[].building`).
  - `roof.type`: `gable | hip | shed | flat | none`.
  - `roof.features`: stogo detalės (`solar`, `skylight`, `chimney`).
  - `openings`: langai ir durys išorinėse sienose `{side, type, at, w, h, sill, room}`.
  - `group`, `base`: pastato dalys su skirtinga forma pagal aukštus; sienos eina nuo `base` iki `h`. `roof.type: deck` – perdanga / terasa.
- `rooms`: kambariai `{level, building, pts, area, lights[], items[], temp, hum, motion, camera}`. Kraštai, kurie nesutampa su pastato kontūru, tampa vidinėmis sienomis.
- `walls`: nubrėžtos vidinės sienos `{level (null – visi aukštai), pts, t, mat}`.
- `doors`: durys ir angos vidinėse sienose `{level, x, z, w, h, type: door|opening, swing, flip}`.
- `surfaces`, `fences` (su `gates`), `objects`, `materials` (savos tekstūros), `site`, `north`.

## Plėtiniai

Žr. `examples/hb-extension-example.js`. Modulio `default` eksportas gauna `HB` registrą:

```js
export default (HB) => {
  HB.register('materials', { id: 'mano_plyta', name: 'Mano plyta', kinds: ['wall'], url: '/local/tex/plyta.jpg', size: 1 });
  HB.register('objects', { id: 'mano_suolas', name: 'Mano suolas', cat: 'furniture', params: [...], build(ctx, p) { ... } });
};
```

Pavadinimai gali būti tekstas arba `{ lt: '…', en: '…' }`.

Registrai: `materials`, `objects`, `openings`, `roofFeatures`, `fences`. Objekto `build(ctx, p)` gauna:
- geometrijos pagalbines funkcijas: `ctx.box`, `ctx.cyl`, `ctx.bar`, `ctx.merge`, `ctx.wuv`;
- medžiagų funkcijas: `ctx.mat(id|'#hex', opts)`, `ctx.std`, `ctx.glass`;
- LED ir ekrano funkcijas: `ctx.ceiling(drop)`, `ctx.strip(a, b, y, color)` (kambario lubų kontūras, šviečianti juosta), `ctx.screen(w, h, [x,y,z])`;
- šviesos, žiedo ir šakų funkcijas: `ctx.glow(geometry, [x,y,z], {dist})` (šviečiantis paviršius ir šviesa, valdomi objekto `entity`), `ctx.ring`, `ctx.branches`;
- kitas reikšmes: `ctx.THREE`, `ctx.root`, `ctx.rnd`.

## Kūrimas

Reikia tik Node.js 20+ (veikia Windows, macOS ir Linux).

```bash
npm install
npm run dev          # http://localhost:8765 – peržiūra su netikru hass, persikrauna pakeitus src/
                     # http://localhost:8765/?lang=en – angliškai
                     # ?weather=snowy, ?weather=pouring, ?el=-10 (naktis)
                     # ?local – tavo modelis ir įrenginiai iš dev/local/ (į Git nepatenka)
npm run build        # src + three → dist/house-builder-card.js
npm run check        # lietuviški vertimai + kodo formatas (Prettier)
npm run format       # sutvarko kodo formatą
npm test             # naršyklės testai (tests/README.md); npm test -- floors paleidžia dalį
```

Išbandyti tikrame Home Assistant be įdiegimo: paleisk serverį nurodęs HA adresą ir laikinai pridėk resursą `http://localhost:8765/house-builder-card.js` (JavaScript modulis). Veikia tik naršyklėje tame pačiame kompiuteryje. Kitą šios kortelės resursą tuo metu išjunk.

```powershell
$env:HA_URL = "http://homeassistant.local:8123"; npm run dev
```

Modelių failai: `scripts/test_storage.py` tikrina integracijos failų saugojimą (reikia tik PyYAML). Kuriant (`npm run dev`) integracija ir skydelio konfigūracija imituojamos naršyklėje: `?file=house` atidaro modelio failą, `?nointegration` rodo kortelę be integracijos.

### Naujos versijos išleidimas

`npm run release -- minor` (arba `patch`, `major`, arba tiksli versija, pvz. `0.6.0`) padaro viską: padidina versiją `package.json`, sukompiliuoja (kortelė nukopijuojama į `custom_components/house_builder/frontend/`, integracija gauna tą pačią versiją), įrašo visus pakeitimus į commit'ą, sukuria žymą `vX.Y.Z` ir išsiunčia `main` bei žymą į GitHub. GitHub Actions sukuria release su prisegtu kortelės failu, o HACS rodo jį kaip naują versiją, o ne commit ID.

Parinktys: `--dry` tik parodo, kas būtų daroma; `--no-push` viską padaro lokaliai; `-m "tekstas"` prideda eilutę prie commit'o aprašymo. Skriptas sustoja, jei esi ne `main` šakoje, jei GitHub'e yra commit'ų, kurių neturi, arba jei tokia žyma jau yra.

## Versijos

- **0.5.0**: aukštai ir rūsys pridedami prie pastato su pasirinkto aukšto kopija; skirtukai rodomi tik naudojamiems aukštams; informacinė kortelė 3D vaizde su įrenginių būsenomis; `npm run release` išleidimui.
- **0.4.0**: įdiegimas per HACS; viskas viename faile (three.js viduje); laisvos formos lauko sienos ir brėžiamos vidinės sienos; anglų kalba kode, lietuvių – vertimas (lengva pridėti kitų); savi 3D modeliai (GLB); integracija: modeliai YAML failuose, kortelė renkasi modelį (`model_file`), išsaugoma tik redaguojama kortelė; šviestuvų mygtukai su ryškumu, spalva ir efektais; daiktai plane pasirenkami ir kambario viduje; U formos laiptai, televizorius, LED juostos; HA įrenginiai prie bet kurio daikto; lietus, sniegas, rūkas ir žaibai; paprastas pradinis namas; daiktų rodymo sąlygos; vaizdas perpiešiamas tik kai kas nors keičiasi (mažiau apkrauna įrenginį), artinimas ribojamas; `lib` naudojamas tik `house-textures.js`.
- **0.3.0**:
  - pilnavidurės sienos su pjūvio užpildu;
  - kambarių šviesos meta šešėlius (šviesa nebeina per sienas);
  - vidinės durys ir angos, laiptai su anga perdangoje;
  - stogas paslepiamas aukšto rodinyje.
- **0.2.0**: pastato dydis pagal kambarius, bendros sienos (tempiant juda abu kambariai), vidinės sienos.
- **0.1.0**: pirmoji versija. Redaktorius, katalogas, pastatai, stogai, dangos, tvoros, objektai.

## Licencija

Nemokamai naudoti asmeniniais, mėgėjiškais, mokymosi ir kitais nekomerciniais tikslais pagal [PolyForm Noncommercial License 1.0.0](LICENSE). Komerciniam naudojimui reikia atskiro autoriaus leidimo. Kartu esanti three.js biblioteka lieka su savo MIT licencija ([three/LICENSE](three/LICENSE)).
