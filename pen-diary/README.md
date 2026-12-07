# 拾日 · Quiet Diary

Windows 离线个人日记。开发进度见 `PROGRESS.md`；未完成阶段不表示已交付。

## 开发

需要 Node.js 22 或更高版本、pnpm 11、Windows x64。

```text
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm test:integration
pnpm build
pnpm dist:win
pnpm test:e2e
pnpm test:all
```

端到端测试的便携验证需要先生成 `release/win-unpacked`。首次安装与打包需要下载工具；发行版运行不需要网络。

`pnpm test:all` 顺序执行类型检查、lint、全部单元/集成测试、构建、Windows 目录打包及全部桌面测试；任何一步失败即停止，不跳过失败测试。Word 实际分页另运行 `./scripts/word-qa.ps1`，测试产物位于 `test-results/word-qa`。

## 数据与备份

发行版数据固定在可执行文件旁的 `data` 目录，开发模式使用 `dev-data`。请解压至有写权限的个人文件夹，不要直接从 zip 中运行。

备份：关闭应用，再复制整个应用文件夹。

恢复：关闭应用，保留一份当前数据后，将备份的 `data` 目录替换到应用目录，再启动。不要在运行期间替换文件。

无自动云备份或同步。当前为自用未签名构建，不要求关闭 Windows 安全功能。
