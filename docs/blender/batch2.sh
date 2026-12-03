#!/bin/bash
cd "$(dirname "$0")"
for i in tomate basilic olive champignon mozzarella poivron oignon piment; do
  python3 render.py ing:$i beauty 100 96 2>&1 | grep -E "RENDERED|Traceback|Error:" | grep -v CUEW
  NOCATCH=1 python3 render.py ing:$i beauty 100 12 _matte 2>&1 | grep -E "RENDERED|Traceback|Error:" | grep -v CUEW
done
for i in tomate basilic champignon; do
  python3 render.py ing:$i wire 100 32 2>&1 | grep -E "RENDERED|Traceback|Error:" | grep -v CUEW
done
echo BATCH2 DONE
