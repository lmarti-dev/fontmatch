<?php

/**
 * Font Matching Playground
 *
 * A local font-matching playground: serve the specimen page, the font list
 * (JSON), and font files from your local font folder.
 *
 * Run:   php -S 127.0.0.1:8090 index.php
 * Open:  http://127.0.0.1:8090
 */

declare(strict_types=1);

/* ---------------------------------------------------------- font folder -- */

$fontDir = getenv('FONT_MATCH_DIR') ?: null;
if ($fontDir === null) {
    foreach ([getenv('HOME') . '/.local/share/fonts', getenv('HOME') . '/.fonts'] as $candidate) {
        if (is_dir($candidate)) { $fontDir = $candidate; break; }
    }
}
$fontDir = realpath($fontDir ?: '.');

/* --------------------------------------------------------------- routing -- */

// Let the built-in server serve static assets (style.css, app.js) directly.
if (PHP_SAPI === 'cli-server') {
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if ($path !== '/' && is_file(__DIR__ . $path)) {
        return false;
    }
}

/* Route: serve a font file (?file=<base64 path inside the font folder>). */
if (isset($_GET['file'])) {
    serveFontFile($fontDir, (string) $_GET['file']);
}

/* Route: JSON list of font families. */
if (isset($_GET['list'])) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(scanFonts($fontDir), JSON_UNESCAPED_UNICODE);
    exit;
}

/* ------------------------------------------------------- font collection -- */

function scanFonts(string $dir): array
{
    $exts = ['ttf', 'otf', 'ttc', 'woff', 'woff2'];
    // fontconfig weight -> CSS weight
    $weightMap = [0 => 100, 20 => 200, 40 => 200, 50 => 300, 55 => 300, 75 => 400,
                  80 => 400, 100 => 500, 180 => 600, 200 => 700, 205 => 800, 210 => 900];

    exec('fc-list --format "%{file}|%{family}|%{style}|%{weight}|%{slant}\n"', $lines);

    $families = [];
    foreach ($lines as $line) {
        $p = explode('|', $line);
        if (count($p) < 5) {
            continue;
        }
        [$file, $fam, $style, $weight, $slant] = $p;
        $file = realpath($file);
        if ($file === false || !str_starts_with($file, $dir . '/')) {
            continue;
        }
        if (!in_array(strtolower(pathinfo($file, PATHINFO_EXTENSION)), $exts, true)) {
            continue;
        }

        $familyName = trim(explode(',', $fam)[0]);
        $styleName  = trim(explode(',', $style)[0]) ?: 'Regular';

        $families[$familyName][] = [
            'file'   => base64_encode($file),
            'style'  => $styleName,
            'weight' => $weightMap[(int) $weight] ?? 400,
            'italic' => ((int) $slant !== 0),
        ];
    }

    ksort($families, SORT_NATURAL | SORT_FLAG_CASE);

    $fonts = [];
    foreach ($families as $name => $faces) {
        usort($faces, fn($a, $b) => [$a['italic'], $a['weight']] <=> [$b['italic'], $b['weight']]);
        // pick the "regular-est" face as the family default
        $default = 0;
        foreach ($faces as $i => $face) {
            if (!$face['italic'] && $face['weight'] === 400) {
                $default = $i;
                break;
            }
        }
        $fonts[] = ['name' => $name, 'faces' => $faces, 'default' => $default];
    }

    return $fonts;
}

function serveFontFile(string $fontDir, string $encoded): void
{
    $path = realpath(base64_decode($encoded));
    if ($path === false || !str_starts_with($path, $fontDir . '/') || !is_file($path)) {
        http_response_code(404);
        exit;
    }

    $mimes = [
        'ttf'  => 'font/ttf',
        'otf'  => 'font/otf',
        'ttc'  => 'font/collection',
        'woff' => 'font/woff',
        'woff2' => 'font/woff2',
    ];
    $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));

    header('Content-Type: ' . ($mimes[$ext] ?? 'application/octet-stream'));
    header('Cache-Control: public, max-age=86400');
    header('Content-Length: ' . (string) filesize($path));
    readfile($path);
    exit;
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Font Matching Playground</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>

<div id="controls">
  <button id="toggleSidebar" title="Toggle font panel">☰ Fonts</button>
  <button id="toggleTheme" title="Toggle dark mode">◐</button>
</div>

<aside id="sidebar">
  <header>
    <h1>Font Matching Playground</h1>
    <p>Pick a target, then click a family below.</p>
  </header>
  <div class="actions">
    <button id="shuffle">⚄ Shuffle</button>
    <button id="copyCss" title="Copy the CSS font structure to the clipboard">⧉ CSS</button>
    <button id="resetAll">✕ Reset</button>
  </div>
  <div id="scopes" role="listbox" aria-label="Targets"></div>
  <div id="picker">
    <label class="hide-symbols">
      <input type="checkbox" id="hideSymbols" checked>
      hide symbol / icon fonts
    </label>
    <input id="search" type="search" placeholder="Search families…" autocomplete="off">
    <div id="familyList"></div>
    <div id="noResults">No families match.</div>
  </div>
</aside>

<main>
  <header class="masthead">
    <h1>The Quick Brown Fox Jumps Over the Lazy Dog</h1>
    <p class="meta"><span>A Specimen of Considered Typography</span><span>No. 1</span></p>
  </header>

  <article>
    <h2>On the Matching of Letterforms</h2>
    <p class="lead">Choosing a typeface is an act of listening: for the rhythm of its counters, the temperament of its serifs, and the way a paragraph settles into the eye like sediment in still water.</p>

    <p><strong>Every pairing starts with contrast.</strong> A heavy display face above a patient text face gives its architecture to the page; two similar voices compete, while opposites converse. Use this sheet to hear whether your headings interrupt politely or shout over the prose below them.</p>

    <p>Italic passages <em>lean forward with a different energy</em>, borrowed words keep their accents intact — <em>crème brûlée, zeitgeist, naïveté</em> — and small caps, if the family has them, whisper where bold would bellow. Numbers should be legible at a glance: 1234567890, dates like 31 December 2026, and fractions such as ½ and ¾.</p>

    <h3>Small Print and Its Uses</h3>
    <p class="small">Footnotes, captions, and disclaimers live here. A good text face remains readable at this size; a poor one dissolves into fuzz. Note how the letterforms hold their apertures, and how <em>italic</em> stays distinct from roman at this scale.</p>

    <blockquote>
      <p>Typography is what language looks like — the voice made visible, dressed for the occasion.</p>
      <footer class="meta">— <cite>every specimen sheet, eventually</cite></footer>
    </blockquote>

    <h3>Lists, Definitions, and Structure</h3>
    <ul>
      <li>Hanging punctuation and even lists test the family's discipline.</li>
      <li>Nested items <em>should indent</em> without wobbling.</li>
      <li>Long entries wrap and return to a clean left edge, as this one does to demonstrate the return.</li>
    </ul>
    <ol>
      <li>First, set the headings.</li>
      <li>Second, balance the body.</li>
      <li>Third, step back and squint.</li>
    </ol>
    <dl>
      <dt>Counter</dt><dd>The enclosed negative space inside a letter, as in o, e, or b.</dd>
      <dt>Aperture</dt><dd>The opening of a partially enclosed counter, as in c, s, or a.</dd>
    </dl>

    <h3>Tabular Matters</h3>
    <table>
      <thead><tr><th>Sample</th><th>Figures</th><th>Alignment</th></tr></thead>
      <tbody>
        <tr><td>Left column</td><td>1 234 567</td><td>Ragged right</td></tr>
        <tr><td>Middle</td><td>89 012</td><td>Centred-ish</td></tr>
        <tr><td>Right</td><td>3 141 592</td><td>Flush</td></tr>
      </tbody>
    </table>

    <figure>
      <div class="swatch">Hamburgefonstiv 0123</div>
      <figcaption>Figure 1 — A traditional type-testing string, useful for judging balance and spacing.</figcaption>
    </figure>

    <h3>Mono and Keyboard</h3>
    <p>Inline code such as <code>--font-family</code>, commands like <kbd>Ctrl</kbd>+<kbd>K</kbd>, and sample output <samp>exit 0</samp> should never fight the prose around them.</p>
    <pre><code>$ php -S 127.0.0.1:8090 index.php
[Sun] PHP Development Server started
Listening on http://127.0.0.1:8090</code></pre>

    <h4>Finer Points</h4>
    <p>Quotation marks come in pairs — “curly” and 'straight' — and dashes separate <q>thoughts</q> in stages: hyphen, en–dash, em—dash. The <abbr title="World Wide Web Consortium">W3C</abbr> has opinions about all of this. Add a <mark>highlighted span</mark> for good measure.</p>
  </article>

  <hr>

  <footer class="page">
    <p class="small">Set entirely in typefaces from your local font folder. Toggle the panel with <kbd>☰ Fonts</kbd>, the lights with <kbd>◐</kbd>.</p>
  </footer>
</main>

<script type="module" src="/app.js"></script>
</body>
</html>
