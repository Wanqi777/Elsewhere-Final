# Elsewhere — A Place That Remembers

Final project by Wanqi Wu. Individual project, developed with Codex.

- [Live artwork](https://elsewhere-a-place-that-remembers.yatagarasu686.chatgpt.site)
- [Google Doc](https://docs.google.com/document/d/1xNdsMa7MAGw8aEjsHgIuIrQ7hzFBxPTkUxCiyn92i5w/edit?tab=t.fu4oklc5z0pw)

## Run

```sh
python3 -m http.server 8000 --directory dist
```

Open http://127.0.0.1:8000. No API key, package installation or build is needed. Use HTTP rather than opening index.html directly: the fold and source viewer fetch local assets.

## Interaction
Create up to five windows with the button, N key or a drawing gesture. Move title bars, resize with handles or arrow keys on a handle, tuck/restore, enter/return. Sound can be muted; gentle mode is in the guide. “Fold this place” previews a portable HTML keepsake generated from the arrangement; “Keep this fold” downloads it.

## Data
`memory.js` saves normalized rectangles and hidden state in browser-local storage. The five fixed scene identities are derived from array order. `postcard.js` uses the current rectangles and scene keys to build the same HTML for preview and export. This is spatial persistence and generated composition, not an adaptive ecosystem. No cloud sync or inferred emotion. The rejected footsteps/weather experiment is not included.

## Code map
- `dist/index.html`, `styles.css`: experience structure and original spatial styling.
- `dist/app.js`: window state, events, geometry and scene transitions.
- `dist/sound.js`: procedural sound, mute and volume.
- `dist/memory.js`, `memory.css`: persistence and fold preview.
- `dist/postcard.js`: self-contained interactive fold template.
- `dist/source.html`, `design.html`: current source viewer and design documentation.
- `dist/evidence/final`: current browser screenshots and explanatory figures.
- `docs/AI-EXCHANGES.txt`: selected actual conversation excerpts.

## Verification and attribution
Browser checks exercised reload persistence, five scenes, scene return and fold actions/download. They are assistant-run functional checks, not a participant study. Sound quality was not independently evaluated.

The supplied video informed the floating windows, figure, doorway and name; its creator was unidentified. All five landscapes are generated assets, not verified-location photographs. See ASSETS.md. Bootstrap includes third-party license notices. No blanket license is added for reference-derived material.
