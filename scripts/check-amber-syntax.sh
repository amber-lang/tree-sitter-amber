#!/usr/bin/env bash
# Parses every .ab file of an Amber checkout with this grammar and fails on any ERROR/MISSING node.
# Usage: scripts/check-amber-syntax.sh [path-to-amber-repo]   (default: ../amber)
set -euo pipefail

AMBER_DIR="${1:-../amber}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TREE_SITTER="$ROOT_DIR/node_modules/.bin/tree-sitter"

# Fixtures that are invalid Amber on purpose
EXCLUDED_DIRS=(
    "src/tests/erroring"
)
EXCLUDED_FILES=(
    "src/tests/testing/parse_no_msg.ab"
    "src/tests/testing/tokenize_error.ab"
)

if [[ ! -d "$AMBER_DIR/src" ]]; then
    echo "Amber repository not found at '$AMBER_DIR'" >&2
    exit 2
fi
AMBER_DIR="$(cd "$AMBER_DIR" && pwd)"

FILE_LIST="$(mktemp)"
trap 'rm -f "$FILE_LIST"' EXIT

find_args=("$AMBER_DIR" -name '*.ab' -type f)
for dir in "${EXCLUDED_DIRS[@]}"; do
    find_args+=(-not -path "$AMBER_DIR/$dir/*")
done
for file in "${EXCLUDED_FILES[@]}"; do
    find_args+=(-not -path "$AMBER_DIR/$file")
done
find "${find_args[@]}" | sort > "$FILE_LIST"

echo "Parsing $(wc -l < "$FILE_LIST" | tr -d ' ') Amber files from $AMBER_DIR"
cd "$ROOT_DIR"
if output="$("$TREE_SITTER" parse --quiet --stat --paths "$FILE_LIST" 2>&1)"; then
    echo "$output" | tail -n 1
    exit 0
fi

echo "$output" | grep -E '\((ERROR|MISSING)' | sed "s|$AMBER_DIR/||" || true
echo "$output" | tail -n 1
exit 1
