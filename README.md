# Fake Reality

A browser life simulator: pick your character's sex and race, then live a life in
a small 3D city — walk around GTA-style, build relationships, go to school, work,
pay rent, marry, have children, age in real time, and die. When a life ends, an
heir can continue the same world lineage.

Everything runs client-side on GitHub Pages. There is no backend, no account, no
server component: your worlds live in your browser (IndexedDB) and can be
exported/imported as files.

**Play:** <https://laesperantisto.github.io/Fake_Reality/>

---

## Contents

- [Quick start](#quick-start)
- [Controls](#controls)
- [The city](#the-city)
- [Buildings, hair, vehicles, phone](#buildings-hair-vehicles-phone)
- [Time](#time)
- [Life systems](#life-systems)
  - [Character and ageing](#character-and-ageing)
  - [Needs](#needs)
  - [Life events](#life-events)
  - [School](#school)
  - [Work and money](#work-and-money)
  - [Relationships](#relationships)
  - [Children and family](#children-and-family)
  - [Systemic race and sex effects](#systemic-race-and-sex-effects)
  - [Crime and police](#crime-and-police)
  - [Healthcare](#healthcare)
  - [Death and heirs](#death-and-heirs)
- [Clothing, nudity and explicit content](#clothing-nudity-and-explicit-content)
- [Saves, autosave, export and import](#saves-autosave-export-and-import)
- [Settings](#settings)
- [URL parameters](#url-parameters)
- [Running locally](#running-locally)
- [Development](#development)
- [Project layout](#project-layout)
- [Documentation](#documentation)
- [Credits and licenses](#credits-and-licenses)

---

## Quick start

1. Open <https://laesperantisto.github.io/Fake_Reality/>.
2. Choose sex, race and a world seed, then **Begin life**.
3. Read the **How to play** panel on the main menu at any time; the HUD also
   states your current objective ("Childhood: explore the city", "Work shift
   ends at 18:00", …).
4. `Esc` opens the pause menu: save, export, edit character, settings, or
   return to the main menu.

The game is keyboard-only; no gamepad or mouse-only path exists (the mouse only
turns the camera).

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` / arrow keys | Move (camera-relative) |
| Mouse drag | Turn the camera |
| Mouse wheel | Zoom |
| `E` / `Space` | Interact: talk, shop, shower, work, school, home bed, toilet |
| `P` | Toggle autopilot (time keeps running; work and school auto-resolve) |
| `Esc` | Pause menu (also closes overlays) |
| `E` in minigames | Lock in an answer / confirm |

While the **Edit Character** menu (pause menu → Edit Character) is open you can
equip/remove wardrobe items and orbit/zoom the camera freely around your
character.

## The city

Each world seed generates the same small city: streets, blocks, and the points
of interest where life happens. POIs are marked by coloured beacons in the HUD
world-space:

| Beacon | Place | What you do there |
| --- | --- | --- |
| Blue | Store | Buy meals, water, clothes |
| Cyan | Shower | Wash (hygiene); explicit scene when nudity is on |
| Green | Workplace | Work shifts, wages |
| Purple | School | Lessons and exams while school-aged |
| White | Home | Nap, bathroom, sleep |
| — | Barber | Haircut (paid), barber job |
| — | Hospital | Healthcare visits |
| — | Police station | Arrests, fines |
| — | Park | Wandering, meeting NPCs |

NPCs live on schedules: they are at home at night, work/school by day, and in
public places in between. You meet them in the world and build bonds through
proximity dialogue.

## Buildings, hair, vehicles, phone

- **Interiors**: pressing E at a building door replaces the city with a
  walkable interior — house (living room, bedroom, bathroom), office, school,
  hospital, salon. **Fixtures** offer actions (bed → nap, toilet → bathroom,
  shower, desk → work shift, chair → class or haircut). WASD moves inside,
  doorways connect rooms, Esc leaves.
- **Hair**: pick a hairstyle free when creating a world; change it later at
  the barber for a fee, or work there for wages. The hairstyle is saved with
  the world.
- **Vehicles**: cars, buses, trucks, vans and emergency vehicles stand around
  the city. Driving requires a driver's license — pass the quiz on the phone.
  Run-overs are lethal, for NPCs and for you.
- **Phone**: the phone menu lists job applications, dating apps, the nearest
  barber and the license quiz.
- **Body and garment meshes**: the body changes with age and sex (breast
  development from around age 10); nudity shows simplistic groin detail and
  real breast meshes; garments are fitted 3D shapes — skirts sit at the hip,
  flare over the thighs, with folds.

## Time

Ageing is real-time: the world clock advances at one second per second, exactly
as a wall clock. Key consequences (see [ADR 0002](docs/adr/0002-world-clock-real-time-freeze-autopilot.md)):

- The clock **freezes while the tab is closed** — a life paused for a month does
  not age a month.
- Events fire on their schedule regardless of where your character is: a
  menarche event happens at home, at school, or mid-street alike.
- **Autopilot** (`P`) lets time run while work shifts and school days resolve
  automatically instead of being played out; locked (cannot-skip) events always
  halt autopilot so you live them.
- One game day = one real day. A full life is therefore decades of real time;
  autopilot and freezing are how the game stays playable.

## Life systems

### Character and ageing

You choose sex (male/female) and race (white, black, asian, south_asian, …),
plus a world seed that determines the city and every world roll. Age drives
school enrolment, work eligibility, romance eligibility, mortality and the
objective line in the HUD.

### Needs

Five needs decay in real time: **hunger, thirst, hygiene, energy, bladder**.
The HUD shows them as bars. Relieve them at the store (meals, water), shower
(hygiene), home (nap, toilet). Neglected needs hurt health and mood over time.

### Life events

Time-triggered events fire at ages drawn per character (seeded, deterministic
per world): menarche for female characters between configurable ages, first
romance, first job, retirement, and so on. Some events are **cannot-skip**:
autopilot halts so they are always lived rather than auto-resolved. The pause
menu's settings let you halt autopilot on whole event categories.

### School

School opens at the statutory age and runs on a schedule. Attend lessons and
sit exams (a small lock-in minigame); grades feed future job opportunities.
Truancy and poor grades have consequences in the job market.

### Work and money

Jobs pay wages on a shift schedule; shifts are played as a compressed
minigame or auto-resolved on autopilot. Money is stored in cents. Rent is
charged on a cycle once you live away from parents; bankruptcy and debt have
consequences. The store sells consumables and clothes.

### Relationships

NPCs have a **bond** and **trust** score that grow through repeated positive
interaction and shrink through neglect or betrayal. Romance (dating → marriage)
requires adulthood and sufficient bond; divorce exists and ends marriages with
their financial and emotional aftermath.

### Children and family

Married (or partnered) characters can have children through scheduled
pregnancy events. Children are NPCs with their own schedules in the world.
When your character dies, the **oldest child becomes the heir**: the same world
lineage continues with the heir as the new playable character, inheriting the
estate (money) and the city.

### Systemic race and sex effects

Race and sex are not cosmetic: they shift school outcomes, police attention,
healthcare costs, hiring chances and romance availability, per the simulation
rules in `src/` (see GLOSSARY.md). The intent is to model real-world
disparities as mechanics, not to endorse them.

### Crime and police

Public indecency is criminalised: being naked in public can lead to arrests
and fines. Police stations exist as POIs; police interaction follows the
systemic rules above.

### Healthcare

Hospitals treat you when needs or events demand it; costs come out of your
money. Unpaid bills have consequences.

### Death and heirs

Past 60, daily mortality follows a Gompertz curve (capped so every life ends).
Death shows an **obituary**: age at death, date, estate, marriage and children
summary. From there you either **continue as heir** (oldest child takes over
the world, estate transfers) or return to the main menu and start a new life in
a new or saved world.

## Clothing, nudity and explicit content

- Wardrobe is per-item: buy clothes at the store, equip/remove them in the
  pause menu's **Edit Character** (with a free orbit/zoom camera on your model).
- **Nudity is a setting**, off by default, gated behind an 18+ confirmation.
- When nudity is **on**: nudity is allowed in private contexts; the shower
  scene is **explicit**; removing top/bottom clothing is permitted.
- When nudity is **off**: nothing explicit is shown anywhere; top/bottom items
  cannot be removed.
- Being naked in public triggers **public indecency** police consequences
  regardless of the setting.

## Saves, autosave, export and import

- Worlds are stored in **IndexedDB** (`fr-worlds` database, `worlds` object
  store), keyed by world seed — one save slot per lineage. An older
  localStorage library (`fr.worlds.v1`) is migrated automatically on first run.
- **Autosave** writes the world once per game day (and on manual save), so a
  closed tab loses at most one day.
- The main menu lists saved worlds: **Continue** loads, **Delete** removes.
- **Export World** (pause menu) downloads the save as a versioned JSON file,
  `fake-reality-world-<seed>.json`. **Import World** (main menu) validates the
  blob's version and stores it as a world. Saves are portable between browsers
  and machines by copying these files.
- Save blob format: `{ version: 1, worldSeed, character, clock, schedule,
  needs, wardrobe, social }`. Unsupported versions are rejected on import.

## Settings

Pause menu → Settings:

- **Halt autopilot on** — per event category: locked events always halt; you
  can additionally halt on any category so autopilot never auto-resolves it.
- **Nudity (explicit content)** — the 18+ gate above; default off.

## URL parameters

The live page accepts query parameters for quick setup:

- `?sex=male|female`
- `?race=<race>` (e.g. `white`, `black`, `asian`, `south_asian`)
- `?seed=<number>` — world seed; same seed, same city and same world rolls.

Example: `https://laesperantisto.github.io/Fake_Reality/?sex=male&seed=777`

## Running locally

No build step, no package manager, no bundler: plain ES modules served
statically.

```sh
# serve the repo root on port 8080, bound to the LAN (project convention)
python3 -m http.server 8080 --bind 0.0.0.0
# then open http://<host>:8080/
```

Any static file server works; ES modules require `http://`, not `file://`.

## Development

- **No build system.** `index.html` loads `src/*.js` directly as ES modules;
  Three.js is vendored and pinned under `vendor/three/` (see
  [ADR 0003](docs/adr/0003-vendored-pinned-dependencies.md)).
- **Pure simulation modules** (`character.js`, `events.js`, `death.js`,
  `family.js`, `clock.js`, …) are DOM-free and deterministic given
  (seed, day): world rolls are hashes of the seed and day index, so a world
  replays identically from its save.
- `src/main.js` wires simulation → scene → HUD; `src/menu.js` owns all menus;
  `src/world.js` owns persistence (IndexedDB + export/import).
- Headless Chromium on the reference machine renders the scene at ~2–4 fps with
  25 skinned rigs; when writing automated checks, sample moving state at ≥3 s
  intervals and treat a stalled frame loop as possible GPU context loss.
- Commit and push whenever a feature lands; GLOSSARY.md and README.md changes
  are committed and pushed on their own.

## Project layout

```
index.html            single page: menu, HUD, overlays, import input
src/
  main.js             wiring: frame loop, input, overlays, autosave
  menu.js             main/pause/settings/help menus, worlds list
  controls.js         third-person movement, collision, camera
  city.js             procedural city + POIs per seed
  character.js        character state, sexes, races, wardrobe
  clock.js            real-time world clock, freeze, autopilot
  events.js           life-event schedule, categories, defaults
  death.js            Gompertz daily mortality rolls
  family.js           bonds, trust, romance, children, heirs
  hud.js              HUD bars, objective line, beacons
  minigame.js         work/school/exam lock-in minigames
  world.js            IndexedDB store, migration, export/import blob
  scene.js           Three.js scene, rigs, beacons
  jobs.js money.js needs.js wardrobe.js shower.js social.js society.js
  store.js school.js work.js npcs.js   per-system modules
  clothing.js         garment meshes fitted to the rig (skirts, folds)
  body.js             age/sex body details: chest, groin meshes
  hair.js             hairstyles, barber shop, haircut payments
  interiors.js        walkable building interiors with rooms and fixtures
  vehicles.js         drivable cars/buses/trucks/vans/emergency vehicles
  phone.js            phone menu: jobs, dating, barber, license quiz
assets/characters/    Quaternius CC0 character models (see CREDITS.md)
vendor/three/         pinned Three.js (MIT)
docs/adr/             architecture decision records
GLOSSARY.md           domain vocabulary
NEXT_FEATURES.md      post-launch feature notes
AGENTS.md             machine/agent conventions for this repo
```

## Documentation

- [GLOSSARY.md](GLOSSARY.md) — the domain vocabulary of the simulation.
- [docs/adr/0001-client-side-only-no-backend.md](docs/adr/0001-client-side-only-no-backend.md) — why everything is client-side.
- [docs/adr/0002-world-clock-real-time-freeze-autopilot.md](docs/adr/0002-world-clock-real-time-freeze-autopilot.md) — the time model.
- [docs/adr/0003-vendored-pinned-dependencies.md](docs/adr/0003-vendored-pinned-dependencies.md) — why Three.js is vendored.

## Credits and licenses

- **Character models:** "Universal Base Characters" by **Quaternius**, dedicated
  to the public domain under **CC0 1.0 Universal**. Provenance, download date
  and archive hashes: [`assets/characters/CREDITS.md`](assets/characters/CREDITS.md).
- **Three.js:** MIT License, vendored and pinned under `vendor/three/`
  (<https://github.com/mrdoob/three.js>).
- **Game code:** this repository.