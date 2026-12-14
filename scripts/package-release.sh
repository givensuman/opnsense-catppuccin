#!/usr/bin/env bash
# Generate every theme, then build the release tarballs and SHA256SUMS.
# Usage: scripts/package-release.sh            (output goes to dist/)
# Needs: bash, python3, GNU tar, gzip, sha256sum, node (optional, syntax check only).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="$ROOT/dist"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
# Fixed timestamp so the same input gives the same tarball.
MTIME="${SOURCE_DATE_EPOCH:-$(git -C "$ROOT" log -1 --format=%ct 2>/dev/null || echo 0)}"

mkdir -p "$DIST"
rm -f "$DIST"/*.tar.gz "$DIST/SHA256SUMS"
python3 -I "$ROOT/generate.py" "$STAGE"

for dst in "$STAGE"/catppuccin-*; do
  t="${dst##*/}"

  # Checks
  [ ! -e "$dst/assets/stylesheets" ] || {
    echo "$t: stock SCSS present" >&2; exit 1
  }
  for f in NOTICE build/css/main.css build/js/theme.js; do
    [ -f "$dst/$f" ] || {
      echo "$t: missing $f" >&2; exit 1
    }
  done
  if grep -rIl "vicuna" "$dst" >/dev/null 2>&1; then
    echo "$t: leftover 'vicuna' path" >&2; exit 1
  fi
  # Every url(...) in main.css must point to a file in this theme.
  grep -o 'url("\?[^)"]*' "$dst/build/css/main.css" | sed 's/url("\?//; s/[?#].*//' | sort -u |
    while read -r u; do
      case "$u" in data:* | "") continue ;; esac
      case "$u" in
        /ui/themes/"$t"/*) f="$dst/${u#/ui/themes/"$t"/}" ;;
        /ui/themes/*)
          echo "$t: main.css points to another theme: $u" >&2; exit 1
          ;;
        *) f="$dst/build/css/$u" ;;
      esac
      [ -f "$f" ] || {
        echo "$t: main.css references missing file $u" >&2; exit 1
      }
    done
  if command -v node >/dev/null 2>&1; then node --check "$dst/build/js/theme.js"; else echo "note: node not installed, skipping the JavaScript syntax check" >&2; fi

  tar --sort=name --mtime="@$MTIME" --owner=0 --group=0 --numeric-owner \
    -C "$STAGE" -cf - "$t" | gzip -9n >"$DIST/opnsense-theme-$t.tar.gz"
done

(cd "$DIST" && sha256sum opnsense-theme-*.tar.gz >SHA256SUMS && sha256sum -c SHA256SUMS)
echo "Done: $DIST"
