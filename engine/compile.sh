#!/bin/sh
set -eu
for kind in simd scalar; do
  flags=
  if [ "$kind" = simd ]; then flags=-msimd128; fi
  zig cc -O3 -ffp-contract=off -fno-strict-aliasing -ffreestanding -fno-builtin -target wasm32-freestanding -nostdlib $flags \
    -c engine/net.c -o "$TMPDIR/$kind.o"
  zig wasm-ld --no-entry --export=weightPtr --export=inputPtr --export=outputPtr --export=infer --strip-all \
    "$TMPDIR/$kind.o" -o "$OUT/$kind.wasm"
done
