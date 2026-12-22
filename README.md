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
`memory.js` saves normalized rectangles and hidden state in browser-local storage. The five fixed scene identities are derived from array order. `postcard.js` uses the current rectangles and scene keys to build the same HTML for preview and export. The arrangement stays in the visitor’s browser. The project makes no inferences about the visitor’s emotions.

## Code map
- `dist/index.html`, `styles.css`: experience structure and original spatial styling.
- `dist/app.js`: window state, events, geometry and scene transitions.
- `dist/sound.js`: procedural sound, mute and volume.
- `dist/memory.js`, `memory.css`: persistence and fold preview.
- `dist/postcard.js`: self-contained interactive fold template.
- `dist/source.html`, `design.html`: current source viewer and design documentation.
- `dist/evidence/final`: current browser screenshots and explanatory figures.
- `docs/AI-EXCHANGES.txt`: a summary of three design decisions made with Codex.

## Verification and credits

Browser checks covered restoring a layout after reloading, opening all five scenes, returning to the room, operating the shutters and downloading the fold.

This edition builds on my earlier Elsewhere window study. The five AI-generated landscapes are described in [ASSETS.md](ASSETS.md). The Web Audio API generates sound in the browser. Bootstrap files retain their license notices.

[Design notes and references](https://elsewhere-a-place-that-remembers.yatagarasu686.chatgpt.site/design.html) · [Download the complete source](https://elsewhere-a-place-that-remembers.yatagarasu686.chatgpt.site/elsewhere-source.zip)
