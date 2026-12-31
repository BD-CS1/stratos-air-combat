#!/bin/bash
set -eu
base=dist
if [ ! -f dist/index.html ]; then base=docs; fi
letters="$(mktemp)"
trap 'rm -f "$letters"' EXIT
cat "$base"/*.js "$base/index.html" | tr -d '\n' > "$letters"
pyftsubset /usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc --font-number=3 --flavor=woff --text-file="$letters" --output-file="$base/media/zh.woff"
