# syntax=docker/dockerfile:1

# TextChecker inside Helium, served in the browser through LinuxServer's Selkies UI.
#
# Build from the repository root:
#   docker compose build helium
#
# The extension is built from the npm workspace in a throwaway Node stage, then copied into the
# Helium image. Keep the runtime path stable: Chromium derives the unpacked extension ID from it,
# so moving it would give the extension a new ID and lose the profile's stored data.

# --- Stage 1: build extension/.output/chrome-mv3 ---
FROM node:22-bookworm-slim AS extension

WORKDIR /repo

# Manifests first, so npm ci is cached until a dependency changes.
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/package.json
COPY packages/theme/package.json packages/theme/package.json
COPY extension/package.json extension/package.json

# Only the extension workspace (and its workspace dependencies) is needed. --ignore-scripts keeps
# `wxt prepare` from running before the source exists; it runs explicitly below.
RUN npm ci --workspace extension --include-workspace-root --ignore-scripts --no-audit --no-fund

COPY packages/core packages/core
COPY packages/theme packages/theme
COPY extension extension

RUN npm run postinstall -w extension \
    && npm run build -w extension

# --- Stage 2: Helium + the built extension ---
# Pinned to the image tested on 2026-12-03. Bump the digest deliberately after re-testing the
# extension, the Selkies UI and the backend connection; `latest` alone is a moving target.
FROM lscr.io/linuxserver/helium:latest@sha256:784f4e5012b0233d8c4a94b7889310227ddaf0b1ae0070483469ac3b4cd87138

COPY --from=extension /repo/extension/.output/chrome-mv3 /opt/textchecker/extension

# wrapped-helium passes this string unquoted to Helium, so multiple flags work.
# Overriding HELIUM_CLI at run time replaces these flags, which would leave the extension unloaded.
ENV HELIUM_CLI="--load-extension=/opt/textchecker/extension --disable-extensions-except=/opt/textchecker/extension"
