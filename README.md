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

No framework, bundler or build step is required. Open `index.html` in a browser or serve the repository root with any static HTTP server.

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
