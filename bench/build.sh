#!/bin/bash
# Builds the C copy of the engine in Linux or WSL. Needs clang and wasm-ld. Usage: build.sh <this folder> <output .wasm>
set -eu
[ -f ~/blood-env.sh ] && . ~/blood-env.sh
work=$(mktemp -d); trap 'rm -r "$work"' EXIT
clang --target=wasm32-unknown-unknown ${FLAGS:--O3 -msimd128} -ffp-contract=off -ffreestanding -c "$1/storm.c" -o "$work/storm.o"
wasm-ld --no-entry --strip-all "$work/storm.o" -o "$work/storm.wasm"; cp "$work/storm.wasm" "$2"
