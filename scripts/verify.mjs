#!/usr/bin/env node
// Cổng kiểm tra một lệnh cho Project3. Mức L1–L4: docs/agent/testing.md.
// Dùng: node scripts/verify.mjs --scope <extension|core|desktop|frontend|backend|all>
//         [--tests a,b]        chỉ chạy các file/thư mục vitest này (mặc định: toàn bộ)
//         [--e2e]              chạy mọi e2e của extension
//         [--e2e-files a,b]    chỉ chạy các file e2e có tên chứa a hoặc b (ngầm bật --e2e)
//         [--firefox]          thêm build Firefox
//         [--tauri]            thêm build app desktop bằng Tauri (backend.exe nếu cần, test Rust, bộ cài .msi/.exe)
//         [--no-build]         bỏ bước build (e2e dùng bản build có sẵn trong .output/)
//         [--keep-going]       chạy tiếp sau bước lỗi
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Đường dẫn bên dưới tính từ gốc repo, dù lệnh được gọi từ thư mục nào.
// Chữ ổ đĩa viết hoa: chạy với thư mục hiện tại dạng `c:\…` (VS Code, Git Bash) thì vitest của
// frontend lỗi "Cannot read properties of undefined (reading 'config')"; với `C:\…` thì chạy bình thường.
process.chdir(fileURLToPath(new URL('..', import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase()));

const args = process.argv.slice(2);
const has = (n) => args.includes(`--${n}`);
const opt = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : undefined;
};
const list = (n) => (opt(n) ?? '').split(',').map((x) => x.trim()).filter(Boolean);

const scope = opt('scope') ?? 'all';
const valid = ['extension', 'core', 'desktop', 'frontend', 'backend', 'all'];
if (!valid.includes(scope)) {
  console.error(`--scope phải là một trong: ${valid.join(', ')}`);
  process.exit(2);
}
const want = (a) => scope === 'all' || scope === a;
const tests = list('tests');
const e2eFiles = list('e2e-files');
const e2e = has('e2e') || e2eFiles.length > 0;
const quote = (xs) => xs.map((x) => `"${x}"`).join(' ');
// --tests chỉ áp dụng cho một gói; với --scope all thì chạy toàn bộ để không lọc nhầm.
const vitest = (fallback) => (tests.length > 0 && scope !== 'all' ? `npx vitest run ${quote(tests)}` : fallback);

/** backend.exe của app desktop (US-25) thiếu, hoặc cũ hơn một file trong backend/app, backend/grammar, sidecar.py, uv.lock, build_sidecar.py. */
function sidecarStale() {
  const target = 'desktop/src-tauri/binaries/backend-x86_64-pc-windows-msvc.exe';
  if (!existsSync(target)) return true;
  const built = statSync(target).mtimeMs;
  const newer = (path) => {
    const st = statSync(path);
    if (!st.isDirectory()) return st.mtimeMs > built;
    return readdirSync(path).some((name) => name !== '__pycache__' && newer(join(path, name)));
  };
  return ['backend/app', 'backend/grammar', 'backend/sidecar.py', 'backend/uv.lock', 'backend/scripts/build_sidecar.py'].some((p) => existsSync(p) && newer(p));
}

const steps = [];
const add = (area, name, cwd, cmd) => steps.push({ area, name, cwd, cmd });
const skip = (area, name, reason) => steps.push({ area, name, skip: reason });

if (want('core')) {
  if (existsSync('packages/core/package.json')) {
    // typecheck = src without DOM/Node types (purity) + tests with Node types (packages/core/package.json).
    add('core', 'typecheck', 'packages/core', 'npm run typecheck');
    add('core', 'test', 'packages/core', vitest('npm test'));
  } else if (scope === 'core') {
    skip('core', 'all', 'packages/core chưa tồn tại (làm US-20 trước)');
  }
}
if (want('extension') && existsSync('extension/package.json')) {
  add('extension', 'typecheck', 'extension', 'npx tsc --noEmit');
  add('extension', 'test', 'extension', vitest('npm test'));
  if (!has('no-build')) add('extension', 'build', 'extension', 'npm run build');
  if (has('firefox')) add('extension', 'build:firefox', 'extension', 'npm run build:firefox');
  // Bước build ở trên đã tạo .output/chrome-mv3 (hoặc --no-build: dùng bản có sẵn), nên không build lại.
  if (e2e) add('extension', 'e2e', 'extension', `npm run e2e:nobuild${e2eFiles.length ? ` -- ${quote(e2eFiles)}` : ''}`);
}
if (want('desktop') && existsSync('desktop/package.json')) {
  add('desktop', 'typecheck', 'desktop', 'npm run typecheck');
  add('desktop', 'test', 'desktop', vitest('npm test'));
  if (!has('no-build')) {
    // US-26: the reading web app (frontend/, installed on its own) goes into public/reader/ first.
    add('desktop', 'build:reader', 'desktop', 'npm run build:reader');
    add('desktop', 'build', 'desktop', 'npx vite build');
  }
  // --tauri: test Rust (src-tauri/src) rồi build Rust + bộ cài .msi/.exe (chậm; cần Rust và VS Build Tools, desktop/README.md).
  if (has('tauri')) {
    // US-25: backend.exe (externalBin) phải có trước cargo/tauri build; build lại (~5 phút) khi thiếu
    // hoặc cũ hơn mã nguồn backend.
    if (sidecarStale()) add('desktop', 'sidecar-build', 'backend', 'uv run --system-certs python scripts/build_sidecar.py');
    add('desktop', 'rust-test', 'desktop/src-tauri', 'cargo test --lib');
    add('desktop', 'tauri-build', 'desktop', 'npm run tauri build');
  }
}
if (want('frontend') && existsSync('frontend/package.json')) {
  add('frontend', 'test', 'frontend', vitest('npm test'));
  if (!has('no-build')) add('frontend', 'build', 'frontend', 'npm run build');
}
if (want('backend') && existsSync('backend')) {
  const uv = spawnSync('uv', ['--version'], { shell: true, encoding: 'utf8' });
  // --system-certs: mạng công ty kiểm tra HTTPS làm `uv run` lỗi UnknownIssuer khi tự sync (docs/agent/lessons.md).
  if (uv.status === 0) add('backend', 'pytest', 'backend', 'uv run --system-certs pytest');
  else skip('backend', 'pytest', 'không tìm thấy `uv` (cài uv/Python để chạy pytest)');
}

if (steps.length === 0) {
  console.error('Không có bước nào để chạy (kiểm tra --scope và thư mục repo).');
  process.exit(2);
}

mkdirSync('.verify-logs', { recursive: true });

// rustup thêm ~/.cargo/bin vào PATH của người dùng, nhưng terminal mở trước lúc cài (VS Code) chưa có.
const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
const cargoBin = join(homedir(), '.cargo', 'bin');
const cargoPath = existsSync(cargoBin) ? { [pathKey]: `${cargoBin}${delimiter}${process.env[pathKey] ?? ''}` } : {};
const results = [];
let failed = false;

const note = (out) => {
  const v = out.match(/Tests\s+(?:\d+ failed \| )?(\d+) passed(?: \((\d+)\))?/);
  if (v) return `${v[1]} test qua`;
  // node:test: "ℹ pass 5" (reporter spec, mặc định ở TTY và Node 24) hoặc "# pass 5" (TAP).
  const nodeTest = out.match(/^(?:#|ℹ) pass (\d+)/m);
  if (nodeTest) {
    const skipped = out.match(/^(?:#|ℹ) skipped (\d+)/m)?.[1];
    return `${nodeTest[1]} kịch bản qua${skipped && skipped !== '0' ? `, ${skipped} SKIP` : ''}`;
  }
  const p = out.match(/(\d+) passed/);
  if (p) return `${p[1]} passed`;
  return '';
};

for (const s of steps) {
  const label = `${s.area}/${s.name}`;
  if (s.skip) {
    results.push({ label, status: 'SKIP', ms: 0, note: s.skip });
    continue;
  }
  if (failed && !has('keep-going')) {
    results.push({ label, status: 'NOT RUN', ms: 0, note: 'dừng sau bước lỗi trước đó' });
    continue;
  }
  process.stdout.write(`> ${label}: ${s.cmd}\n`);
  const t0 = Date.now();
  const r = spawnSync(s.cmd, {
    cwd: s.cwd,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    // CI=true like GitHub Actions: the Tauri CLI reads CI as its --ci flag and rejects "1".
    env: { ...process.env, ...cargoPath, CI: 'true', FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  const ms = Date.now() - t0;
  // Bỏ mã màu ANSI (vitest vẫn in màu dù FORCE_COLOR=0) để log dễ đọc và đếm test đúng.
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.replace(/\x1b\[[0-9;]*m/g, '');
  writeFileSync(join('.verify-logs', `${s.area}-${s.name.replace(/[^\w-]/g, '_')}.log`), out);
  if (r.status === 0) {
    results.push({ label, status: 'PASS', ms, note: note(out) });
  } else {
    failed = true;
    results.push({ label, status: 'FAIL', ms, note: `exit ${r.status}` });
    console.log(out.split('\n').slice(-25).join('\n'));
  }
}

console.log('\n=== KẾT QUẢ ===');
for (const r of results) {
  const secs = r.ms ? `${(r.ms / 1000).toFixed(1)}s` : '-';
  console.log(`${r.status.padEnd(8)} ${r.label.padEnd(26)} ${secs.padStart(7)}  ${r.note}`);
}
if (tests.length > 0 && scope === 'all') console.log('\n(--tests bị bỏ qua với --scope all: đã chạy toàn bộ test.)');
console.log('\nLưu ý: SKIP và NOT RUN không phải PASS. Log đầy đủ: .verify-logs/');
process.exit(failed ? 1 : 0);
