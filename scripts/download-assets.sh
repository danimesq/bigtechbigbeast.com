#!/usr/bin/env bash
# Download every asset described by a *.weborigin sidecar.
# Run from any directory: scripts/download-assets.sh [--dry-run] [--force] [--root DIR]

set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
DEFAULT_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd -P)"
ROOT="$DEFAULT_ROOT"
DRY_RUN=0
FORCE=0

usage() {
  cat <<'EOF'
Usage: scripts/download-assets.sh [options]

Options:
  --root DIR   Repository root (defaults to this script's parent directory)
  --dry-run    Show planned downloads without writing files
  --force      Replace files that have already been downloaded
  -h, --help   Show this help

Each *.weborigin file must contain an HTTP(S) URL on its first non-empty line.
Files are placed in img/, fonts/, or assets/ according to their extension.
EOF
}

while (($#)); do
  case "$1" in
    --root)
      (($# >= 2)) || { printf 'ERROR: --root requires a directory.\n' >&2; exit 2; }
      ROOT="$2"
      shift 2
      ;;
    --dry-run) DRY_RUN=1; shift ;;
    --force) FORCE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) printf 'ERROR: unknown option: %s\n' "$1" >&2; usage >&2; exit 2 ;;
  esac
done

ROOT="$(cd -- "$ROOT" && pwd -P)"
command -v curl >/dev/null 2>&1 || {
  printf 'ERROR: curl is required but was not found.\n' >&2
  exit 127
}

# Keep asset classes predictable so HTML fallbacks can use stable local paths.
mkdir -p "$ROOT/img" "$ROOT/fonts" "$ROOT/assets"

total=0
downloaded=0
skipped=0
failed=0

destination_for() {
  local filename="$1"
  local extension="${filename##*.}"
  extension="$(printf '%s' "$extension" | tr '[:upper:]' '[:lower:]')"

  case "$extension" in
    woff|woff2|ttf|otf|eot)
      printf '%s/fonts/%s' "$ROOT" "$filename"
      ;;
    png|jpg|jpeg|gif|svg|webp|avif|bmp|ico|tif|tiff)
      printf '%s/img/%s' "$ROOT" "$filename"
      ;;
    *)
      printf '%s/assets/%s' "$ROOT" "$filename"
      ;;
  esac
}

while IFS= read -r -d '' sidecar; do
  ((total += 1))
  relative_sidecar="${sidecar#"$ROOT"/}"
  filename="${sidecar##*/}"
  filename="${filename%.weborigin}"

  # Read the first non-empty line. Sidecars are intentionally plain-text URL files.
  url=''
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    if [[ -n "${line//[[:space:]]/}" ]]; then
      url="$line"
      break
    fi
  done < "$sidecar"

  if [[ ! "$url" =~ ^https?://[^[:space:]]+$ ]]; then
    printf '[FAIL] %s: missing or invalid HTTP(S) URL\n' "$relative_sidecar" >&2
    ((failed += 1))
    continue
  fi

  destination="$(destination_for "$filename")"
  relative_destination="${destination#"$ROOT"/}"

  if [[ -e "$destination" && "$FORCE" -ne 1 ]]; then
    printf '[SKIP] %s (already exists)\n' "$relative_destination"
    ((skipped += 1))
    continue
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    printf '[PLAN] %s <- %s\n' "$relative_destination" "$url"
    ((skipped += 1))
    continue
  fi

  mkdir -p "$(dirname -- "$destination")"
  temporary_file="$(mktemp "${destination}.part.XXXXXX")"

  printf '[GET ] %s\n' "$relative_destination"
  if curl --fail --location --silent --show-error \
      --retry 3 --retry-delay 1 --connect-timeout 20 \
      --output "$temporary_file" "$url"; then
    if [[ ! -s "$temporary_file" ]]; then
      printf '[FAIL] %s: server returned an empty file\n' "$relative_sidecar" >&2
      rm -f -- "$temporary_file"
      ((failed += 1))
      continue
    fi
    mv -f -- "$temporary_file" "$destination"
    ((downloaded += 1))
  else
    printf '[FAIL] %s: download failed\n' "$relative_sidecar" >&2
    rm -f -- "$temporary_file"
    ((failed += 1))
  fi
done < <(find "$ROOT" -type f -name '*.weborigin' -print0)

printf '\nSummary: %d sidecars, %d downloaded, %d skipped, %d failed.\n' \
  "$total" "$downloaded" "$skipped" "$failed"

if ((failed > 0)); then
  exit 1
fi
