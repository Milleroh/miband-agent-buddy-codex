#!/bin/bash
set -eu
scripts="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/Buddy.iconset"
swift "$scripts/dock-icon.swift" "$scripts/../apps/desktop/artwork/app-icon.png" "$tmp/Buddy.iconset"
iconutil -c icns "$tmp/Buddy.iconset" -o "$1"
