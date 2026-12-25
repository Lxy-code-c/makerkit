#!/usr/bin/env bash
# 组装 macOS .app（一个包同时兼容 Apple 芯片与 Intel：入口是脚本，按 uname -m 选二进制）
set -euo pipefail
cd "$(dirname "$0")"

APP="dist/macOS/制作工具包.app"
BIN_DIST="dist/darwin"

rm -rf "dist/macOS"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources/bin"

# ---- 入口脚本（.app 的可执行文件可以是一个 shell 脚本） ----
cat > "$APP/Contents/MacOS/MakerKit" <<'SH'
#!/bin/sh
# 制作工具包 MakerKit · macOS 启动入口
set -e
DIR="$(cd "$(dirname "$0")/../Resources" && pwd)"
if [ "$(uname -m)" = "arm64" ]; then
  BIN="$DIR/bin/makerkit-darwin-arm64"
else
  BIN="$DIR/bin/makerkit-darwin-amd64"
fi
chmod +x "$BIN" 2>/dev/null || true
exec "$BIN" "$@"
SH
chmod +x "$APP/Contents/MacOS/MakerKit"

cp "$BIN_DIST/makerkit-darwin-arm64" "$BIN_DIST/makerkit-darwin-amd64" "$APP/Contents/Resources/bin/"
chmod +x "$APP/Contents/Resources/bin/"*
cp assets/icon.icns "$APP/Contents/Resources/icon.icns"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>制作工具包</string>
  <key>CFBundleDisplayName</key><string>制作工具包</string>
  <key>CFBundleIdentifier</key><string>com.makerkit.app</string>
  <key>CFBundleExecutable</key><string>MakerKit</string>
  <key>CFBundleIconFile</key><string>icon.icns</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleSignature</key><string>????</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>CFBundleVersion</key><string>1.0.0</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>LSUIElement</key><false/>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSRequiresAquaSystemAppearance</key><false/>
</dict>
</plist>
PLIST

# 去掉扩展属性，避免带出 Linux 的杂项
find "dist/macOS" -name '._*' -delete 2>/dev/null || true

cd dist/macOS
zip -qry ../制作工具包-macOS.zip "制作工具包.app"
cd - >/dev/null
ls -lh "dist/制作工具包-macOS.zip"
echo "结构检查："
find "$APP" -type f | sed 's|dist/macOS/||' | sort
