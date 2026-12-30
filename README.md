# Kill the Clock

Fight a giant clock. Every time you die, time rewinds and your past self fights beside you.

Seven clocks, and an ending. Every life you play is kept on your device, because they all come back.

## Run it

- `bun install`, then `bun run build`: writes two offline files to open in a browser. `dist/index.html` is the game. `dist/3d.html` is a trial with the first clock in 3D.
- `bun tools/serve.ts`: serves both on this computer. Add `?weak` for a first clock that is nearly dead.
- `bun test`: checks replays, movement, every scene, and that every clock can be beaten.
- `bun tools/balance.ts`: how many selves bots of different skill need.
- `bun tools/shot.ts`: draws still pictures of every scene into `dist`.

## The crowd engine

The scenes with thousands of bullets and selves run on `blood/storm.blood`, written in [Blood](https://github.com/anomalyco/blood) and compiled to WebAssembly. `src/storm.ts` has the same functions in TypeScript, used if WebAssembly cannot load. A test checks that both give identical results.

The compiled `src/storm.wasm` is included, so you only need Blood to change the engine: `blood/build.sh <blood folder> <output .wasm>` on Linux or WSL.
