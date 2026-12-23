# Snow Contest

A 60-second snowball fight in the browser. Hit whoever pops up, build a streak, dodge what comes back, and leave the cocoa lady alone.

![A snowman being hit during a round](docs/gameplay.png)

## Play

| | Aim | Throw | Pause | Sound |
|---|---|---|---|---|
| Touch or mouse | Point | Tap or click | Pause button | Pause menu |
| Keyboard | Arrow keys or WASD | Space | P or Esc | M |

- Farther targets pay more: ×1.2 in the middle, ×1.5 at the back.
- Every four hits in a row raises the multiplier, up to ×5. A miss resets it.
- When someone raises an arm, hit them first or knock the snowball out of the air.
- Presents hold a power-up for six seconds: triple throw, slow time or giant snowballs.

## Run it

Needs Node 22.12 or newer.

```sh
npm install
npm run dev        # play locally
npm test           # game rule tests
npm run typecheck
npm run build      # production files in dist/
```

## Deploy to Vercel

Import the repository at [vercel.com/new](https://vercel.com/new). Vercel detects Vite, so the default settings work. The share image uses your production domain automatically. On another host, set `SITE_URL` (for example `https://example.com`) when you build.

## How it's built

TypeScript and Canvas 2D, with no game engine.

| Path | What's there |
|---|---|
| `src/game/` | The rules. No drawing, sound or DOM, so it can all be tested. |
| `src/game/config.ts` | Every number that affects balance. Start here to tune the game. |
| `src/view/` | Canvas drawing: characters, scenery and effects. |
| `src/ui/` | Sound, saved scores, sharing, menu snow and styles. |
| `src/main.ts` | Connects them: screens, input and the game loop. |

The snow on the menus is [`@encrivolabs/snow`](https://www.npmjs.com/package/@encrivolabs/snow). It settles on the title and buttons. During a round the canvas draws lighter snow of its own, so flakes never hide a target.

Best scores are saved in the player's own browser. There is no server and no tracking.

The typeface is [Fira Sans](https://github.com/mozilla/Fira), under the SIL Open Font License (`src/ui/fira-sans-license.txt`).
