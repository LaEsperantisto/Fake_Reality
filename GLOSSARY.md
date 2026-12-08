# Fake Reality

A life-simulation game: one Character lives a life in real time in a persistent city, while the player moves them around and steers their choices.

## Language

**Character**:
The single person the player controls, living one life from birth to death. Sex and race are chosen at creation.
_Avoid_: player, avatar, save file

**World Clock**:
Advances in literal real time while the game runs (one real day equals one game day) and stands still while the game is closed.
_Avoid_: game time, session time

**Life Event**:
A scheduled occurrence tied to the World Clock (e.g. menarche, a birthday, a job offer). It fires on its date no matter where the Character is.
_Avoid_: quest, trigger, random event

**World**:
One persistent city with its full simulation state, kept as a single save on the player's device. A player may keep several Worlds, return to any of them, and export or import them as files.
_Avoid_: map, session, server

**Autopilot**:
A player-enabled fast-forward that runs the World Clock quickly until a Major Event halts it and returns control.
_Avoid_: idle mode, skip

**Major Event**:
An event that halts Autopilot: either a player-configurable category or one the Character's life cannot skip past.
_Avoid_: notification, alert

**Heir**:
A child of a deceased Character who is alive at the moment of death; the player may continue that World as the Heir, from the age they have reached.
_Avoid_: successor, legacy character, new game+

**Trust**:
How much an NPC believes and relies on the Character. Shaped by their actions and consequences; gates favors, recommendations, and how hard a betrayal lands.
_Avoid_: trust level, confidence

**Bond**:
How close an NPC feels to the Character — the depth of the relationship itself. Distinct from Trust: a close Bond can coexist with low Trust.
_Avoid_: relationship, affinity, friendship

**Wardrobe**:
The Character's clothing inventory and what they currently wear; items are equipped or removed one by one, and nudity is one wardrobe state among others.
_Avoid_: inventory, skin, outfit

**Nudity setting**:
A player-controlled switch that permits the nude Wardrobe state and explicit scenes; with it off the Character stays dressed and scenes stay non-explicit.
_Avoid_: nudity option, adult mode

**Shower**:
A washing that restores the Character's Hygiene; its description is explicit only while the Nudity setting is on, and non-explicit while it is off.
_Avoid_: bath, wash-up

**Public indecency**:
Being naked where others can see the Character; an offense the police may arrest or fine the Character for.
_Avoid_: indecent exposure, nudity charge

**Shift**:
One work session for a job, performed at most once per day; pay scales with the quality of the performance.
_Avoid_: work stint, labour

**Lesson**:
A school class attended on a school day; its quality becomes a grade.
_Avoid_: class, period

**Exam**:
The weekly school test; more rounds and a narrower zone than a lesson; its quality becomes a grade.
_Avoid_: test, assessment

**Grade point average**:
The running mean of a Character's lesson and exam qualities; the office-clerk job requires at least 0.70.
_Avoid_: class average, score

**Rent**:
The weekly housing charge for an adult Character; due every seventh day and owed even into debt.
_Avoid_: landlord fee, upkeep

**Marriage**:
The union of a Character with an NPC partner; opens the pregnancy path and the divorce action.
_Avoid_: wedding (as a state), union

**Divorce**:
Ending a marriage; the bond with the ex-spouse takes a hit.
_Avoid_: split

**Pregnancy**:
A female Character's gestation after conception; lasts 270 days and ends in a birth recorded on the Character.
_Avoid_: baby bump

**Death**:
The end of a Character's life: a daily mortality roll that begins at 60 and rises with age. A World Clock stops when it fires.
_Avoid_: passing, kicking the bucket

**Obituary**:
The summary shown at a Character's Death: age at death, money, partner and children.
_Avoid_: obit (as a UI surface), death screen

**World Save**:
The stored snapshot of a World: Character, clock, schedule, needs, wardrobe and relations, kept in the browser's world library.
_Avoid_: slot, checkpoint

**Need**:
One of the Character's maintenance drives — hunger, thirst, hygiene, energy, bladder. It decays on the World Clock and, neglected, causes effects from social penalties to health crises.
_Avoid_: stat, meter, requirement

**Bias Model**:
The society's uneven treatment of the Character by race and sex: the same action lands with different consequences. One source of truth every system consults; never per-system ad-hoc bias.
_Avoid_: difficulty, bias settings

**Police Stop**:
A chance encounter with police on the street, ending in a fine or escalating to arrest. Its likelihood follows the **Bias Model**.
_Avoid_: traffic stop, run-in

**Interior**:
A walkable building space shown in place of the city while the Character is inside; its Rooms connect through Doorways.
_Avoid_: level, dungeon

**Room**:
A furnished space within an Interior; Rooms connect through Doorways.
_Avoid_: screen, zone

**Doorway**:
An opening between two Rooms; walking through it moves the Character to the next Room.
_Avoid_: portal, transition

**Fixture**:
An interactive object in a Room (bed, toilet, desk, styling chair) that offers an action.
_Avoid_: prop, furniture

**Garment**:
A clothing item's worn mesh, fitted to the Character's body; Garments are static approximations of the idle pose, not skinned.
_Avoid_: skin, texture overlay

**Slot**:
One of the equipment positions a Garment occupies; one item per Slot.
_Avoid_: layer, slot type

**Hairstyle**:
A hair shape and colour the Character wears; chosen free at creation and paid for at a barber afterwards. Saved with the World.
_Avoid_: hair option, hair asset

**Vehicle**:
A road vehicle (car, bus, truck, van, emergency) that a licensed Character can drive.
_Avoid_: mount, transport

**Driver's license**:
A credential earned by passing a quiz; required to drive a Vehicle.
_Avoid_: permit

**Phone**:
The Character's handheld menu: job listings, dating, the nearest barber and the license quiz.
_Avoid_: UI panel, app

## Relationships

- The **World Clock** schedules **Life Events** for a **Character**
- A **Character** lives exactly one life; the world continues without them
- **Autopilot** halts on a **Major Event**; some **Life Events** are Major by nature
- A **World** holds the history of every **Character** who lived in it
- An NPC's **Trust** and **Bond** toward the **Character** shift through interactions and consequences
- A **Heir** continues a **World** after their parent **Character** dies
- A **Character** owns one **Wardrobe**
- Committing **public indecency** can lead to arrest, which is a **Major Event**
- Neglecting a **Need** can trigger a health crisis, which is a **Major Event**
- The **Bias Model** makes the same action land differently for a **Character** by race and sex
- A **Police Stop** ends in a fine or escalates to a **Major Event**
- Inside an **Interior** the **Character** walks between **Rooms** through **Doorways** and uses **Fixtures**
- A **Hairstyle** is chosen free at creation and paid for at a barber afterwards
- Driving a **Vehicle** requires a **Driver's license**, earned on the **Phone**