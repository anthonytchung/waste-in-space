# Waste in Space

A simple iPad-friendly kiosk web app for a tangible museum exhibit about why toilets are harder to design for space than for Earth.

## Run Locally

This is a React + Vite + TypeScript + Tailwind app.

```bash
npm install
npm run dev
```

Then open:

```text
http://127.0.0.1:5173
```

## New Computer Setup

If `npm` is not recognized yet, install Node.js first. The simplest path is to install the current LTS version from [nodejs.org](https://nodejs.org/), then restart VS Code and your terminal.

Check that both commands work:

```bash
node -v
npm -v
```

After that, run `npm install` in this project folder.

## Useful Commands

```bash
npm run dev      # start the local Vite server
npm run build    # type-check and build for production
npm run check    # TypeScript check only
npm run lint     # run ESLint
npm run preview  # preview the production build
```

## App Screens

- Home screen with exhibit navigation and counter reset.
- Challenge counter with Throws, Makes, Misses, and Success Rate.
- Earth Toilet / Space Toilet mode toggle.
- Tappable learning cards for gravity, microgravity, suction, positioning, and the fan demo.
- Earth vs. Space Toilet comparison screen.
- Three-question mini quiz with instant feedback.

Counter data is stored in `localStorage`, so refreshing the page keeps the current exhibit count.
