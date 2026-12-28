#!/usr/bin/env bash
# 把 src/ 下的 CSS、JS 内联进模板，产出单文件 dist/index.html
set -euo pipefail
cd "$(dirname "$0")"
python3 - <<'PY'
import pathlib
root = pathlib.Path('.')
tpl = (root/'src/index.html').read_text(encoding='utf-8')
css = (root/'src/style.css').read_text(encoding='utf-8')
js  = (root/'src/app.js').read_text(encoding='utf-8')
out = tpl.replace('__CSS__', css, 1).replace('__JS__', js, 1)
# 两份产物内容必须完全一致：dist/index.html 是发给用户的单文件，
# server/web/index.html 是 go:embed 进桌面启动器的那份。以前靠手拷，容易忘记同步。
for target in (root/'dist/index.html', root/'server/web/index.html'):
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(out, encoding='utf-8')
    print('已生成', target, f'{len(out.encode())/1024:.1f} KB')
PY
