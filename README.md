# MacroLog

A macro tracker that lives on one phone. Scan a barcode, say how much, and see
where the day stands against your targets. No account, no server, no analytics,
no network calls at all after the first load.

Installed from Safari as a home-screen app, it works in airplane mode.

## What it does

- **Today** — the target split as a pie, a progress ring per macro plus kcal,
  fiber/sugar/salt underneath, and the day's entries. Step back to any earlier
  date and log to that day instead.
- **Scan** — the camera reads EAN-13, EAN-8, UPC-A and UPC-E. A code it knows
  goes straight to "how much?"; a code it doesn't opens the food form with the
  barcode filled in, then carries on to the amount.
- **Foods** — everything saved on the phone, searchable by name or brand,
  filtered by favorites or what you logged recently.
- **Meals** — a fixed set of foods with their amounts, logged in one tap.
- **History** — 7 or 30 days of kcal against target, or macro grams stacked,
  with the period's averages. Tap a day to open it.

Nutrients are stored per 100 g. What you log is stored as a **snapshot**, so
correcting a food's label today never rewrites what last Tuesday says.

## Running it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # the nutrition maths and the database rules
npm run build      # type-check, then build into dist/
npm run preview    # serve the build at http://localhost:4173/MacroLog/
```

`npm run smoke` drives a production build through a real browser — targets,
foods, a meal, a past day, the history, and finally a reload with the network
cut, to prove the service worker serves the whole app offline. It needs
`npm run preview` running in another terminal and a local Chrome; set
`CHROME_PATH` if Chrome is somewhere unusual.

`npm run icons` regenerates the app icons from `scripts/make-icons.mjs`. They
are drawn in code — three progress rings in the macro colours — so changing
them means changing numbers, not opening an image editor.

## Putting it on GitHub Pages

1. Push the repository to GitHub with `main` as the default branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**. Nothing else
   to configure, and no `gh-pages` branch.
3. Every push to `main` runs the tests and deploys. The workflow passes the
   repository name as the base path, so renaming the repository needs no code
   change.

The app uses hash-based routing (`/#/today`), because Pages serves static files
and knows nothing about client-side routes.

## Installing it on the iPhone

1. Open the Pages URL in **Safari** — not Chrome, which cannot install a PWA.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the home screen. The first launch asks for your daily targets.

Once it has loaded once, everything it needs is cached, including the scanner's
WebAssembly decoder. After that it runs with no network.

The camera only works over HTTPS, which the Pages URL is, or on localhost.

## Where the data lives

In IndexedDB, in that browser, on that phone. Nowhere else.

It is gone if you delete the home-screen app or clear Safari's website data.
The app asks iOS for persistent storage on first launch, which makes eviction
less likely, but iOS may refuse. There is no export, no sync and no backup.

## How it is put together

```
src/
  lib/          the pure logic, all of it unit-tested
    nutrition.ts  scaling, totals, 4/4/9, energy shares, targets, rounding
    numbers.ts    reading "12.5" and "12,5" from a phone keyboard
    dates.ts      local calendar dates as YYYY-MM-DD
    meals.ts      resolving a meal's ingredients and totals
    history.ts    days, averages, days on target
    search.ts     filtering and recency
    validation.ts form rules: what blocks a save and what only warns
  db/           Dexie schema and one module per table
  components/   sheets, fields, and the hand-built SVG charts
  screens/      one file per tab
  scanner/      the camera loop and the BarcodeDetector ponyfill
  strings.ts    every string the interface shows
```

The maths has no idea the database exists, and the database has no idea React
exists. That is why the sums can be tested without a browser.

### Decisions worth knowing

- **Diary entries are snapshots.** Editing a food changes the food and every
  meal built on it, but never a day already logged. Correcting the amount of an
  entry rescales that entry's own snapshot rather than re-reading the food.
- **Meal totals are live.** A meal is a list of foods and amounts; its totals
  are worked out from the foods as they are now. Logging a meal freezes those
  totals into the diary entry.
- **Deleting a food is blocked** while a meal is built from it, and the message
  names the meals.
- **kcal is calculated** from protein, carbs and fat at 4/4/9 whenever the field
  is left empty, and the form says so. The daily kcal target is always
  calculated from the gram targets the same way.
- **Sheets are rendered into `<body>`, not into the screen that opened them.**
  That is what keeps them, and the dimmed backdrop, above the tab bar. They are
  placed and sized from `visualViewport` rather than `100vh`, so the iOS
  keyboard shrinks a sheet instead of covering its button, and the main action
  sits in a footer that never scrolls away and clears the home indicator.
- **Each screen header is the top bar**: sticky inside the scroll area, padded
  past the notch and backed by a blur, so content passes behind it instead of
  under the clock. Write `-webkit-backdrop-filter` *before* `backdrop-filter`,
  or the CSS minifier keeps only the prefixed one and Chrome drops the blur.
- **Macro colours are fixed** — protein blue, carbs amber, fat pink — and used
  for every chart, ring, bar and label. They were checked against the dark
  background for colour-blind separation and for contrast as text.

## Renaming it

The name lives in `APP_NAME` in `src/strings.ts`, plus the `manifest` block and
the fallback `base` in `vite.config.ts`, and the `<title>` in `index.html`.
