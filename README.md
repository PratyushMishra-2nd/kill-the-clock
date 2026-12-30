<div align="center">

# Kill the Clock

**A browser game with its crowd engine written in [Blood](https://github.com/anomalyco/blood).**

A black hole eats 8,600 leaves and bullets. 4,000 futures run at once. All in one HTML file.

<img src="docs/black-hole.webp" width="800" alt="A black hole swallows 8,600 leaves and bullets, then a giant clock, and throws them all back out">

### [▶ Play it in your browser](https://pratyushmishra-2nd.github.io/kill-the-clock/)

Laptop or desktop. Nothing to install.

</div>

You have 20 seconds to beat a giant clock. You shoot by yourself, so your job is to stay alive. When you die, time rewinds, and your past self fights beside you. Die again and there are three of you.

You died. Good.

## Why Blood

Some scenes move thousands of things at once, 60 times a second. That maths is written in Blood and compiled to a 9 KB WebAssembly file.

To see how good it is, the same five functions exist three times: in Blood, in C and in TypeScript. All three give the same results, byte for byte.

<img src="docs/speed.svg" width="900" alt="Bar chart: how many times faster than TypeScript Blood and C are on five jobs. The numbers are in the table below.">

**Blood is 1.9 to 6.8 times faster than TypeScript, and close to C.** It beats C on one job, loses clearly on one, and is within 5% on the other three.

| One step of | Blood | C | TypeScript |
| --- | --- | --- | --- |
| 8,600 leaves and bullets fall into a black hole | 0.025 ms | 0.025 ms | 0.170 ms |
| 7,200 bullets fly into a ball | 0.020 ms | 0.020 ms | 0.134 ms |
| 4,000 futures against 100 bullets | 0.299 ms | 0.225 ms | 1.261 ms |
| 3,000 saved lives replay | 0.027 ms | 0.037 ms | 0.092 ms |
| 11,000 pieces drop into heaps | 0.143 ms | 0.137 ms | 0.275 ms |

<details>
<summary>How this was measured, and where Blood is behind</summary>

- Run it yourself with `bun run bench`. It needs [Node](https://nodejs.org) as well as Bun.
- These numbers are from Node 22 on an Intel i7-14650HX laptop with Windows 11. Node has the same JavaScript engine as Chrome. Each number is the middle of 400 runs, and your numbers will differ.
- Blood is version 0.0.28. C is clang 21 with `-O3 -msimd128`, also compiled to WebAssembly.
- The Blood and C times include copying the data in and out, because the game has to do that too.
- The TypeScript rounds every step to 32 bits so that its results match. The game uses this same code when WebAssembly cannot load.
- The C file is smaller: 3 KB against 9 KB for Blood.
- This is five small functions, not a verdict on whole languages.

</details>

### What it looks like

This is the real code that decides which of your 4,000 futures live:

```rust
/// Knocks out every standing self that a bullet (x, y, radius) touches. Returns how many fell.
@export("ktc_strike") pub fn strike(xy: [f32], mut standing: [u8], bullets: [f32]) -> u32 {
    let n: u64 = standing.len()
    let m: u64 = bullets.len() / 3
    let fell: u32 = 0
    for i in 0..n {
        if standing[i] == 0 { continue }
        for j in 0..m {
            let dx = xy[i * 2] - bullets[j * 3]
            let dy = xy[i * 2 + 1] - bullets[j * 3 + 1]
            let r = bullets[j * 3 + 2]
            if dx * dx + dy * dy < r * r {
                standing[i] = 0
                fell += 1
                break
            }
        }
    }
    fell
}
```

There is no `unsafe` and no garbage collector. `mut` says which data a function may change. Tests sit in the same file as the code, and `blood test` runs them.

### Where the game uses it

| | |
| --- | --- |
| <img src="docs/futures.webp" width="400" alt="Thousands of small green futures spread over the arena and die until one golden path is left"> | <img src="docs/wreckage.webp" width="400" alt="Loose clock parts fly together into a giant round head that fires at the player"> |
| **`strike`** tries 4,000 futures to find one where your past self lives | **`pile`** drops 11,000 clock parts into heaps, then a giant stands up from them |

| Function | Scenes |
| --- | --- |
| `hole` | the black hole you throw at the Cuckoo clock |
| `swarm` | bullets you dash through and throw back, and the giant made of your own selves |
| `strike` | saving a past self, and the crowd in the ending |
| `crowd` | every life you ever played, coming back in the ending |
| `pile` | rubble after a win, and the wreckage giant |

The rest of the game is TypeScript, drawn with [three.js](https://threejs.org). Blood does the heavy maths; it does not draw.

All the Blood is in [`blood/storm.blood`](blood/storm.blood). The compiled `.wasm` is committed, so you only need Blood to change it. On Linux or WSL:

```sh
blood/build.sh blood src/storm.wasm
```

Blood is in early pre-alpha, so newer versions may need changes to this code.

## Controls

| To do this | Use |
| --- | --- |
| Move | the mouse, the arrow keys or WASD |
| Shoot | nothing, it happens by itself |
| Press Play or Next | click, Space or Enter |
| Pause | P or Escape |
| Learn how to play | How to play on the title, or H |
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

## Build it yourself

You need [Bun](https://bun.sh).

```sh
bun install
bun run build
```

Then open `dist/index.html` in your browser. The file is about 1.4 MB. Sounds, font and code are all inside it, so it works offline and makes no network requests.

If your browser has no WebGL, the same page draws a flat 2D version without most of the special scenes. Phones are not a target.

### Commands

| Command | What it does |
| --- | --- |
| `bun run build` | writes `dist/index.html` |
| `bun test` | checks the rules, the replays, the scenes, and that every clock can be beaten |
| `bun run check` | type check |
| `bun run bench` | races Blood against C and TypeScript |
| `bun tools/serve.ts` | serves the built page at `http://127.0.0.1:4173/` |
| `bun tools/balance.ts` | counts how many selves bots of different skill need |
| `bun tools/shot.ts` | draws still pictures of the flat version into `dist` |

Build before you serve. For testing, add `?weak` to the address to make every clock nearly dead (`?weak=200` sets its health), or `?shield` to start every life after the first with a shield.

## How the code is laid out

| Where | What |
| --- | --- |
| `src/sim.ts` | the rules of the fight. Everything is a function of time, so past selves replay exactly |
| `blood/storm.blood`, `src/storm.ts` | the crowd maths in Blood, and the TypeScript copy |
| `src/main.ts` | the game loop, input and menus |
| `src/lesson.ts` | how to play: a gentle fight that teaches one thing at a time |
| `src/draw.ts`, `src/boss.ts` | the flat drawing and the clocks |
| `src/three/` | the same fight drawn in 3D |
| `src/act.ts` and the scene files | the scenes: `wall`, `hole`, `cinema`, `mutiny`, `escape`, `arena`, `wreck`, `save`, `home`, `crown` |
| `src/sound.ts`, `src/samples.ts` | music made note by note, and recorded sounds |
| `bench/` | the C copy that Blood races |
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
