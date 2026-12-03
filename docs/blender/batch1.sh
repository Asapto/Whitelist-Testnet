#!/bin/bash
cd "$(dirname "$0")"
export SAVE_BLEND=1
for job in "hero beauty 100 160" "hero wire 100 48" "dessus beauty 100 160" "dessus wire 100 48" "hero-m beauty 100 160" "hero-m wire 100 48"; do
  python3 render.py $job 2>&1 | grep -E "RENDERED|Traceback|Error:" | grep -v CUEW
done
echo BATCH1 DONE
