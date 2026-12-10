# Big Tech, Big Beast.

An independent public-interest archive documenting concentrated power, corporate conduct and the people behind Big Tech.

## Editorial principles

- Separate documented facts, allegations, legal arguments and opinion.
- Link primary sources and court records wherever possible.
- Do not present an allegation as a verdict.
- Correct mistakes visibly and promptly.
- Use satire in visual presentation, never as a substitute for evidence.

## Project structure

- `index.html`: front page.
- `assets/css/style.css`: visual system and responsive layout.
- `assets/js/main.js`: small progressive enhancements.
- `assets/`: shared non-image assets and local styles/scripts.
- `img/`: photographs, illustrations and image assets.
- `fonts/`: locally downloaded web fonts.
- `dossiers/`: individual profiles and memorials.
- `scripts/download-assets.sh`: downloads files described by `.weborigin` sidecars.

## Development

No framework, bundler or build step is required. Serve the repository root over HTTP to test the site. The i18n module loads JSON catalogs with `fetch`, so opening `index.html` directly through `file://` will not load translations in browsers that block local-file requests.

For a quick local preview, run `python3 -m http.server 8000` from the repository root and open `http://localhost:8000/`.

### Download local assets

The `.weborigin` sidecars store the original HTTP(S) URL for each asset. Run:

```bash
bash scripts/download-assets.sh
```

The script scans the repository recursively and downloads each sidecar's URL. Image files go to `img/`, web fonts (`.woff`, `.woff2`, `.ttf`, `.otf`, `.eot`) go to `fonts/`, and other recognized non-image assets go to `assets/`.

Downloads are idempotent: existing files are skipped. Use `--force` to replace them, `--dry-run` to preview the plan, or `--root DIR` to target another checkout. The script requires Bash and curl.

The current site still loads its typefaces from Google Fonts. The `fonts/` directory is ready for local font files, but fonts are only downloaded when corresponding `.weborigin` sidecars are added. This script does not yet rewrite HTML/CSS references or make the site fully offline by itself.

## Contributions

Corrections, primary documents and carefully sourced research are welcome. Please include direct links and enough context to verify each claim.

## License

The source code is provided under the MIT License. Editorial text, photographs and third-party materials remain subject to their respective rights and licenses unless explicitly stated otherwise.


## Internationalization (i18n)

The site remains a static HTML/CSS/JavaScript project. Client-side language support currently provides English (US) and Brazilian Portuguese (PT-BR), with no framework or build step.

- `assets/js/i18n.js`: detects the browser language, remembers a manual choice in `localStorage`, updates the document language and injects the language switch.
- `assets/i18n/pt-BR.json`: shared Brazilian Portuguese interface and site-wide strings.
- `assets/i18n/dossiers/<slug>.json`: focused translation file for each of the 31 dossier pages.
- `assets/i18n/pt-BR-editorial.json`: consolidated editorial translations, shared dossier headings, source-note translations and localized page metadata.
- The language switch is available on the front page and every dossier page.
- Add exact source-text translations under `text` in the shared or dossier catalog. Text nodes are translated without replacing surrounding HTML markup. The consolidated editorial catalog also contains per-dossier text maps, localized document titles and meta descriptions. Accessible labels and descriptive attributes are translated when a matching catalog entry exists.

English remains the source language and fallback. Official source and publication titles are generally kept in their original language so readers can identify and locate the cited documents. Untranslated source text remains visible in English rather than being silently replaced with guessed wording.

This is client-side localization on shared URLs, not separate language routes. Search engines and social-preview crawlers may not expose the translated body text or localized metadata as reliably as server-rendered language versions; no `hreflang` alternates are published.
