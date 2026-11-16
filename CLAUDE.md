@AGENTS.md

## Dành riêng cho Claude Code
- Quy tắc chung nằm trong `AGENTS.md` (nạp ở dòng trên); file này chỉ ghi phần riêng của Claude Code.
- Lệnh slash và skill gốc nằm ở `.agents/workflows/` và `.agents/skills/`. Sửa ở đó rồi chạy `node scripts/sync-agent-files.mjs` để chép sang `.claude/commands/` và `.claude/skills/`. Không sửa thẳng bản trong `.claude/`: lần đồng bộ sau sẽ ghi đè (script cảnh báo và bỏ qua nếu bản `.claude/` mới hơn bản gốc; `--check` để xem chỗ lệch).
- Dùng plan mode cho thay đổi đụng hơn 5 file hoặc đụng bất biến (cùng ngưỡng với `AGENTS.md`).
- Review chạy ở phiên mới, tách khỏi phiên viết code.
