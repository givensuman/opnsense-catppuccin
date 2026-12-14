<div align="center">

# Catppuccin for OPNsense

**[Catppuccin](https://catppuccin.com) themes for the OPNsense web GUI.**

Latte · Frappé · Macchiato · Mocha · bundled fonts · themed charts and logos · no core files modified

</div>

Themes for the OPNsense web interface in every Catppuccin flavor and accent color. They are plain theme folders: nothing in OPNsense core is modified, and each one can be removed by selecting another theme and deleting its folder.

This is a fork of [ariamis/opnsense-themes](https://github.com/ariamis/opnsense-themes), which was tested on OPNsense 26.7. The Catppuccin themes have only been checked in a browser against a sample page, not yet on a running firewall. They are manual, unsupported theme installs, not an official OPNsense or Catppuccin package. Try them on a non-production firewall first, and back up your configuration before copying files into `/usr/local/opnsense/www/themes/`.

## Themes

Each theme is named `catppuccin-<flavor>-<accent>`, for example `catppuccin-mocha-mauve`.

- Flavors: `latte` (light), `frappe`, `macchiato`, `mocha` (dark)
- Accents: `rosewater`, `flamingo`, `pink`, `mauve`, `red`, `maroon`, `peach`, `yellow`, `green`, `teal`, `sky`, `sapphire`, `blue`, `lavender`

The accent colors links, focus, primary buttons, the logo and the first chart series. All themes use Inter and Fira Code (bundled), and contain the Source Sans Pro and Glyphicons Halflings font files inherited from the base OPNsense theme.

To keep text readable, some palette colours are adjusted: they are darkened (noticeably so in Latte) or lightened only as far as needed to reach a 4.5:1 contrast ratio.

## What is different from a normal theme

- Charts follow the theme. Each theme ships a small `build/js/theme.js` that recolours the Chart.js widgets (interface statistics, firewall, memory, disk, traffic graph, thermal sensors) and the Smoothie CPU graph. CSS alone cannot do this because these charts are drawn on a canvas.
- The Memory and Disk gauges are fixed so their detail line (for example `1362 / 32486 MB`) is no longer cut off when the font is wider than the default.

## Install (manual, over SSH)

1. Download the tarball for your theme from the [releases page](https://github.com/givensuman/opnsense-catppuccin/releases), or [build it yourself](#build-it-yourself).
2. Enable SSH in System > Settings > Administration and log in as root or as a user with sudo.
3. Copy the tarball for the theme you want to the firewall, for example with `scp`.
4. Extract it into the themes folder. This creates `/usr/local/opnsense/www/themes/<name>/`:

   ```
   tar -xzf opnsense-theme-catppuccin-mocha-mauve.tar.gz -C /usr/local/opnsense/www/themes/
   chown -R root:wheel /usr/local/opnsense/www/themes/catppuccin-mocha-mauve
   ```

5. Select the theme in System > Settings > General > Theme and save.
6. Hard-refresh the browser (Ctrl+Shift+R).

Optional: compare the file with `SHA256SUMS` first, for example with `sha256 opnsense-theme-catppuccin-mocha-mauve.tar.gz` on the firewall.

## Uninstall

Select another theme in System > Settings > General, then delete only the folder of the theme you installed:

```
rm -rf /usr/local/opnsense/www/themes/catppuccin-mocha-mauve
```

## After a firmware update

It has not been verified whether custom theme folders survive OPNsense firmware updates. After an update, check that the theme can still be selected, and extract the tarball again if its folder is gone.

## Credits and licences

- Base: derived from the OPNsense 26.7.9 theme files (BSD 2-Clause). This project is not endorsed by the OPNsense project.
- Licence texts for the OPNsense files, ariamis's additions and the bundled libraries are in the `NOTICE` file of each theme ([source](src/theme/NOTICE)).
- Palette: [Catppuccin](https://github.com/catppuccin/palette) (MIT). Only the colours are used.
- Fonts: Inter and Fira Code are under the SIL Open Font License 1.1. Source Sans Pro (part of the base theme) has its own licence file.
- Themes by [ariamis](https://github.com/ariamis/opnsense-themes), recoloured here. Changes made in this repository are under the MIT licence, see `LICENSE`.

## After installing or updating a theme

OPNsense serves the theme files with the same address every time, so your browser may keep showing the old ones. After copying new files to the firewall, hard-reload every open OPNsense tab (Ctrl+Shift+R, or Ctrl+F5). If a page still looks old, clear the site's cached files once (in Chrome: Ctrl+Shift+Delete, "Cached images and files").

## Build it yourself

With [Nix](https://nixos.org), `nix develop` (or direnv) provides every tool used below. Without it, packaging needs Linux (or WSL / macOS with GNU tar) with `bash`, `python3`, GNU `tar`, `gzip` and `sha256sum`; `node` is optional (it only adds a JavaScript syntax check).

```
git clone https://github.com/givensuman/opnsense-catppuccin.git
cd opnsense-catppuccin
just package          # or, without just: scripts/package-release.sh
```

This generates every theme, checks that each font and image referenced by `main.css` exists, checks `theme.js`, and writes `dist/opnsense-theme-<name>.tar.gz` plus `dist/SHA256SUMS`.

## Changing the themes

- `src/theme/` is the template, and the only place to edit theme files. Colours are written as `@accent@`, `@base@` or `@accent-rgb@`.
- `generate.py` holds the palette and fills in the template.
- `a11y/` holds the accessibility checks and the sample page they use.
- `dist/` is build output and is not committed.

Run `just` to list all recipes:

| Recipe | What it does |
| --- | --- |
| `just generate` | Writes the theme folders to `dist/themes/` without packaging them |
| `just a11y [theme ...]` | Reports low-contrast rules in the generated CSS |
| `just a11y-browser [theme ...]` | Measures contrast and focus indicators in Chromium (needs Playwright) |
| `just fmt` | Formats the sources; the theme template is left alone |
| `just check` | Checks formatting, lints and type-checks |
| `just clean` | Removes build output |

## Releasing

Pushing a tag that starts with `v` makes GitHub Actions build the themes and publish a release with the tarballs:

```
git tag v2.0.0
git push origin v2.0.0
```
