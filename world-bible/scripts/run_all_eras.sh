#!/usr/bin/env bash
# Dual-Engine 10,000-Year World-Bible Master Runner (50,000 Events)
# - DeepSeek (deepseek-chat): Eras 1..5 (HC 1..5,000)
# - OpenAI   (gpt-4o-mini):   Eras 6..10 (HC 5,001..10,000)
# Safe to Ctrl+C and re-run anytime — already-completed years are automatically skipped!

set -e
cd "$(dirname "$0")/../.."

echo "=== Starting Dual-Engine 10,000-Year World-Bible Generation ==="

(
  for ERA in 1 2 3 4 5; do
    node world-bible/scripts/generate_timeline_batch.mjs --era "$ERA" --provider deepseek --chunk 3 --concurrency 8
  done
) &
PID_DS=$!

(
  for ERA in 6 7 8 9 10; do
    node world-bible/scripts/generate_timeline_batch.mjs --era "$ERA" --provider openai --chunk 3 --concurrency 8
  done
) &
PID_OAI=$!

wait $PID_DS
wait $PID_OAI

echo "=== Building Deduplicated Index & Stats ==="
node world-bible/scripts/build_timeline_index.mjs
echo "=== ALL DONE ==="
