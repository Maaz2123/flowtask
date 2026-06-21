# FlowTasks — Luminous Precision

A fully functional, single-file task management app built with HTML, CSS, and vanilla JavaScript.

## Features

- ✅ Full task CRUD — add, edit, complete, undo, duplicate, delete
- 🔍 Search and filters (All / Active / Completed / Overdue / Critical)
- ⏱️ Live countdown timers per task
- 📅 Calendar view (Week / Month) with task dots and day detail panel
- 📊 Analytics view — completion charts, priority breakdown, category donut chart, streaks
- 🌌 WebGL "Neural Noise" animated background shader (mouse-reactive)
- 🧲 Magnetic cursor effect (GSAP-powered, snaps to buttons)
- 💾 Persistent storage via `localStorage`
- 🎨 Glassmorphism "Luminous Precision" design system (dark, obsidian, indigo accents)

## How to Run

Simply open `index.html` in any modern web browser (Chrome, Edge, Firefox, Safari).

No build step, no npm install, no server required — it's a static site made of
three files (HTML, CSS, JS) plus fonts/GSAP loaded via CDN.

## Hosting Online

To share with others (since `localStorage` and some effects need a real URL):

- **Netlify Drop**: go to netlify.com/drop and drag the whole `flowtasks-project` folder in for an instant link.
- **GitHub Pages**: push this repo and enable Pages — `index.html` is already at the root.
- **Vercel / Surge**: any static hosting works — just deploy the folder as-is.

## File Structure

```
flowtasks-project/
├── index.html     ← page structure / markup
├── styles.css      ← all styles (design system, layout, components, animations)
├── script.js       ← all app logic (state, rendering, calendar, analytics, cursor)
└── README.md       ← this file
```

## Tech Notes

- **Fonts**: Inter & JetBrains Mono (Google Fonts CDN)
- **Icons**: Material Symbols Outlined (Google Fonts CDN)
- **Animation**: GSAP 3.12.5 (cdnjs CDN) — used for the magnetic cursor
- **Background**: Custom WebGL fragment shader (neural noise effect), no external libs
- **Charts**: Hand-drawn with Canvas 2D API (no chart library dependency)
- **Storage**: Browser `localStorage` — data persists per-browser/device only
