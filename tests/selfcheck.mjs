// MakerKit 自检：不依赖任何第三方包，直接 `node tests/selfcheck.mjs` 跑。
// 重点盯两类「生成脚本」的转义，以及两份单文件产物是否同步。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const appJS = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}

// 从源码里抽出转义函数，保证测的就是真正打包进页面的那份实现
function grab(name) {
  const i = appJS.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('源码里找不到 ' + name);
  const j = appJS.indexOf('{', i);
  let depth = 0;
  for (let k = j; k < appJS.length; k++) {
    if (appJS[k] === '{') depth++;
    else if (appJS[k] === '}' && --depth === 0) return appJS.slice(i, k + 1);
  }
  throw new Error(name + ' 括号不配对');
}
const { shq, batq } = new Function(grab('shq') + '\n' + grab('batq') + '\nreturn { shq, batq };')();

console.log('1) shell 文件名转义（真的丢给 bash 跑一遍）');
const evil = [
  '$(touch pwned).txt',
  '`touch pwned2`.txt',
  "a'b.txt",
  'a b.txt',
  '$HOME.txt',
  '-rf',
  'a;touch pwned3.txt',
  'a|b.txt',
];
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'mk-selfcheck-'));
for (const n of evil) fs.writeFileSync(path.join(tmp, n), '');
const script = '#!/usr/bin/env bash\nset -u\ncd "$(dirname "$0")"\n' +
  evil.map((n) => 'mv -- ' + shq(n) + ' ' + shq('X_' + n)).join('\n') + '\n';
fs.writeFileSync(path.join(tmp, 'rename.sh'), script);
let runErr = '';
try {
  execFileSync('bash', ['rename.sh'], { cwd: tmp, stdio: 'pipe' });
} catch (e) { runErr = String(e.stderr || e.message); }
ok('脚本能跑通', !runErr, runErr);
for (const n of evil) ok('已改名：' + n, fs.existsSync(path.join(tmp, 'X_' + n)));
for (const bad of ['pwned', 'pwned2', 'pwned3']) ok('未被执行：' + bad, !fs.existsSync(path.join(tmp, bad)));

console.log('1b) ISO 构建脚本里的路径引用');
ok('SRC 用 shq()', appJS.includes("lines.push('SRC=' + shq(src))"));
ok('OUT 用 shq()', appJS.includes("lines.push('OUT=' + shq(out))"));
ok('VOL 用 shq()', appJS.includes("lines.push('VOL=' + shq(vol))"));
ok('不再用双引号拼 SRC', !appJS.includes("lines.push('SRC=\"' +"));
// 真跑一遍赋值段，确认 $(...) / 反引号不会被求值
const isoDir = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'mk-iso-'));
const isoSh = 'SRC=' + shq(isoDir + '/$(touch pwned)/x y') + '\n' +
  'OUT=' + shq(isoDir + '/out$(touch pwned2).iso') + '\n' +
  'VOL=' + shq('A`touch pwned3`B') + '\n';
fs.writeFileSync(path.join(isoDir, 'q.sh'), isoSh + 'printf %s "$SRC"\n', { mode: 0o700 });
let isoOut = '';
try { isoOut = execFileSync('bash', ['q.sh'], { cwd: isoDir, stdio: 'pipe' }).toString(); } catch (e) { isoOut = 'ERR ' + e.message; }
ok('SRC 原样保留', isoOut.trim() === isoDir + '/$(touch pwned)/x y', isoOut.trim());
for (const bad of ['pwned', 'pwned2', 'pwned3']) ok('ISO 段未执行：' + bad, !fs.existsSync(path.join(isoDir, bad)));

console.log('2) batch 文件名转义');
ok('% 变成 %%', batq('100%.txt') === '"100%%.txt"', batq('100%.txt'));
ok('普通名字不变', batq('a b.txt') === '"a b.txt"');

console.log('3) 生成的脚本里不许再出现 JSON.stringify 拼文件名');
ok('src/app.js 未用 JSON.stringify 拼 mv', !/mv -- ' \+ JSON\.stringify/.test(appJS));
ok('导出脚本用 shq()', appJS.includes("'mv -- ' + shq(p.from)"));
ok('bat 用 batq()', appJS.includes("'ren ' + batq(p.from)"));

console.log('4) 两份单文件产物一致');
const tpl = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
// 用函数返回值替换：replace 的替换串里 $& / $' 是特殊语法，会把内容搞坏
const built = tpl.replace('__CSS__', () => css).replace('__JS__', () => appJS);
for (const rel of ['server/web/index.html', 'dist/index.html']) {
  const p = path.join(root, rel);
  const same = fs.existsSync(p) && fs.readFileSync(p, 'utf8') === built;
  ok(rel + ' 与源码同步', same, same ? '' : '内容不一致或文件不存在，先跑 ./build-web.sh');
}

console.log('5) 版本号三处一致');
const ver = (appJS.match(/var VERSION = '([\d.]+)'/) || [])[1];
const goVer = (fs.readFileSync(path.join(root, 'server/main.go'), 'utf8').match(/const appVersion = "([\d.]+)"/) || [])[1];
ok('app.js 与 server/main.go 版本相同', ver && ver === goVer, ver + ' vs ' + goVer);
ok('内嵌页里带的是同一版本', fs.readFileSync(path.join(root, 'server/web/index.html'), 'utf8').includes("var VERSION = '" + ver + "'"));

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
