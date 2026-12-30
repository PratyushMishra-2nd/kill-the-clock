#!/bin/bash
# Checks, tests and builds the Blood engine in WSL. Usage: build.sh <this folder> <output .wasm>
set -eu
[ -f ~/blood-env.sh ] && . ~/blood-env.sh
work=~/ktc/storm; mkdir -p $work; cp "$1"/*.blood $work/; cd $work
blood check; blood test --engine vm; blood build storm --emit cdylib --target wasm32-unknown-unknown -o storm.wasm
cp storm.wasm "$2"
