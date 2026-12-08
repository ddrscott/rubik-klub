#!/bin/sh
# Copy the static site into .deploy/rubik-klub/ and ship it as an assets-only
# Worker at askscottpierce.com/rubik-klub.
set -eu
cd "$(dirname "$0")/.."
node --test tests/
rm -rf .deploy
mkdir -p .deploy/rubik-klub
rsync -a --exclude '.git' --exclude '.deploy' --exclude 'node_modules' --exclude 'tests' \
  --exclude 'scripts' --exclude 'wrangler.jsonc' --exclude '.wrangler' --exclude '*.md' \
  --exclude 'LICENSE' --exclude '.dev.vars' --exclude 'package*.json' --exclude '.gitignore' \
  ./ .deploy/rubik-klub/
npx wrangler deploy
