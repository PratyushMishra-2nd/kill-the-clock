# Kill the Clock

A game about fighting a giant clock, for laptop and desktop browsers.

You have 20 seconds. You shoot by yourself, so your job is to stay alive. When you die, time rewinds, and your past self fights beside you. Die again and there are three of you.

You died. Good.

## Play it now

The game is one file that you build yourself. You need [Bun](https://bun.sh).

```sh
bun install
bun run build
```

Then open `dist/index.html` in your browser.

The file is about 1.2 to 1.4 MB. Sounds, font and code are all inside it, so it works offline and makes no network requests.

It is drawn in 3D with [three.js](https://threejs.org). If your browser has no WebGL, the same page draws a flat 2D version without most of the special scenes. Phones are not a target.

## Controls

| To do this | Use |
| --- | --- |
| Move | the mouse, the arrow keys or WASD |
| Shoot | nothing, it happens by itself |
| Press Play or Next | click, Space or Enter |
| Pause | P or Escape |
| Sound on and off | M |
| Start an open clock from the title | click it, or press its number |

## What is in it

Six clocks. Then a secret seventh. Then you become the clock. Then there is an eighth clock, and it is you.

Each clock has its own trick for when it is nearly beaten. Some of what can happen:

- The clock on the title screen eats the Play button.
- You dash through frozen bullets, then throw them all back.
- You hold a black hole in your hand.
- You watch a film of your last death, made of bullets.
- Time runs backwards. Do not touch your past self.
- Thousands of your selves stop shooting and turn on you.
- A clock climbs out of the page into a real second browser window. Allow pop-ups to see that. If they are blocked, the window is drawn on the page instead.
- The floor turns into a giant clock face.
- A giant made of wreckage stands up.

With a shield you can save a past self. You take the bullet that killed him, and 4,000 futures are tried out to find him a way to live.

When you win, every bullet comes home.

Fewer selves means more stars. You can save a picture of your whole army after a win. Every life you play is kept on your device, because they all come back.

## Settings

Music, effects, screen shake, full screen and restart. There are three difficulties, Easy, Normal and Hard, each with its own best scores.

If your system asks for reduced motion, the game drops most of the shaking, pulsing and camera sway, and the clock on the title leaves the Play button alone.

## Building and testing

| Command | What it does |
| --- | --- |
| `bun run build` | writes `dist/index.html` |
| `bun test` | checks the rules, the replays, the scenes, and that every clock can be beaten |
| `bun run check` | type check |
| `bun tools/serve.ts` | serves the built page at `http://127.0.0.1:4173/` |
| `bun tools/balance.ts` | counts how many selves bots of different skill need |
| `bun tools/shot.ts` | draws still pictures of the flat version into `dist` |

Build before you serve. For testing, add `?weak` to the address to make every clock nearly dead (`?weak=200` sets its health), or `?shield` to start every life after the first with a shield.

## The crowd maths

The scenes with thousands of bullets and selves use `blood/storm.blood`, written in [Blood](https://github.com/anomalyco/blood) and compiled to `src/storm.wasm`. `src/storm.ts` holds the same sums in TypeScript, used if the WebAssembly cannot load. A test keeps the two identical.

The compiled `.wasm` is committed, so you only need Blood to change it. On Linux or WSL:

```sh
blood/build.sh blood src/storm.wasm
```

## How the code is laid out

| Where | What |
| --- | --- |
| `src/sim.ts` | the rules of the fight. Everything is a function of time, so past selves replay exactly |
| `src/main.ts` | the game loop, input and menus |
| `src/draw.ts`, `src/boss.ts` | the flat drawing and the clocks |
| `src/three/` | the same fight drawn in 3D |
| `src/act.ts` and the scene files | the scenes: `wall`, `hole`, `cinema`, `mutiny`, `escape`, `arena`, `wreck`, `save`, `home`, `crown` |
| `src/sound.ts`, `src/samples.ts` | music made note by note, and recorded sounds |
| `tools/`, `test/` | build, serve, balance and pictures; tests and the bot that plays them |

Each file starts with a line or two saying what it is for.

## Credits

Everything listed here is CC0 unless noted.

Sounds, from [OpenGameArt](https://opengameart.org):

- HaelDB: male grunt and yelling sounds
- qubodup: vocal strain and hurt sounds, peacock scream, wooden cracks, hits and destructions, heartbeat
- wolfwoot: male adventurer voice pack
- AntumDeluge: evil laughs, quail imitation, old man cough
- Supergeek: Do you remember laughter
- zeroisnotnull: crow caw
- Tim Rockk: demon voice
- rubberduck: CC0 creature, SFX and breaking, falling and hit packs
- Joth: chunky explosion
- NenadSimic: muffled distant explosion
- BMacZero: metal impacts
- TinyWorlds: glass break
- artisticdude: swishes
- EZduzziteh: pops
- Bobjt: gem collect
- StarNinjas: shield blocks
- Kenney: interface sounds

3D props:

- [Kenney](https://kenney.nl): Furniture Kit, Nature Kit, Food Kit
- From [poly.pizza](https://poly.pizza): iPoly3D (chips, CPU, voltage regulator), Isa Lousberg (kettle), Quaternius (book, candles, cloud, star, planets)

Font: Lilita One, under the SIL Open Font License, from [Fontsource](https://fontsource.org).
