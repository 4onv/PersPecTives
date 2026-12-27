#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node native/check-kit.js
for test in geometry spatial bands component anchor rig; do node "tests/$test.js"; done
for test in browser workflow drag projection optics report; do python -u "tests/$test.py"; done
if [ -n "${AXE_PATH:-}" ]; then python -u tests/accessibility.py; fi
node tests/book-api.js
python -u tests/book-oracle.py
python -u tests/clearance.py
python -u tests/endurance.py
python -u tests/installation.py

python -u tests/standalone.py
