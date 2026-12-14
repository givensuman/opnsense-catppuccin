# List the available recipes
default:
    @just --list

# Generate every theme into dist/themes (or another folder)
generate out="dist/themes":
    python3 -I generate.py {{ quote(out) }}

# Build the release tarballs and SHA256SUMS in dist/
package:
    scripts/package-release.sh

# Report low-contrast rules in the generated CSS (all themes, or those named)
a11y *themes: generate
    python3 -I a11y/check.py {{ themes }}

# Measure contrast and focus indicators in Chromium (all themes, or those named)
a11y-browser *themes: generate
    python3 -I a11y/browser_check.py {{ themes }}

# Format sources (the theme template is left as upstream wrote it)
fmt:
    ruff check --select I --fix .
    ruff format .
    biome format --write
    shfmt -w -i 2 -ci scripts
    nixfmt flake.nix
    just --unstable --fmt

# Check formatting without changing files
fmt-check:
    ruff format --check .
    biome format
    shfmt -d -i 2 -ci scripts
    nixfmt --check flake.nix
    just --unstable --fmt --check

# Lint and type-check, including the generated theme.js
lint: generate
    ruff check .
    pyright generate.py a11y
    biome lint
    shellcheck scripts/*.sh
    for f in dist/themes/*/build/js/theme.js; do node --check "$f"; done

# Everything that should pass before a commit
check: fmt-check lint

# Remove build output and caches
clean:
    rm -rf dist .ruff_cache
