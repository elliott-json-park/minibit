<p align="center">
  <img src="docs/icon.png" width="112" alt="minibit icon">
</p>

<h1 align="center">minibit</h1>

<p align="center">
  A minimal desktop calendar widget for building habits and breaking them.<br>
  <b>mini</b>mal + ha<b>bit</b>. One widget per habit, one click per time.
</p>

<p align="center">
  <img src="docs/screenshots/calendar-en.png" alt="Two minibit widgets on the desktop: Workout and Smoking">
</p>

## Why minibit

Most habit trackers ask for a lot: an account, a phone, daily reminders, streak badges, a dozen screens. People drop them for the same reason they drop habits. Too much friction.

minibit starts from the opposite side. It lives on your desktop, where you already look all day, and asks for exactly one thing: **click the day when it happens.** That is the whole input. Everything else, the patterns and the progress, comes out of those clicks.

It treats two kinds of goals as equals:

- **Build a habit** (workout, reading, drinking water): you want the count to go up.
- **Break a habit** (smoking, late night snacks, doom scrolling): you want the count to go down, and every day you keep it at zero is a win.

Because it counts *how many times*, not just *whether*, minibit also works for habits you are cutting down gradually, not only ones you quit cold.

## How it works

| Action | What it does |
|---|---|
| Click a day | +1 |
| Right click a day | ?? |
| Arrows next to the month, or scroll | Change month |
| Drag anywhere on the top of a widget | Move it |
| Drag the bottom right corner | Resize it, it snaps to the size of nearby widgets |
| Chart button | Flip the widget over to its insights |
| Sliders button | Widget settings |

Want to track another habit? Add another widget. Each widget is one habit, with its own color, mode and goal, and you can size and arrange them however you like. Widgets snap to each other's edges and sizes so a set of them lines up neatly.

## Insights

<p align="center">
  <img src="docs/screenshots/insights-en.png" alt="Insights for a habit being built and a habit being broken">
</p>

Flip a widget to see what your clicks add up to. Every item can be turned on or off per widget.

- **Summary**: one plain sentence about how you are doing, for example *"Your daily average dropped from 6.1 in your first 30 days to 2 in the last 30."*
- **Heatmap** of every day since you started.
- **Days done / days kept**, **current streak**, **best streak**.
- **Goal rate**: the share of days you met your daily goal (build) or stayed within your daily limit (break).
- **Daily average trend**: a rolling 7 day average. Hover to see the date, weekday and count of any day.
- **Goal rate by weekday** and **average by weekday**, to find the day that always trips you up.

Averages and the trend only use finished days, so a day that has just started does not drag your numbers down. The weekday charts include today, so a click shows up right away.

Each widget can count its insights over **all time** or **this month only**. The summary and the current streak always look at all time.

## Settings

<p align="center">
  <img src="docs/screenshots/settings-en.png" alt="Widget settings" width="49%">
  <img src="docs/screenshots/app-settings-en.png" alt="App settings" width="49%">
</p>

**Per widget**: name, mode (build or break), color, start date, daily goal or daily limit, insight range (all time or this month), and which insights to show.

**App wide**:

- **Language**: Korean, English or Chinese (Simplified)
- **New day starts at**: midnight up to 6 AM, so a 1 AM snack still counts toward that night
- **Week starts on** Monday or Sunday
- **Widgets** sit on the desktop or stay always on top. On the desktop they come back to the front whenever you return to the desktop, including after *Show desktop*.
- **Launch at startup** and **daily backup** (the last 30 days are kept)
- **Export and import** all records as a JSON file

## Languages

<p align="center">
  <img src="docs/screenshots/calendar-ko.png" alt="Korean" width="49%">
  <img src="docs/screenshots/insights-zh.png" alt="Chinese" width="49%">
</p>

## Design notes

minibit is meant to compete on feel, not on feature count. The look follows Apple's Human Interface Guidelines and the glass material of modern widgets: soft translucency, spring physics on every interaction, and no chrome that is not needed.

- Each habit gets its own glass widget. On Windows a transparent window cannot blur what is behind it, so minibit reads your wallpaper (and its fit mode and background color), blurs it and aligns it to each widget. The result looks like frosted glass over your real desktop.
- Recording pops with a ripple when you build, and lands with a short "thud" when you slip on a habit you are breaking.
- The insights flip in like the back of a card, numbers count up, the trend line draws itself, and bars grow in order.
- Everything respects *reduce motion*.

## Install (Windows)

1. Download `minibit-1.0.3-win-x64.zip` from [Releases](https://github.com/elliott-json-park/minibit/releases).
2. Unzip it anywhere, for example `%LOCALAPPDATA%\Programs\minibit`.
3. Run `minibit.exe`. A tray icon appears. Right click it for *New habit widget*, *App settings* and *Quit*.

Your data stays on your computer. Nothing is sent anywhere.

## Build from source

```bash
npm install
npm start            # run in development
npm run package      # build dist/minibit-win32-x64
npm run screenshots  # regenerate the README screenshots
npm run icon         # render assets/icon.svg to PNG and ICO
```

The renderer is a single HTML file built from `src/` with the Pretendard font embedded. You can open `app/index.html` in a browser after `npm run build` to try the widgets with sample data.

## Project layout

```
main.js            Electron main process: transparent click-through window, tray, backups, wallpaper
preload.js         The small bridge the page uses to talk to the main process
src/index.html     Page shell and desktop-only styles
src/style.css      Widget styles and motion
src/app.js         Widgets, calendar, insights, settings
src/i18n.js        Korean, English and Chinese strings
scripts/           HTML build, icon renderer, screenshot capture
```

## Credits

- Font: [Pretendard](https://github.com/orioncactus/pretendard) (SIL Open Font License 1.1)
- Built with [Electron](https://www.electronjs.org/)

## License

MIT
