// Release of the desktop app (US-27): checks that the tag matches the app version, before
// anything is built. `node desktop/scripts/check-release-version.mjs desktop-v0.2.0[-rc.1]`
//
// The version lives in three files that must agree (the installers take it from tauri.conf.json,
// the exe from Cargo.toml). A tag like desktop-v0.2.0-rc.1 is a pre-release of 0.2.0: the files
// keep 0.2.0 (MSI only accepts numeric versions). On GitHub Actions, writes `version` (0.2.0),
// `label` (0.2.0-rc.1: the release name) and `prerelease` to $GITHUB_OUTPUT.
import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DESKTOP = join(dirname(fileURLToPath(import.meta.url)), '..');
const TAG = /^desktop-v(\d+\.\d+\.\d+)(?:-([0-9A-Za-z.-]+))?$/;

function versions() {
  const pkg = JSON.parse(readFileSync(join(DESKTOP, 'package.json'), 'utf8')).version;
  const conf = JSON.parse(readFileSync(join(DESKTOP, 'src-tauri', 'tauri.conf.json'), 'utf8')).version;
  // First `version = "…"` of Cargo.toml, in [package] (dependencies are written inline after it).
  const cargo = readFileSync(join(DESKTOP, 'src-tauri', 'Cargo.toml'), 'utf8').match(/^\[package\][^[]*?^version\s*=\s*"([^"]+)"/m)?.[1];
  return { 'desktop/package.json': pkg, 'desktop/src-tauri/tauri.conf.json': conf, 'desktop/src-tauri/Cargo.toml': cargo };
}

const tag = process.argv[2] ?? process.env.GITHUB_REF_NAME ?? '';
const match = TAG.exec(tag);
if (!match) {
  console.error(`Tag "${tag}" is not a desktop release tag (desktop-v<major>.<minor>.<patch>, optionally -rc.1 and so on).`);
  process.exit(1);
}
const [, version, pre] = match;
const wrong = Object.entries(versions()).filter(([, v]) => v !== version);
if (wrong.length > 0) {
  for (const [file, v] of wrong) console.error(`${file}: version ${v ?? '(not found)'}, the tag says ${version}`);
  console.error('Set the same version in the three files, commit, then tag that commit.');
  process.exit(1);
}
const prerelease = pre !== undefined;
console.log(`Desktop ${version}${prerelease ? ` (pre-release ${pre})` : ''}: tag and the three version files agree.`);
const label = prerelease ? `${version}-${pre}` : version;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\nlabel=${label}\nprerelease=${prerelease}\n`);
