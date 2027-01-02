#!/bin/sh
# Renders every shot and writes the site's images. About 15 minutes on Apple silicon; give names to redo only some.
# ./build.sh [shot,shot]
set -e
cd "$(dirname "$0")"
OUT="${TMPDIR:-/tmp}/evenback-render"; mkdir -p "$OUT/png" ../img/studio
swiftc -O render.swift -o "$OUT/render"; cp shader.metal "$OUT/"
"$OUT/render" shots.json "$OUT/png" ${1:+"$1"}
for f in "$OUT"/png/*.png; do cwebp -quiet -q 84 "$f" -o "../img/studio/$(basename "$f" .png).webp"; done
