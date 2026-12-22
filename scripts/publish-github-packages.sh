#!/usr/bin/env bash
# Publish a built npm package to GitHub Packages (npm.pkg.github.com), so it
# shows under the repository's Packages. GitHub's npm registry only accepts
# names scoped to the repository owner, so the package is published as a
# copy under that name; the copy on npmjs.com keeps its own name:
#
#   react-native-uuid         ->  @eugenehp/react-native-uuid
#   @react-native-uuid/rust   ->  @eugenehp/react-native-uuid-rust
#
# The package is packed with `npm pack` (nothing is rebuilt) and only the
# name in the packed package.json changes. Versions that already exist there
# are skipped, so re-runs are safe. Versions containing "-" get the `next`
# dist-tag.
#
# Usage: scripts/publish-github-packages.sh <package dir or .tgz> <github name> [--dry-run]
#   e.g. scripts/publish-github-packages.sh . @eugenehp/react-native-uuid
#   A .tgz (e.g. downloaded from a GitHub release) is published as is, renamed.
#
# Token: GITHUB_TOKEN (needs write:packages; in Actions the workflow token
# with `packages: write`), or the GitHub CLI's (gh auth refresh -s write:packages).
set -euo pipefail

REGISTRY=https://npm.pkg.github.com
SRC="${1:?Usage: $0 <package dir or .tgz> <github name> [--dry-run]}"
NAME="${2:?Usage: $0 <package dir or .tgz> <github name> [--dry-run]}"
DRY_RUN=0
[ "${3:-}" = --dry-run ] && DRY_RUN=1
SCOPE="${NAME%%/*}"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

if [ -f "$SRC" ]; then
  TARBALL="$(cd "$(dirname "$SRC")" && pwd)/$(basename "$SRC")"
else
  TARBALL="$TMP/$(cd "$SRC" && npm pack --silent --ignore-scripts --pack-destination "$TMP" | tail -1)"
fi
tar -xzf "$TARBALL" -C "$TMP"
VERSION=$(node -p "require('$TMP/package/package.json').version")
case "$VERSION" in
  *-*) DIST_TAG=next ;;
  *) DIST_TAG=latest ;;
esac

TOKEN="${GITHUB_TOKEN:-}"
if [ -z "$TOKEN" ] && [ "$DRY_RUN" = 0 ]; then
  TOKEN=$(gh auth token 2>/dev/null) || {
    echo "Set GITHUB_TOKEN or log in with gh auth login" >&2
    exit 1
  }
fi
# A separate npm config, so the npmjs.com login and settings aren't touched
NPMRC="$TMP/.npmrc"
printf '%s:registry=%s\n//npm.pkg.github.com/:_authToken=%s\n' "$SCOPE" "$REGISTRY" "$TOKEN" > "$NPMRC"

if [ "$DRY_RUN" = 0 ]; then
  existing=$(npm view "$NAME@$VERSION" version --userconfig "$NPMRC" --registry "$REGISTRY" 2>/dev/null || true)
  if [ "$existing" = "$VERSION" ]; then
    echo "$NAME@$VERSION is already on GitHub Packages; skipping"
    exit 0
  fi
fi

node -e '
  const fs = require("fs");
  const file = process.argv[1];
  const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  pkg.name = process.argv[2];
  pkg.publishConfig = { registry: process.argv[3] };
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
' "$TMP/package/package.json" "$NAME" "$REGISTRY"

args=(--userconfig "$NPMRC" --registry "$REGISTRY" --tag "$DIST_TAG" --ignore-scripts)
[ "$DRY_RUN" = 1 ] && args+=(--dry-run)
(cd "$TMP/package" && npm publish "${args[@]}")
