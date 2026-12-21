# Flip Study Timer

Floating Fliqlo-style flip clock (Timer / Stopwatch / Pomodoro / Clock) for Windows and macOS.

## Run from source (Windows or macOS)

```bash
npm install
npm start
```

## Build the macOS app (.dmg / .zip) — must be done on a Mac

```bash
npm install
npm run dist:mac
```

Output is in `dist/` (Apple Silicon `arm64` + Intel `x64`).

The app is unsigned, so the first launch needs: right-click the app → **Open** → **Open**
(or run `xattr -cr "/Applications/Flip Study Timer.app"`).

Alternative without a Mac: push this folder to GitHub and run the **Build macOS app**
workflow (Actions tab); download the `.dmg` from the run's artifacts.

## Build the Windows app

```bash
npm run dist:win
```

## Tuning digit position on macOS

macOS uses `DIN Condensed` instead of Bahnschrift. If digits look off-center, edit the two
variables in `renderer/styles.css` under `body.platform-mac`:
`--digit-y-offset` (vertical) and `--mac-digit-scale` (size).
