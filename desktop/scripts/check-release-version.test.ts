// Tag check of the desktop release (US-27). Runs the script with node, on a copy placed next to
// its own version files (it reads them relative to its folder), so each case sets the versions.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('./check-release-version.mjs', import.meta.url));
const DESKTOP = fileURLToPath(new URL('..', import.meta.url));

const cargoToml = (version: string | null) =>
  [
    '[package]',
    'name = "textchecker"',
    ...(version === null ? [] : [`version = "${version}"`]),
    'edition = "2021"',
    '',
    '[dependencies]',
    'serde = { version = "0.1.0", features = ["derive"] }',
    '',
  ].join('\n');

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A desktop folder with the script and the three version files. */
function fixture(versions: { pkg?: string; conf?: string; cargo?: string | null } = {}) {
  const { pkg = '0.1.0', conf = '0.1.0', cargo = '0.1.0' } = versions;
  const dir = mkdtempSync(join(tmpdir(), 'tc-release-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'src-tauri'));
  copyFileSync(SCRIPT, join(dir, 'scripts', 'check-release-version.mjs'));
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'textchecker-desktop', version: pkg }));
  writeFileSync(join(dir, 'src-tauri', 'tauri.conf.json'), JSON.stringify({ productName: 'TextChecker', version: conf }));
  writeFileSync(join(dir, 'src-tauri', 'Cargo.toml'), cargoToml(cargo));
  return dir;
}

/** Runs the script like the workflow does: tag as argument (or GITHUB_REF_NAME), GITHUB_OUTPUT set. */
function run(dir: string, tag: string | undefined, refName?: string) {
  const output = join(dir, 'github-output.txt');
  const env: NodeJS.ProcessEnv = { ...process.env, GITHUB_OUTPUT: output };
  delete env.GITHUB_REF_NAME; // set when the tests run on GitHub Actions
  if (refName !== undefined) env.GITHUB_REF_NAME = refName;
  const result = spawnSync(process.execPath, [join(dir, 'scripts', 'check-release-version.mjs'), ...(tag === undefined ? [] : [tag])], {
    encoding: 'utf8',
    env,
  });
  return {
    status: result.status,
    stderr: result.stderr,
    output: existsSync(output) ? readFileSync(output, 'utf8') : null,
  };
}

describe('check-release-version (US-27)', () => {
  it('release tag matching the three files: version, label and prerelease=false', () => {
    const result = run(fixture(), 'desktop-v0.1.0');
    expect(result.status).toBe(0);
    expect(result.output).toBe('version=0.1.0\nlabel=0.1.0\nprerelease=false\n');
  });

  it('-rc.N tag: pre-release of the same version, the label keeps the suffix', () => {
    const result = run(fixture(), 'desktop-v0.1.0-rc.1');
    expect(result.status).toBe(0);
    expect(result.output).toBe('version=0.1.0\nlabel=0.1.0-rc.1\nprerelease=true\n');
  });

  it('without an argument, reads the tag from GITHUB_REF_NAME', () => {
    const result = run(fixture({ pkg: '1.2.3', conf: '1.2.3', cargo: '1.2.3' }), undefined, 'desktop-v1.2.3');
    expect(result.status).toBe(0);
    expect(result.output).toContain('version=1.2.3\n');
  });

  it.each([
    ['v0.1.0'],
    ['0.1.0'],
    ['desktop-v0.1'],
    ['desktop-v0.1.0+build.1'],
    ['desktop-v0.1.0-'],
    ['desktop-v0.1.0-$(id)'],
    [' desktop-v0.1.0'],
    ['desktop-v0.1.0\n'],
    [''],
  ])('not a desktop release tag: %j fails before any output', (tag) => {
    const result = run(fixture(), tag);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is not a desktop release tag');
    expect(result.output).toBeNull();
  });

  it('no tag at all (no argument, no GITHUB_REF_NAME) fails', () => {
    const result = run(fixture(), undefined);
    expect(result.status).toBe(1);
    expect(result.output).toBeNull();
  });

  it('tag version different from the files: lists the three files', () => {
    const result = run(fixture(), 'desktop-v0.2.0');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('desktop/package.json: version 0.1.0, the tag says 0.2.0');
    expect(result.stderr).toContain('desktop/src-tauri/tauri.conf.json: version 0.1.0, the tag says 0.2.0');
    expect(result.stderr).toContain('desktop/src-tauri/Cargo.toml: version 0.1.0, the tag says 0.2.0');
    expect(result.output).toBeNull();
  });

  it('one file behind: names only that file', () => {
    const result = run(fixture({ cargo: '0.0.9' }), 'desktop-v0.1.0');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('desktop/src-tauri/Cargo.toml: version 0.0.9, the tag says 0.1.0');
    expect(result.stderr).not.toContain('package.json:');
    expect(result.stderr).not.toContain('tauri.conf.json:');
    expect(result.output).toBeNull();
  });

  it('Cargo.toml: a dependency version is not taken for the package version', () => {
    const result = run(fixture({ cargo: null }), 'desktop-v0.1.0');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('desktop/src-tauri/Cargo.toml: version (not found), the tag says 0.1.0');
  });

  it('the repository: the three version files agree', () => {
    const version = JSON.parse(readFileSync(join(DESKTOP, 'package.json'), 'utf8')).version as string;
    const result = spawnSync(process.execPath, [SCRIPT, `desktop-v${version}`], {
      encoding: 'utf8',
      env: { ...process.env, GITHUB_OUTPUT: '' },
    });
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });
});
