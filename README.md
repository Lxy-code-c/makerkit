# 制作工具包 MakerKit

**在线直接用：<https://lxy-code-c.github.io/makerkit/>**（也可以直接下载单文件 `index.html` 离线打开）
成品下载：<https://github.com/Lxy-code-c/makerkit/releases>

把常用的「校验 / 打包 / 镜像 / 文档 / 十六进制」几类小工具合成一个自研小工具。
**同一份单文件 HTML**，网页、Windows、macOS 三端功能完全一致，全部离线运行、零第三方依赖、不联网、不上传任何文件。

## 功能

| 模块 | 说明 |
| --- | --- |
| 校验台 | 批量 SHA-256 / SHA-1 / MD5，导出标准 `SHA256SUMS`，粘贴校验值自动核对 |
| 压缩打包 | 拖文件与整个文件夹递归打 zip；拆开现成 zip 挑单个导出 |
| 镜像流水线 | 先核对解开的 ISO 目录（12 项必需文件、缺项标红拦截生成），再生成 `mksquashfs + xorriso` 构建脚本（amd64 双引导 / arm64 仅 UEFI） |
| 文本对比 | 逐行 diff + 增删统计 + 相似度 |
| Markdown | 实时预览，导出独立 HTML |
| 编码工具箱 | JSON 格式化/排序/转 Go 结构体、Base64、URL、实体、时间戳、行处理 |
| 十六进制 | 看字节、跳偏移、搜魔数 |
| 批量改名 | 规则预览后导出 `.bat` / `.sh` |
| 图吧工具台 | 硬件档案、屏幕坏点、键鼠自检、整机跑分、存储测速、稳定性拷机 |

另含**本机记忆**：最近 10 次任务、用过的镜像目录与输出路径存在 localStorage，可一键回放与回填。

## 目录

```
src/           前端源码（模板 + CSS + JS，分开写，构建时内联成单文件）
build-web.sh   内联打包 → dist/index.html
server/        Go 启动器：内嵌 HTML，起 127.0.0.1 回环服务，调系统浏览器开应用窗口
build-mac.sh   组装 macOS .app（脚本入口 + 双架构二进制 + icns）并打 zip
.github/workflows/macos-dmg.yml  在真正的 macOS 上产出 .dmg
```

## 构建

```bash
./build-web.sh
cd server
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath \
  -ldflags "-s -w -H=windowsgui" -o ../dist/MakerKit-Windows-x64.exe .
cd .. && ./build-mac.sh          # 需要先在 dist/darwin 放好 darwin/arm64 与 darwin/amd64 二进制
```

## 分发说明

- Windows 版是 GUI 子系统（双击不弹黑窗），带图标；用完点界面左下角「退出」才真正关闭进程。
- macOS 版是未签名 `.app`，首次打开需 **Control-点图标 → 打开**。
- `.dmg` 需要 macOS 的 `hdiutil`，在 Linux 上产不出可挂载的 UDIF 映像，因此由 GitHub Actions 的 macOS runner 生成（Actions → 制作 macOS dmg → Run workflow，产物在 Artifacts）。
- Release 里的成品命名统一用 `MakerKit-*`，避免部分平台对中文附件名处理不一致。

## 更新记录

- **1.3.2（2026-12-29）**：镜像流水线生成的 `build-iso.sh` 里 `SRC`/`OUT`/`VOL` 也改用单引号引用——原来用双引号，
  目录名里带 `$(...)` 会在执行脚本时被求值（和 1.3.1 的改名脚本同一个坑）。
- **1.3.1（2026-12-29）安全修复**：批量改名导出的 `rename.sh` 以前用 JSON 双引号包文件名，文件名里带 `$(...)` 或反引号会被 shell 当命令执行（把别人给的压缩包解开后导出脚本、再执行，就能在本机跑任意命令）。改为 POSIX 单引号转义；`.bat` 同步把 `%` 写成 `%%` 并关掉延迟展开，避免文件名被当变量展开。`build-web.sh` 现在同时产出 `server/web/index.html`，不再靠手拷。跑分「历史最佳」也统一走 `esc`。

## 限制

- 加密 zip 不支持解密；zip 字段为 32 位，单文件或总量超 4 GB 请用系统工具。
