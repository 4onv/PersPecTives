#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for test in geometry spatial component anchor; do node "tests/$test.js"; done
for test in browser workflow drag projection; do python -u "tests/$test.py"; done
if [ -n "${AXE_PATH:-}" ]; then python -u tests/accessibility.py; fi
