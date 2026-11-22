#!/bin/sh
# Offline basemap: a Protomaps extract of Olomouc (OSM data, ODbL). Pinned build and bbox; the file is gitignored.
# Usage: sh scripts/tiles-fetch.sh [output.pmtiles]   (default: tiles/olomouc.pmtiles in this package)
# A copy that already exists (e.g. on the demo laptop) is reused: pass TILES_FROM=/path/olomouc.pmtiles.
set -eu
BUILD=20261121
BBOX=17.08,49.49,17.48,49.71
MAXZOOM=15
PMTILES_VERSION=1.31.2

here=$(cd "$(dirname "$0")/.." && pwd)
out=${1:-$here/tiles/olomouc.pmtiles}
mkdir -p "$(dirname "$out")"

if [ -n "${TILES_FROM:-}" ]; then
  cp "$TILES_FROM" "$out"
  echo "copied $TILES_FROM -> $out"
  exit 0
fi

bin=$here/tiles/.bin/pmtiles-$PMTILES_VERSION
if [ ! -x "$bin" ]; then
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) asset=go-pmtiles-${PMTILES_VERSION}_Darwin_arm64.zip ;;
    Darwin-x86_64) asset=go-pmtiles-${PMTILES_VERSION}_Darwin_x86_64.zip ;;
    Linux-x86_64) asset=go-pmtiles_${PMTILES_VERSION}_Linux_x86_64.tar.gz ;;
    Linux-aarch64) asset=go-pmtiles_${PMTILES_VERSION}_Linux_arm64.tar.gz ;;
    *) echo "unsupported platform $(uname -s)-$(uname -m)" >&2; exit 1 ;;
  esac
  tmp=$(mktemp -d)
  curl -fL -o "$tmp/$asset" "https://github.com/protomaps/go-pmtiles/releases/download/v$PMTILES_VERSION/$asset"
  case $asset in *.zip) unzip -q "$tmp/$asset" -d "$tmp" ;; *) tar -xzf "$tmp/$asset" -C "$tmp" ;; esac
  mkdir -p "$(dirname "$bin")"
  mv "$tmp/pmtiles" "$bin"
  rm -rf "$tmp"
fi

# Protomaps keeps about two months of daily builds; when this one is gone, bump BUILD and re-check the style.
"$bin" extract "https://build.protomaps.com/$BUILD.pmtiles" "$out" --bbox=$BBOX --maxzoom=$MAXZOOM
"$bin" show "$out" | grep -E 'bounds|max zoom'
echo "wrote $out"
