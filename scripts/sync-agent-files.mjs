#!/usr/bin/env node
// Chép workflows -> .claude/commands và skills -> .claude/skills để Claude Code dùng chung nguồn với Antigravity.
// Nguồn là .agents/; bản trong .claude/ là bản sao, không sửa tay.
// Dùng: node scripts/sync-agent-files.mjs [--check] [--force]
//   (mặc định)  chép file mới hoặc đã đổi; bỏ qua (kèm cảnh báo) file trong .claude/ mới hơn nguồn
//   --check     chỉ báo chỗ lệch, không ghi; lệch thì exit 1
//   --force     ghi đè cả file trong .claude/ mới hơn nguồn
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const force = process.argv.includes('--force');
const check = process.argv.includes('--check');
const out = [];
let drift = 0;

const walk = (dir) =>
  readdirSync(dir).flatMap((x) => {
    const p = join(dir, x);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const sync = (from, to) => {
  const label = relative('.', to).replace(/\\/g, '/');
  if (existsSync(to) && readFileSync(from).equals(readFileSync(to))) return;
  drift++;
  const exists = existsSync(to);
  const newer = exists && statSync(to).mtimeMs > statSync(from).mtimeMs;
  if (check) {
    out.push(`${exists ? 'LỆCH ' : 'THIẾU'}          ${label}${newer ? ' (bản .claude/ mới hơn nguồn)' : ''}`);
    return;
  }
  if (newer && !force) {
    out.push(`BỎ QUA (mới hơn) ${label}: bản .claude/ đã bị sửa tay; chép thay đổi về ${relative('.', from).replace(/\\/g, '/')} hoặc chạy lại với --force`);
    return;
  }
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  out.push(`${exists ? 'CẬP NHẬT' : 'SAO CHÉP'}         ${label}`);
};

const wf = '.agents/workflows';
if (existsSync(wf)) {
  for (const f of readdirSync(wf).filter((x) => x.endsWith('.md'))) sync(join(wf, f), join('.claude/commands', f));
}
const sk = '.agents/skills';
if (existsSync(sk)) {
  for (const f of walk(sk)) sync(f, join('.claude/skills', relative(sk, f)));
}

console.log(out.join('\n') || 'Đã đồng bộ, không có gì thay đổi.');
if (check) process.exit(drift > 0 ? 1 : 0);
