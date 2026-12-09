# fontmatch

A local font-matching playground. Point it at your font folder, try families on a
live specimen (headings, body, small print, code, blockquote, links…), then copy
the resulting CSS.

## Run

```sh
php -S 127.0.0.1:8090 index.php
```

Open <http://127.0.0.1:8090>.

PHP's built-in server is the only dependency (used to list fonts via `fc-list`
and to serve the font files); everything else is plain HTML/CSS/JS.

## Files

- `index.php` — controller: routes (`/?list` for JSON metadata, `?file=` for font files) + the specimen page
- `style.css` — theme variables, panel, specimen fallback chains
- `app.js` — ES module: state, font loading, panel UI, CSS export

## Fonts folder

By default it scans `~/.local/share/fonts` (then `~/.fonts`). Override with:

```sh
FONT_MATCH_DIR=/path/to/fonts php -S 127.0.0.1:8090 index.php
```

## Usage

- **Targets** (sidebar, top): Everything, all headings, individual H1–H6,
  body text, small text, blockquote, code, links. Targets fall back along a
  chain (e.g. H2 → headings → everything), so one pick cascades sensibly.
- Click a target, then a family in the list to apply it; expand a family (▸)
  to pin a specific style/weight.
- **⚄ Shuffle** randomizes all targets, **✕ Reset** clears them.
- **⧉ CSS** copies the full font structure to the clipboard: the
  `:root { --f-… }` variables plus the fallback-chain rules, ready to paste.
- **◐** toggles dark mode, **☰** retracts the panel. Keys: `f` panel, `d` dark.

Assignments, theme, and sidebar state persist in `localStorage`. The specimen
area and the UI are scoped separately — picking an ornamental display face
never rocks the panel.
