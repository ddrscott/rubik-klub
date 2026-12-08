#!/bin/sh
# Copy the static site into .deploy/rubik/ and ship it as an assets-only Worker
# at askscottpierce.com/rubik.
set -eu
cd "$(dirname "$0")/.."
node --test tests/
rm -rf .deploy
mkdir -p .deploy/rubik
rsync -a --exclude '.git' --exclude '.deploy' --exclude 'node_modules' --exclude 'tests' \
  --exclude 'scripts' --exclude 'wrangler.jsonc' --exclude '.wrangler' --exclude '*.md' \
  --exclude '.dev.vars' --exclude 'package*.json' ./ .deploy/rubik/
npx wrangler deploy
