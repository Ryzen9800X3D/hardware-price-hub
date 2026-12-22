#!/bin/bash
# hardware-price-hub 排程採集腳本
# 用法：./run_scrapers.sh [gpu|cpu|mb|ram|ssd|all]
set -e

cd "$(dirname "$0")"
export DATABASE_URL="postgresql://hwprice:hwprice2027@localhost:5433/hardware_price_hub"
export PYTHONPATH="$(pwd)"

CAT="${1:-all}"

echo "=== $(date '+%Y-%m-%d %H:%M:%S') 開始採集 ==="

if [ "$CAT" = "all" ]; then
    python3 collectors/coolpc.py 2>&1 | tail -2
    python3 collectors/sinya.py 2>&1 | tail -2
    python3 collectors/isunfar.py "$CAT" 2>&1 | tail -2
else
    python3 collectors/coolpc.py "$CAT" 2>&1 | tail -2
    python3 collectors/sinya.py "$CAT" 2>&1 | tail -2
    python3 collectors/isunfar.py "$CAT" 2>&1 | tail -2
fi

echo "=== 採集完成 ==="
