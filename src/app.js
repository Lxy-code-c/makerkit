/* ============================================================
   制作工具包 MakerKit · 前端逻辑
   零依赖、零网络：所有计算都在本地完成
   ============================================================ */
(function () {
  'use strict';

  var VERSION = '1.2.0';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var state = { hash: [], zip: [], unzip: null, rename: [], hexFile: null, hexOffset: 0 };

  /* ---------------- 通用小工具 ---------------- */
  function fmtSize(n) {
    if (n === 0 || n == null) return '0 B';
    if (n < 1024) return n + ' B';
    var u = ['KB', 'MB', 'GB', 'TB'], i = -1;
    do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
    return n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2) + ' ' + u[i];
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function copyText(t, btn) {
    var done = function () { flash(btn, '已复制'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(done, function () { legacyCopy(t); done(); });
    } else { legacyCopy(t); done(); }
  }
  function legacyCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    ta.remove();
  }
  function flash(btn, txt) {
    if (!btn) return;
    var old = btn.textContent;
    btn.textContent = txt; btn.disabled = true;
    setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 1200);
  }
  function tag(el, txt, cls) {
    if (!el) return;
    el.hidden = false; el.textContent = txt;
    el.className = 'tag' + (cls ? ' ' + cls : '');
  }

  /* ---------------- CRC32 ---------------- */
  var CRC_TABLE = (function () {
    var t = new Int32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }
    return t;
  })();
  function crc32(u8) {
    var c = -1;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }

  /* ---------------- MD5（纯 JS，字节级） ---------------- */
  function md5(bytes) {
    function add(a, b) { return (a + b) & 0xFFFFFFFF; }
    function rol(x, n) { return (x << n) | (x >>> (32 - n)); }
    function cmn(q, a, b, x, s, t) { return add(rol(add(add(a, q), add(x, t)), s), b); }
    var len = bytes.length;
    var nblk = ((len + 8) >> 6) + 1;
    var blks = new Int32Array(nblk * 16);
    for (var i = 0; i < len; i++) blks[i >> 2] |= bytes[i] << ((i % 4) * 8);
    blks[len >> 2] |= 0x80 << ((len % 4) * 8);
    blks[nblk * 16 - 2] = (len * 8) % 0x100000000;
    blks[nblk * 16 - 1] = Math.floor(len / 536870912);
    var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (var k = 0; k < blks.length; k += 16) {
      var oa = a, ob = b, oc = c, od = d;
      a = cmn((b & c) | (~b & d), a, b, blks[k], 7, -680876936);
      d = cmn((a & b) | (~a & c), d, a, blks[k + 1], 12, -389564586);
      c = cmn((d & a) | (~d & b), c, d, blks[k + 2], 17, 606105819);
      b = cmn((c & d) | (~c & a), b, c, blks[k + 3], 22, -1044525330);
      a = cmn((b & c) | (~b & d), a, b, blks[k + 4], 7, -176418897);
      d = cmn((a & b) | (~a & c), d, a, blks[k + 5], 12, 1200080426);
      c = cmn((d & a) | (~d & b), c, d, blks[k + 6], 17, -1473231341);
      b = cmn((c & d) | (~c & a), b, c, blks[k + 7], 22, -45705983);
      a = cmn((b & c) | (~b & d), a, b, blks[k + 8], 7, 1770035416);
      d = cmn((a & b) | (~a & c), d, a, blks[k + 9], 12, -1958414417);
      c = cmn((d & a) | (~d & b), c, d, blks[k + 10], 17, -42063);
      b = cmn((c & d) | (~c & a), b, c, blks[k + 11], 22, -1990404162);
      a = cmn((b & c) | (~b & d), a, b, blks[k + 12], 7, 1804603682);
      d = cmn((a & b) | (~a & c), d, a, blks[k + 13], 12, -40341101);
      c = cmn((d & a) | (~d & b), c, d, blks[k + 14], 17, -1502002290);
      b = cmn((c & d) | (~c & a), b, c, blks[k + 15], 22, 1236535329);
      a = cmn((b & d) | (c & ~d), a, b, blks[k + 1], 5, -165796510);
      d = cmn((a & c) | (b & ~c), d, a, blks[k + 6], 9, -1069501632);
      c = cmn((d & b) | (a & ~b), c, d, blks[k + 11], 14, 643717713);
      b = cmn((c & a) | (d & ~a), b, c, blks[k], 20, -373897302);
      a = cmn((b & d) | (c & ~d), a, b, blks[k + 5], 5, -701558691);
      d = cmn((a & c) | (b & ~c), d, a, blks[k + 10], 9, 38016083);
      c = cmn((d & b) | (a & ~b), c, d, blks[k + 15], 14, -660478335);
      b = cmn((c & a) | (d & ~a), b, c, blks[k + 4], 20, -405537848);
      a = cmn((b & d) | (c & ~d), a, b, blks[k + 9], 5, 568446438);
      d = cmn((a & c) | (b & ~c), d, a, blks[k + 14], 9, -1019803690);
      c = cmn((d & b) | (a & ~b), c, d, blks[k + 3], 14, -187363961);
      b = cmn((c & a) | (d & ~a), b, c, blks[k + 8], 20, 1163531501);
      a = cmn((b & d) | (c & ~d), a, b, blks[k + 13], 5, -1444681467);
      d = cmn((a & c) | (b & ~c), d, a, blks[k + 2], 9, -51403784);
      c = cmn((d & b) | (a & ~b), c, d, blks[k + 7], 14, 1735328473);
      b = cmn((c & a) | (d & ~a), b, c, blks[k + 12], 20, -1926607734);
      a = cmn(b ^ c ^ d, a, b, blks[k + 5], 4, -378558);
      d = cmn(a ^ b ^ c, d, a, blks[k + 8], 11, -2022574463);
      c = cmn(d ^ a ^ b, c, d, blks[k + 11], 16, 1839030562);
      b = cmn(c ^ d ^ a, b, c, blks[k + 14], 23, -35309556);
      a = cmn(b ^ c ^ d, a, b, blks[k + 1], 4, -1530992060);
      d = cmn(a ^ b ^ c, d, a, blks[k + 4], 11, 1272893353);
      c = cmn(d ^ a ^ b, c, d, blks[k + 7], 16, -155497632);
      b = cmn(c ^ d ^ a, b, c, blks[k + 10], 23, -1094730640);
      a = cmn(b ^ c ^ d, a, b, blks[k + 13], 4, 681279174);
      d = cmn(a ^ b ^ c, d, a, blks[k], 11, -358537222);
      c = cmn(d ^ a ^ b, c, d, blks[k + 3], 16, -722521979);
      b = cmn(c ^ d ^ a, b, c, blks[k + 6], 23, 76029189);
      a = cmn(b ^ c ^ d, a, b, blks[k + 9], 4, -640364487);
      d = cmn(a ^ b ^ c, d, a, blks[k + 12], 11, -421815835);
      c = cmn(d ^ a ^ b, c, d, blks[k + 15], 16, 530742520);
      b = cmn(c ^ d ^ a, b, c, blks[k + 2], 23, -995338651);
      a = cmn(c ^ (b | ~d), a, b, blks[k], 6, -198630844);
      d = cmn(b ^ (a | ~c), d, a, blks[k + 7], 10, 1126891415);
      c = cmn(a ^ (d | ~b), c, d, blks[k + 14], 15, -1416354905);
      b = cmn(d ^ (c | ~a), b, c, blks[k + 5], 21, -57434055);
      a = cmn(c ^ (b | ~d), a, b, blks[k + 12], 6, 1700485571);
      d = cmn(b ^ (a | ~c), d, a, blks[k + 3], 10, -1894986606);
      c = cmn(a ^ (d | ~b), c, d, blks[k + 10], 15, -1051523);
      b = cmn(d ^ (c | ~a), b, c, blks[k + 1], 21, -2054922799);
      a = cmn(c ^ (b | ~d), a, b, blks[k + 8], 6, 1873313359);
      d = cmn(b ^ (a | ~c), d, a, blks[k + 15], 10, -30611744);
      c = cmn(a ^ (d | ~b), c, d, blks[k + 6], 15, -1560198380);
      b = cmn(d ^ (c | ~a), b, c, blks[k + 13], 21, 1309151649);
      a = cmn(c ^ (b | ~d), a, b, blks[k + 4], 6, -145523070);
      d = cmn(b ^ (a | ~c), d, a, blks[k + 11], 10, -1120210379);
      c = cmn(a ^ (d | ~b), c, d, blks[k + 2], 15, 718787259);
      b = cmn(d ^ (c | ~a), b, c, blks[k + 9], 21, -343485551);
      a = add(a, oa); b = add(b, ob); c = add(c, oc); d = add(d, od);
    }
    return [a, b, c, d].map(function (x) {
      var s = '';
      for (var i = 0; i < 4; i++) s += ('0' + ((x >>> (i * 8)) & 0xFF).toString(16)).slice(-2);
      return s;
    }).join('');
  }

  /* ---------------- SHA-256（纯 JS 兜底） ---------------- */
  var K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256js(bytes) {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = bytes.length, nblk = ((l + 9 + 63) >> 6);
    var buf = new Uint8Array(nblk * 64);
    buf.set(bytes); buf[l] = 0x80;
    var bits = l * 8;
    var dv = new DataView(buf.buffer);
    dv.setUint32(nblk * 64 - 4, bits % 0x100000000);
    dv.setUint32(nblk * 64 - 8, Math.floor(bits / 0x100000000));
    var w = new Int32Array(64);
    for (var b = 0; b < nblk; b++) {
      for (var i = 0; i < 16; i++) w[i] = dv.getInt32(b * 64 + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = (w[i - 15] >>> 7 | w[i - 15] << 25) ^ (w[i - 15] >>> 18 | w[i - 15] << 14) ^ (w[i - 15] >>> 3);
        var s1 = (w[i - 2] >>> 17 | w[i - 2] << 15) ^ (w[i - 2] >>> 19 | w[i - 2] << 13) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K256[i] + w[i]) | 0;
        var S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
        var maj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + bb) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    return h.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  async function sha256(bytes) {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      try {
        var d = await crypto.subtle.digest('SHA-256', bytes);
        return Array.prototype.map.call(new Uint8Array(d), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      } catch (e) { }
    }
    return sha256js(bytes);
  }
  async function sha1(bytes) {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      try {
        var d = await crypto.subtle.digest('SHA-1', bytes);
        return Array.prototype.map.call(new Uint8Array(d), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      } catch (e) { }
    }
    return '';
  }

  /* ---------------- deflate / inflate（浏览器原生） ---------------- */
  var canDeflate = typeof CompressionStream !== 'undefined';
  var canInflate = typeof DecompressionStream !== 'undefined';
  async function deflateRaw(u8) {
    var s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function inflateRaw(u8) {
    var s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  /* ---------------- 本机记忆：最近任务 + 常用路径 ---------------- */
  var MEM_KEY = 'mk-mem-v1';
  var mem = (function () {
    try { return JSON.parse(localStorage.getItem(MEM_KEY)) || {}; } catch (e) { return {}; }
  })();
  mem.runs = Array.isArray(mem.runs) ? mem.runs : [];
  mem.paths = mem.paths || { isoSrc: [], isoOut: [] };
  function saveMem() {
    try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch (e) { }
  }
  function relWhen(ts) {
    var d = Date.now() - ts;
    if (d < 60e3) return '刚刚';
    if (d < 3600e3) return Math.round(d / 60e3) + ' 分钟前';
    if (d < 86400e3) return Math.round(d / 3600e3) + ' 小时前';
    var dt = new Date(ts);
    return (dt.getMonth() + 1) + '月' + dt.getDate() + '日';
  }
  function recordRun(rec) {
    rec.at = Date.now();
    mem.runs.unshift(rec);
    mem.runs = mem.runs.slice(0, 10);
    saveMem();
    if (typeof renderRecent === 'function') renderRecent();
  }
  var RUN_ICON = { hash: '#', zip: '▤', iso: '◉', diff: '⇄', md: 'M', codec: '{ }', hex: '0x', rename: '↻' };
  function renderRecent() {
    var box = $('#recentList');
    if (!box) return;
    if (!mem.runs.length) {
      box.innerHTML = '<div class="empty">还没有记录，随便用一下某个工具就会出现。</div>';
      return;
    }
    box.innerHTML = mem.runs.map(function (r, i) {
      return '<button class="rundo" data-run="' + i + '">' +
        '<span class="ico">' + (RUN_ICON[r.mod] || '·') + '</span>' +
        '<span class="txt"><b>' + esc(r.title) + '</b>' +
        (r.detail ? '<small>' + esc(r.detail) + '</small>' : '') + '</span>' +
        '<span class="when">' + relWhen(r.at) + '</span></button>';
    }).join('');
    $$('[data-run]', box).forEach(function (b) {
      b.addEventListener('click', function () { replayRun(mem.runs[+b.dataset.run]); });
    });
  }
  function replayRun(r) {
    if (!r) return;
    if (r.mod === 'iso' && r.params) {
      ['isoSrc', 'isoOut', 'isoVol', 'isoArch', 'isoBoot', 'isoComp', 'isoExtra', 'isoStyle'].forEach(function (k) {
        if (r.params[k] != null) $('#' + k).value = r.params[k];
      });
      go('iso');
      genIso();
      return;
    }
    if (r.mod === 'zip' && r.params && r.params.zipName) {
      $('#zipName').value = r.params.zipName;
      go('zip');
      return;
    }
    go(r.mod);
  }
  function savePath(kind, val) {
    val = (val || '').trim();
    if (!val) return;
    var arr = mem.paths[kind] || (mem.paths[kind] = []);
    var idx = arr.indexOf(val);
    if (idx >= 0) arr.splice(idx, 1);
    arr.unshift(val);
    mem.paths[kind] = arr.slice(0, 6);
    saveMem(); renderChips();
  }
  function renderChips() {
    var wrap = $('#isoPathChips');
    if (!wrap) return;
    ['isoSrc', 'isoOut'].forEach(function (k) {
      var dl = $(k === 'isoSrc' ? '#dlIsoSrc' : '#dlIsoOut');
      if (dl) dl.innerHTML = (mem.paths[k] || []).map(function (p) { return '<option value="' + esc(p) + '">'; }).join('');
    });
    var src = mem.paths.isoSrc || [], out = mem.paths.isoOut || [];
    if (!src.length && !out.length) {
      wrap.innerHTML = '<span class="hint" style="margin:0">用过的目录和输出路径会记在这里，点一下就填回去。</span>';
      return;
    }
    var chips = src.map(function (p) { return { p: p, k: 'isoSrc', t: '目录' }; })
      .concat(out.map(function (p) { return { p: p, k: 'isoOut', t: '输出' }; }));
    wrap.innerHTML = chips.map(function (c, i) {
      return '<button class="btn mini" data-path="' + i + '">' + c.t + '：' + esc(c.p) + '</button>';
    }).join('');
    $$('[data-path]', wrap).forEach(function (b) {
      b.addEventListener('click', function () {
        var c = chips[+b.dataset.path];
        $('#' + c.k).value = c.p;
        flash(b, '已填入');
      });
    });
  }

  /* ---------------- 路由 ---------------- */
  var PAGES = {
    home: ['总览', '九个常用小工具，离线可用，不上传任何文件。'],
    hash: ['校验台', '批量算 SHA-256 / SHA-1 / MD5，导出 SHA256SUMS，核对官方校验值。'],
    zip: ['压缩打包', '拖文件打 zip，或拆开现成 zip 挑单个导出。'],
    iso: ['镜像流水线', '生成 mksquashfs + xorriso 构建脚本，Ubuntu 场景版 ISO 直接照抄。'],
    diff: ['文本对比', '两份配置或稿子逐行比对，新增删除一眼看清。'],
    md: ['Markdown', '左边写、右边看，一键导出可以单独发布的 HTML。'],
    codec: ['编码工具箱', 'JSON、Base64、URL、实体、时间戳、行处理。'],
    hex: ['十六进制', '看文件字节、查魔数、定位偏移。'],
    rename: ['批量改名', '规则预览后导出 .bat / .sh 脚本，看清楚再执行。'],
    about: ['说明与版本', '它是什么、怎么做的、快捷键。']
  };
  var ORDER = ['home', 'hash', 'zip', 'iso', 'diff', 'md', 'codec', 'hex', 'rename', 'about'];
  function go(name) {
    if (!PAGES[name]) name = 'home';
    $$('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-' + name); });
    $$('.nav').forEach(function (b) { b.classList.toggle('on', b.dataset.go === name); });
    var p = PAGES[name];
    $('#pageTitle').textContent = p[0];
    $('#pageDesc').textContent = p[1];
    if (location.hash !== '#/' + name) history.replaceState(null, '', '#/' + name);
    $('.body').scrollTop = 0;
  }
  function route() { go((location.hash || '#/home').replace('#/', '')); }
  window.addEventListener('hashchange', route);
  $$('.nav').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });

  /* ---------------- 主题 ---------------- */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    $('#themeBtn').textContent = t === 'dark' ? '◑ 浅色' : '◐ 深色';
    try { localStorage.setItem('mk-theme', t); } catch (e) { }
  }
  function initTheme() {
    var t = 'light';
    try { t = localStorage.getItem('mk-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (e) { }
    applyTheme(t);
  }
  $('#themeBtn').addEventListener('click', function () {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  /* ---------------- 运行环境 ---------------- */
  var isDesktop = location.protocol === 'http:' && (location.hostname === '127.0.0.1' || location.hostname === 'localhost');
  function initEnv() {
    var envTxt = '网页版';
    if (isDesktop) {
      var ua0 = navigator.userAgent;
      envTxt = /Mac/.test(ua0) ? 'macOS 桌面版' : /Win/.test(ua0) ? 'Windows 桌面版' : /Linux|X11/.test(ua0) ? 'Linux 桌面版' : '桌面版';
    }
    $('#envTag').textContent = envTxt;
    $('#kpiVer').textContent = 'v' + VERSION;
    $('#kpiEnv').textContent = envTxt;
    var ua = navigator.userAgent;
    var m = ua.match(/(Edg|Chrome|Firefox|Safari)\/([\d.]+)/);
    $('#kpiUA').textContent = m ? m[1] + ' ' + m[2].split('.')[0] : '未知';
    $('#kpiZip').textContent = canDeflate ? 'deflate 可用' : '仅存储模式';
    $('#aboutVer').textContent = $('#aboutVer2').textContent = 'v' + VERSION;
    $('#aboutEnv').textContent = envTxt;
    if (isDesktop) $('#quitBtn').hidden = false;
  }
  $('#quitBtn').addEventListener('click', function () {
    if (!confirm('确定关闭制作工具包？本页面会随之退出。')) return;
    fetch('/api/shutdown', { method: 'POST', headers: { 'X-MakerKit': '1' } }).catch(function () { });
    setTimeout(function () { document.body.innerHTML = '<div style="padding:60px;text-align:center;font-family:sans-serif"><h2>已退出</h2><p>制作工具包已关闭，可以关掉这个标签页了。</p></div>'; }, 300);
  });

  /* ---------------- 校验台 ---------------- */
  var hashWrap = $('#hashTableWrap'), hashTbody = $('#hashTbody');
  function renderHash() {
    var list = state.hash;
    hashWrap.style.display = list.length ? '' : 'none';
    hashTbody.innerHTML = list.map(function (r, i) {
      var h256 = r.sha256 === undefined ? '<span style="color:var(--muted-2)">计算中…</span>' : '<span class="mono">' + esc(r.sha256) + '</span>';
      return '<tr><td>' + esc(r.name) + '</td><td class="mono">' + fmtSize(r.size) + '</td>' +
        '<td>' + h256 + '</td>' +
        '<td class="mono">' + (r.sha1 ? esc(r.sha1) : (r.sha256 === undefined ? '…' : '—')) + '</td>' +
        '<td class="mono">' + (r.md5 ? esc(r.md5) : (r.sha256 === undefined ? '…' : '—')) + '</td>' +
        '<td><button class="btn mini" data-copy="' + i + '">复制</button></td></tr>';
    }).join('');
    $$('[data-copy]', hashTbody).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = state.hash[+b.dataset.copy];
        copyText('SHA256: ' + r.sha256 + '\nSHA1:   ' + r.sha1 + '\nMD5:    ' + r.md5, b);
      });
    });
    var done = list.filter(function (r) { return r.sha256; }).length;
    var total = list.reduce(function (s, r) { return s + r.size; }, 0);
    $('#hashStat').innerHTML = list.length
      ? '<b>已完成 ' + done + ' / ' + list.length + '</b> 个文件，合计 ' + fmtSize(total)
      : '还没有文件。';
    $('#hashBar').style.width = list.length ? (done / list.length * 100) + '%' : '0';
    var ready = done > 0;
    ['#hashCopySums', '#hashSaveSums', '#hashSaveJson'].forEach(function (s) { $(s).disabled = !ready; });
  }
  async function addHashFiles(files) {
    var arr = Array.prototype.slice.call(files);
    arr.forEach(function (f) {
      state.hash.push({ name: f.webkitRelativePath || f.name, size: f.size, file: f });
    });
    renderHash();
    for (var i = 0; i < state.hash.length; i++) {
      var r = state.hash[i];
      if (r.sha256 !== undefined) continue;
      try {
        var buf = new Uint8Array(await r.file.arrayBuffer());
        r.sha256 = await sha256(buf);
        if ($('#hashMore').checked) { r.sha1 = await sha1(buf); r.md5 = md5(buf); }
        else { r.sha1 = r.md5 = ''; }
      } catch (e) { r.sha256 = '读取失败'; }
      renderHash();
      await new Promise(function (res) { setTimeout(res, 0); });
    }
    renderHash();
    var done = state.hash.filter(function (r) { return r.sha256 && r.sha256 !== '读取失败'; });
    if (done.length) {
      var total = done.reduce(function (s, r) { return s + r.size; }, 0);
      recordRun({
        mod: 'hash',
        title: '算完 ' + done.length + ' 个文件的哈希',
        detail: done.slice(0, 2).map(function (r) { return r.name.split('/').pop(); }).join('、') +
          (done.length > 2 ? ' 等 · ' : '· ') + fmtSize(total)
      });
    }
  }
  $('#hashPickFiles').addEventListener('click', function () { $('#hashFileInput').click(); });
  $('#hashPickDir').addEventListener('click', function () { $('#hashDirInput').click(); });
  $('#hashFileInput').addEventListener('change', function (e) { addHashFiles(e.target.files); e.target.value = ''; });
  $('#hashDirInput').addEventListener('change', function (e) { addHashFiles(e.target.files); e.target.value = ''; });
  $('#hashClear').addEventListener('click', function () { state.hash = []; renderHash(); $('#hashVerifyOut').innerHTML = ''; $('#hashVerifyTag').hidden = true; });
  function sumsText() {
    return state.hash.filter(function (r) { return r.sha256; })
      .map(function (r) { return r.sha256 + '  ' + r.name; }).join('\n') + '\n';
  }
  $('#hashCopySums').addEventListener('click', function () { copyText(sumsText(), this); });
  $('#hashSaveSums').addEventListener('click', function () {
    download(new Blob([sumsText()], { type: 'text/plain' }), 'SHA256SUMS.txt');
  });
  $('#hashSaveJson').addEventListener('click', function () {
    var data = {
      tool: 'MakerKit', version: VERSION, time: new Date().toISOString(),
      files: state.hash.filter(function (r) { return r.sha256; }).map(function (r) {
        return { name: r.name, size: r.size, sha256: r.sha256, sha1: r.sha1, md5: r.md5 };
      })
    };
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), '校验报告.json');
  });
  $('#hashVerify').addEventListener('click', function () {
    var lines = $('#hashExpect').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var expect = [];
    lines.forEach(function (ln) {
      var t = ln.split(/\s+/);
      var h = t[0].replace(/^\*/, '');
      if (!/^[0-9a-fA-F]{32,64}$/.test(h)) return;
      expect.push({ hash: h.toLowerCase(), name: t[1] || '' });
    });
    if (!expect.length) { tag($('#hashVerifyTag'), '没识别到有效哈希', 'warn'); $('#hashVerifyOut').innerHTML = ''; return; }
    var got = state.hash.filter(function (r) { return r.sha256; });
    var rows = [], hit = 0;
    expect.forEach(function (e) {
      var len = e.hash.length, field = len === 64 ? 'sha256' : len === 40 ? 'sha1' : len === 32 ? 'md5' : '';
      var cand = got.filter(function (r) {
        if (e.name && r.name.split('/').pop() !== e.name) return false;
        return true;
      });
      if (!cand.length) cand = got;
      var match = cand.filter(function (r) { return (r[field] || '').toLowerCase() === e.hash; });
      if (match.length) hit++;
      rows.push('<tr><td class="mono">' + esc(e.hash.slice(0, 16)) + '…</td><td>' + esc(e.name || '(未标文件名)') + '</td><td>' +
        (match.length ? '<span class="tag ok">一致 · ' + esc(match[0].name) + '</span>' : '<span class="tag bad">不一致</span>') + '</td></tr>');
    });
    tag($('#hashVerifyTag'), hit + ' / ' + expect.length + ' 条一致', hit === expect.length ? 'ok' : 'bad');
    $('#hashVerifyOut').innerHTML = '<div class="scroll" style="margin-top:10px"><table><thead><tr><th>期望值</th><th>文件名</th><th>结果</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  });
  (function () {
    var t = null;
    $('#hashTextIn').addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(async function () {
        var s = $('#hashTextIn').value;
        if (!s) { $('#hashTextOut').textContent = '—'; return; }
        var b = new TextEncoder().encode(s);
        var a = await sha256(b), b1 = await sha1(b);
        $('#hashTextOut').textContent = 'SHA-256  ' + a + '\nSHA-1    ' + (b1 || '（当前环境不支持）') + '\nMD5      ' + md5(b) + '\n字符数   ' + s.length + '（UTF-8 ' + b.length + ' 字节）';
      }, 160);
    });
  })();

  /* ---------------- Zip 写入 / 读取 ---------------- */
  function dosTime(d) {
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time: time, date: date };
  }
  async function buildZip(files, onProgress) {
    var enc = new TextEncoder();
    var dirs = {};
    files.forEach(function (f) {
      var seg = f.path.split('/');
      for (var i = 1; i < seg.length; i++) dirs[seg.slice(0, i).join('/') + '/'] = 1;
    });
    var entries = Object.keys(dirs).sort().map(function (d) { return { name: d, dir: true }; })
      .concat(files.slice().sort(function (a, b) { return a.path < b.path ? -1 : 1; }).map(function (f) { return { name: f.path, file: f.file }; }));
    var chunks = [], central = [], offset = 0, i = 0;
    for (var _i = 0; _i < entries.length; _i++) {
      var e = entries[_i];
      var nameBytes = enc.encode(e.name);
      var data = new Uint8Array(0), comp = new Uint8Array(0), crc = 0, method = 0;
      if (!e.dir) {
        data = new Uint8Array(await e.file.arrayBuffer());
        crc = crc32(data);
        if (canDeflate && data.length > 64) {
          try {
            var c = await deflateRaw(data);
            if (c.length < data.length) { comp = c; method = 8; }
          } catch (err) { }
        }
        if (method === 0) comp = data;
      }
      var dt = dosTime(new Date());
      var local = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, method, true);
      dv.setUint16(10, dt.time, true);
      dv.setUint16(12, dt.date, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, comp.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      chunks.push(local, comp);
      var cen = new Uint8Array(46 + nameBytes.length);
      var dv2 = new DataView(cen.buffer);
      dv2.setUint32(0, 0x02014b50, true);
      dv2.setUint16(4, 20, true);
      dv2.setUint16(6, 20, true);
      dv2.setUint16(8, 0x0800, true);
      dv2.setUint16(10, method, true);
      dv2.setUint16(12, dt.time, true);
      dv2.setUint16(14, dt.date, true);
      dv2.setUint32(16, crc, true);
      dv2.setUint32(20, comp.length, true);
      dv2.setUint32(24, data.length, true);
      dv2.setUint16(28, nameBytes.length, true);
      dv2.setUint32(38, e.dir ? 0x10 : 0, true);
      dv2.setUint32(42, offset, true);
      cen.set(nameBytes, 46);
      central.push(cen);
      offset += local.length + comp.length;
      if (onProgress && (_i % 4 === 0 || _i === entries.length - 1)) {
        onProgress((_i + 1) / entries.length);
        await new Promise(function (r) { setTimeout(r, 0); });
      }
    }
    var cdSize = central.reduce(function (s, c) { return s + c.length; }, 0);
    var end = new Uint8Array(22);
    var dv3 = new DataView(end.buffer);
    dv3.setUint32(0, 0x06054b50, true);
    dv3.setUint16(8, central.length, true);
    dv3.setUint16(10, central.length, true);
    dv3.setUint32(12, cdSize, true);
    dv3.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [end]), { type: 'application/zip' });
  }
  function decodeName(u8, utf8) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); }
    catch (e) {
      try { return new TextDecoder('gbk').decode(u8); } catch (e2) { return new TextDecoder('utf-8').decode(u8); }
    }
  }
  function parseZip(buf) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf);
    var eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 zip（找不到目录结尾记录）');
    var count = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
    if (cdOff === 0xFFFFFFFF) throw new Error('这个包用了 ZIP64，请用桌面解压工具');
    var p = cdOff, out = [];
    for (var k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      var nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      if (flags & 1) throw new Error('这个 zip 有密码保护，本工具不支持解密');
      out.push({
        name: decodeName(u8.subarray(p + 46, p + 46 + nl)), csize: csize, usize: usize,
        method: method, lho: lho
      });
      p += 46 + nl + el + cl;
    }
    return { u8: u8, dv: dv, entries: out };
  }
  async function extractEntry(zip, e) {
    var nl = zip.dv.getUint16(e.lho + 26, true), el = zip.dv.getUint16(e.lho + 28, true);
    var start = e.lho + 30 + nl + el;
    var raw = zip.u8.subarray(start, start + e.csize);
    if (e.method === 0) return raw.slice();
    if (e.method === 8) {
      if (!canInflate) throw new Error('当前浏览器不支持解压 deflate');
      return await inflateRaw(raw);
    }
    throw new Error('不支持的压缩方式 ' + e.method);
  }

  /* ---------------- 压缩打包视图 ---------------- */
  function renderZip() {
    var box = $('#zipList'), tb = $('#zipTbody');
    box.style.display = state.zip.length ? '' : 'none';
    tb.innerHTML = state.zip.map(function (f, i) {
      return '<tr><td class="mono">' + esc(f.path) + '</td><td class="mono">' + fmtSize(f.file.size) + '</td>' +
        '<td><button class="btn mini ghost" data-zrm="' + i + '">移除</button></td></tr>';
    }).join('');
    $$('[data-zrm]', tb).forEach(function (b) {
      b.addEventListener('click', function () { state.zip.splice(+b.dataset.zrm, 1); renderZip(); });
    });
    var total = state.zip.reduce(function (s, f) { return s + f.file.size; }, 0);
    tag($('#zipStat'), state.zip.length ? state.zip.length + ' 个文件 · ' + fmtSize(total) : '清单为空');
    $('#zipBuild').disabled = state.zip.length === 0;
  }
  function addZipFiles(files) {
    var has = {};
    state.zip.forEach(function (f) { has[f.path] = 1; });
    Array.prototype.forEach.call(files, function (f) {
      var p = f.webkitRelativePath || f.name;
      if (has[p]) return;
      has[p] = 1;
      state.zip.push({ path: p, file: f });
    });
    renderZip();
  }
  $('#zipPickFiles').addEventListener('click', function () { $('#zipFileInput').click(); });
  $('#zipPickDir').addEventListener('click', function () { $('#zipDirInput').click(); });
  $('#zipFileInput').addEventListener('change', function (e) { addZipFiles(e.target.files); e.target.value = ''; });
  $('#zipDirInput').addEventListener('change', function (e) { addZipFiles(e.target.files); e.target.value = ''; });
  $('#zipClear').addEventListener('click', function () { state.zip = []; renderZip(); });
  (function () {
    var dz = $('#zipDrop');
    dz.addEventListener('click', function () { $('#zipFileInput').click(); });
    ['dragenter', 'dragover'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('hot'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('hot'); });
    });
    dz.addEventListener('drop', async function (e) {
      var items = e.dataTransfer.items;
      if (items && items.length && items[0].webkitGetAsEntry) {
        var all = [];
        var walk = function (entry, path) {
          return new Promise(function (res) {
            if (entry.isFile) {
              entry.file(function (f) { all.push({ path: path + f.name, file: f }); res(); }, function () { res(); });
            } else {
              var rd = entry.createReader();
              var readAll = function () {
                rd.readEntries(async function (ents) {
                  if (!ents.length) return res();
                  for (var i = 0; i < ents.length; i++) await walk(ents[i], path + entry.name + '/');
                  readAll();
                });
              };
              readAll();
            }
          });
        };
        for (var i = 0; i < items.length; i++) {
          var en = items[i].webkitGetAsEntry && items[i].webkitGetAsEntry();
          if (en) await walk(en, '');
        }
        state.zip = state.zip.concat(all.filter(function (a) { return !state.zip.some(function (b) { return b.path === a.path; }); }));
        renderZip();
      } else {
        addZipFiles(e.dataTransfer.files);
      }
    });
  })();
  $('#zipBuild').addEventListener('click', async function () {
    var btn = this;
    btn.disabled = true; btn.textContent = '打包中…';
    try {
      var blob = await buildZip(state.zip, function (p) { btn.textContent = '打包中 ' + Math.round(p * 100) + '%'; });
      var name = ($('#zipName').value || '打包结果').replace(/\.zip$/i, '') + '.zip';
      download(blob, name);
      tag($('#zipStat'), '完成 · ' + fmtSize(blob.size), 'ok');
      recordRun({
        mod: 'zip', title: '打包 ' + name,
        detail: state.zip.length + ' 个文件 · ' + fmtSize(blob.size),
        params: { zipName: $('#zipName').value }
      });
    } catch (e) {
      tag($('#zipStat'), '失败：' + e.message, 'bad');
    }
    btn.textContent = '开始打包并下载'; btn.disabled = state.zip.length === 0;
  });
  $('#unzipPick').addEventListener('click', function () { $('#unzipInput').click(); });
  $('#unzipInput').addEventListener('change', async function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      var buf = await f.arrayBuffer();
      state.unzip = { name: f.name, zip: parseZip(buf) };
      var list = state.unzip.zip.entries.filter(function (x) { return !/\/$/.test(x.name); });
      tag($('#unzipStat'), f.name + ' · ' + list.length + ' 个文件 · ' + fmtSize(f.size), 'ok');
      $('#unzipList').style.display = '';
      $('#unzipTbody').innerHTML = list.map(function (x, i) {
        return '<tr><td class="mono">' + esc(x.name) + '</td><td class="mono">' + fmtSize(x.usize) + '</td>' +
          '<td class="mono">' + (x.method === 8 ? fmtSize(x.csize) : '未压缩') + '</td>' +
          '<td><button class="btn mini" data-ux="' + i + '">导出</button></td></tr>';
      }).join('');
      $$('[data-ux]', $('#unzipTbody')).forEach(function (b) {
        b.addEventListener('click', function () { exportOne(list[+b.dataset.ux], b); });
      });
      $('#unzipAll').hidden = false;
    } catch (err) {
      tag($('#unzipStat'), '读不出来：' + err.message, 'bad');
      $('#unzipList').style.display = 'none';
      $('#unzipAll').hidden = true;
    }
  });
  async function exportOne(e, btn) {
    try {
      var data = await extractEntry(state.unzip.zip, e);
      download(new Blob([data]), e.name.split('/').pop());
      if (btn) flash(btn, '已导出');
    } catch (err) { alert('导出失败：' + err.message); }
  }
  $('#unzipAll').addEventListener('click', async function () {
    var list = state.unzip.zip.entries.filter(function (x) { return !/\/$/.test(x.name); });
    this.disabled = true;
    for (var i = 0; i < list.length; i++) {
      this.textContent = '解出 ' + (i + 1) + ' / ' + list.length;
      await exportOne(list[i]);
      await new Promise(function (r) { setTimeout(r, 350); });
    }
    this.textContent = '全部解出（逐个下载）'; this.disabled = false;
  });

  /* ---------------- 镜像流水线 ---------------- */
  function buildIsoScript() {
    var src = $('#isoSrc').value.trim() || '/path/to/iso-root';
    var out = $('#isoOut').value.trim() || '/path/to/out.iso';
    var vol = ($('#isoVol').value.trim() || 'CUSTOM').toUpperCase().slice(0, 32);
    var arch = $('#isoArch').value, boot = $('#isoBoot').value, comp = $('#isoComp').value;
    var extra = $('#isoExtra').value;
    if ($('#isoStyle').value === 'cmd') {
      return '[Windows 提示]\n' +
        'xorriso 和 mksquashfs 是 Linux 程序，Windows 上请在 WSL 里跑下面这套命令，\n' +
        '或者用制作工具包的「十六进制 / 校验台」先把产物核对好再拷进 U 盘。\n\n' +
        'wsl --install -d Ubuntu\n' +
        'wsl sudo apt update && sudo apt install -y xorriso squashfs-tools isolinux\n' +
        'wsl bash ./build-iso.sh\n';
    }
    var squashOpt = comp === 'zstd' ? '-comp zstd -Xcompression-level 19' :
      comp === 'xz' ? '-comp xz -b 1M -Xdict-size 100%' : '-comp gzip -Xcompression-level 9';
    var extraOpt = extra === 'live' ? '\n  -append_partition 2 0xef "$SRC/boot/grub/efi.img" \\' : '';
    var lines = [];
    lines.push('#!/usr/bin/env bash');
    lines.push('# 由「制作工具包 MakerKit v' + VERSION + '」生成 —— 目标架构：' + arch + '，引导：' + boot);
    lines.push('set -euo pipefail');
    lines.push('');
    lines.push('SRC="' + src.replace(/"/g, '\\"') + '"');
    lines.push('OUT="' + out.replace(/"/g, '\\"') + '"');
    lines.push('VOL="' + vol + '"');
    lines.push('export SOURCE_DATE_EPOCH="${SOURCE_DATE_EPOCH:-1704067200}"   # 让两次构建的镜像可复现');
    lines.push('');
    lines.push('echo "[1/5] 检查依赖"');
    lines.push('for c in mksquashfs xorriso sha256sum; do command -v "$c" >/dev/null || { echo "缺少 $c，请先 sudo apt install xorriso squashfs-tools"; exit 1; }; done');
    lines.push('');
    lines.push('echo "[2/5] 重打根文件系统 squashfs（最慢的一步，几分钟起）"');
    lines.push('rm -f "$SRC/casper/filesystem.squashfs"');
    lines.push('mksquashfs "$SRC" "$SRC/casper/filesystem.squashfs" \\');
    lines.push('  -noappend ' + squashOpt + ' -b 1M -no-progress \\');
    lines.push('  -e "casper/filesystem.squashfs" 2>/dev/null || \\');
    lines.push('mksquashfs "$SRC" "$SRC/casper/filesystem.squashfs" -noappend ' + squashOpt.split(' ')[0] + ' ' + (squashOpt.split(' ')[1] || '') + ' -b 1M');
    lines.push('');
    lines.push('echo "[3/5] 重新生成清单与体积信息"');
    lines.push('chroot "$SRC" dpkg-query -W --showformat=\'${Package} ${Version}\\n\' > "$SRC/casper/filesystem.manifest" 2>/dev/null || \\');
    lines.push('  echo "（跳过 chroot 清单，非 root 环境正常）"');
    lines.push('printf \'%s\' "$(du -sx --block-size=1 "$SRC" | cut -f1)" > "$SRC/casper/filesystem.size"');
    lines.push('');
    lines.push('echo "[4/5] xorriso 打包成 ISO"');
    lines.push('rm -f "$OUT"');
    if (boot === 'uefi' || arch === 'arm64') {
      lines.push('xorriso -as mkisofs \\');
      lines.push('  -r -V "$VOL" -J -joliet-long -l -iso-level 3 \\');
      lines.push('  -e boot/grub/efi.img -no-emul-boot \\');
      lines.push('  -isohybrid-gpt-basdat \\' + extraOpt);
      lines.push('  -o "$OUT" "$SRC"');
    } else if (boot === 'bios') {
      lines.push('xorriso -as mkisofs \\');
      lines.push('  -r -V "$VOL" -J -joliet-long -l -iso-level 3 \\');
      lines.push('  -isohybrid-mbr /usr/lib/ISOLINUX/isohdpfx.bin \\');
      lines.push('  -c isolinux/boot.cat \\');
      lines.push('  -b isolinux/isolinux.bin -no-emul-boot -boot-load-size 4 -boot-info-table \\');
      lines.push('  -o "$OUT" "$SRC"');
    } else {
      lines.push('xorriso -as mkisofs \\');
      lines.push('  -r -V "$VOL" -J -joliet-long -l -iso-level 3 \\');
      lines.push('  -isohybrid-mbr /usr/lib/ISOLINUX/isohdpfx.bin \\');
      lines.push('  -c isolinux/boot.cat \\');
      lines.push('  -b isolinux/isolinux.bin -no-emul-boot -boot-load-size 4 -boot-info-table \\');
      lines.push('  -eltorito-alt-boot \\');
      lines.push('  -e boot/grub/efi.img -no-emul-boot \\');
      lines.push('  -isohybrid-gpt-basdat \\' + extraOpt);
      lines.push('  -o "$OUT" "$SRC"');
    }
    lines.push('');
    lines.push('echo "[5/5] 出校验值与体积"');
    lines.push('cd "$(dirname "$OUT")"');
    lines.push('sha256sum "$(basename "$OUT")" | tee "$(basename "$OUT").sha256"');
    lines.push('ls -lh "$(basename "$OUT")"');
    lines.push('');
    lines.push('echo "完成：$OUT"');
    lines.push('echo "接下来：BalenaEtcher / Rufus 写入 U 盘，Ventoy 可直接把 ISO 丢进 U 盘选单启动。"');
    return lines.join('\n') + '\n';
  }
  function genIso() {
    var txt = buildIsoScript();
    $('#isoOutCode').textContent = txt;
    $('#isoCopy').disabled = false; $('#isoSave').disabled = false;
    return txt;
  }
  function isoParams() {
    return {
      isoSrc: $('#isoSrc').value, isoOut: $('#isoOut').value, isoVol: $('#isoVol').value,
      isoArch: $('#isoArch').value, isoBoot: $('#isoBoot').value, isoComp: $('#isoComp').value,
      isoExtra: $('#isoExtra').value, isoStyle: $('#isoStyle').value
    };
  }
  $('#isoGen').addEventListener('click', function () {
    genIso();
    var p = isoParams();
    savePath('isoSrc', p.isoSrc);
    savePath('isoOut', p.isoOut);
    recordRun({ mod: 'iso', title: '生成 ' + p.isoVol + ' 构建脚本', detail: p.isoArch + ' · ' + p.isoOut, params: p });
  });
  $('#isoCopy').addEventListener('click', function () { copyText($('#isoOutCode').textContent, this); });
  $('#isoSave').addEventListener('click', function () {
    download(new Blob([genIso()], { type: 'text/x-shellscript' }), 'build-iso.sh');
  });

  /* ---------------- ISO 目录核对 ---------------- */
  var ISO_RULES = [
    { name: 'casper/ 根文件系统目录', path: 'casper/', kind: 'block', why: 'Ubuntu Live 的根文件系统都放在这里，没有它就不是可引导的 Live 树' },
    { name: 'casper/filesystem.squashfs', path: 'casper/filesystem.squashfs', kind: 'block', size: true, why: '系统本体，脚本里的 mksquashfs 就是重新生成它' },
    { name: 'casper/vmlinuz', path: 'casper/vmlinuz', kind: 'block', why: '内核，grub 菜单按这个路径加载' },
    { name: 'casper/initrd', path: ['casper/initrd', 'casper/initrd.img'], kind: 'warn', why: 'initramfs，缺了内核起不来；新版多叫 initrd' },
    { name: 'boot/grub/grub.cfg', path: 'boot/grub/grub.cfg', kind: 'block', why: 'BIOS 与 UEFI 都读这一份启动菜单' },
    { name: 'boot/grub/efi.img', path: 'boot/grub/efi.img', kind: 'uefi', why: 'UEFI 引导的 fat 小镜像，xorriso 的 -e 指向它' },
    { name: 'isolinux/isolinux.bin', path: 'isolinux/isolinux.bin', kind: 'bios', why: 'BIOS 引导扇区，xorriso 的 -b 指向它' },
    { name: 'isolinux/boot.cat', path: 'isolinux/boot.cat', kind: 'bios', why: 'El Torito 引导目录，xorriso 的 -c 指向它' },
    { name: '.disk/info', path: '.disk/info', kind: 'warn', why: '卷标识（含版本号），缺了启动时卷名会显示异常' },
    { name: '.disk/casper-uuid-*', wild: /^\.disk\/casper-uuid/, kind: 'warn', why: 'casper 靠 UUID 找回自己所在的介质，缺了常卡在 initramfs' },
    { name: 'md5sum.txt', path: 'md5sum.txt', kind: 'info', why: '启动菜单里的「检查光盘」用它，缺了不影响启动' },
    { name: 'casper/filesystem.size', path: 'casper/filesystem.size', kind: 'info', why: '部分版本用它算安装所需空间，缺了通常也能起' }
  ];
  var isoScan = null;

  function isoNeed() {
    var boot = $('#isoBoot').value, arch = $('#isoArch').value;
    return { uefi: boot !== 'bios', bios: boot !== 'uefi' && arch === 'amd64' };
  }
  function normalizeIsoMap(files) {
    var arr = Array.prototype.slice.call(files);
    if (!arr.length) return null;
    var raws = arr.map(function (f) {
      return (f.webkitRelativePath || f.name).split('/');
    });
    // 容忍「选到了 ISO 根的上一层」：把 casper / live / .disk 之前的目录层剥掉
    var anchorIdx = -1;
    for (var i = 0; i < raws[0].length - 1; i++) {
      var seg = raws[0][i];
      if (seg === 'casper' || seg === 'live' || seg === '.disk') { anchorIdx = i; break; }
    }
    if (anchorIdx < 0) {
      // 用全量再找一次（第一个文件可能在别的子目录）
      for (var k = 0; k < raws.length && anchorIdx < 0; k++) {
        for (var j = 0; j < raws[k].length - 1; j++) {
          var s2 = raws[k][j];
          if (s2 === 'casper' || s2 === 'live' || s2 === '.disk') { anchorIdx = j; break; }
        }
      }
    }
    if (anchorIdx < 0) anchorIdx = 1; // 至少剥掉选中的那一层文件夹名
    var map = {}, total = 0;
    arr.forEach(function (f, idx) {
      var rel = raws[idx].slice(anchorIdx).join('/');
      map[rel] = f; total += f.size;
    });
    return { map: map, count: arr.length, total: total, anchor: anchorIdx };
  }
  function isoHas(map, rule) {
    if (rule.wild) {
      for (var k in map) if (rule.wild.test(k)) return k;
      return null;
    }
    var list = Array.isArray(rule.path) ? rule.path : [rule.path];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.slice(-1) === '/') {
        var pre = p;
        for (var q in map) if (q.indexOf(pre) === 0) return q;
      } else if (Object.prototype.hasOwnProperty.call(map, p)) return p;
    }
    return null;
  }
  function renderIsoCheck() {
    var box = $('#isoCheckList'), tb = $('#isoCheckTbody'), sum = $('#isoCheckSummary');
    if (!isoScan) {
      box.style.display = 'none'; sum.innerHTML = ''; $('#isoLabelChips').innerHTML = '';
      tag($('#isoCheckStat'), '还没核对');
      $('#isoGen').disabled = false;
      return;
    }
    var need = isoNeed(), map = isoScan.map;
    var blocks = [], warns = [], rows = [], oks = 0;
    ISO_RULES.forEach(function (r) {
      var active = r.kind === 'uefi' ? need.uefi
        : r.kind === 'bios' ? need.bios
        : true;
      var found = isoHas(map, r);
      var status, cls, note = r.why;
      if (!active) {
        status = '不适用'; cls = 'info';
        note = r.kind === 'uefi' ? '当前选了仅 BIOS 引导，用不到 UEFI 镜像' :
          r.kind === 'bios' ? '当前选了仅 UEFI 或 arm64，用不到 isolinux' : r.why;
      } else if (found) {
        status = '通过'; cls = 'ok'; oks++;
        if (r.size && map[found]) note = r.why + '（实际 ' + fmtSize(map[found].size) + '）';
        if (r.size && map[found] && map[found].size < 50 * 1024 * 1024) {
          status = '偏小'; cls = 'warn';
          note = r.why + '（只有 ' + fmtSize(map[found].size) + '，正常应有几百 MB，像空壳）';
          warns.push(r.name);
        }
      } else if (r.kind === 'block' || r.kind === 'uefi' || r.kind === 'bios') {
        status = '阻断'; cls = 'bad';
        blocks.push(r.name);
      } else if (r.kind === 'warn') {
        status = '提醒'; cls = 'warn';
        warns.push(r.name);
      } else {
        status = '可缺'; cls = 'info';
      }
      rows.push('<tr><td class="mono">' + esc(r.name) + '</td><td><span class="tag ' + cls + '">' + status + '</span></td><td>' + esc(note) + '</td></tr>');
    });
    // Debian 结构提示
    var isDebian = isoHas(map, { path: 'live/filesystem.squashfs' });
    if (isDebian) {
      rows.push('<tr><td class="mono">live/ 结构</td><td><span class="tag warn">注意</span></td><td>这套树是 Debian 结构（live/），生成脚本里所有 casper 路径要换成 live</td></tr>');
    }
    tb.innerHTML = rows.join('');
    box.style.display = '';
    $('#isoCheckStat').textContent = isoScan.count + ' 个文件 · ' + fmtSize(isoScan.total);
    if (blocks.length) {
      sum.innerHTML = '<div class="note warn"><b>先别生成：</b>缺 ' + blocks.length + ' 项必需文件（' +
        esc(blocks.slice(0, 4).join('、')) + (blocks.length > 4 ? ' 等' : '') +
        '）。补齐或换一个完整解开的目录再来；现在点「生成脚本」是不让点的。</div>';
      $('#isoGen').disabled = true;
    } else {
      sum.innerHTML = '<div class="note"><b>可以生成：</b>必需文件齐全（' + oks + ' 项通过' +
        (warns.length ? '，' + warns.length + ' 项提醒：' + esc(warns.slice(0, 3).join('、')) + (warns.length > 3 ? ' 等' : '') : '') +
        '）。</div>';
      $('#isoGen').disabled = false;
    }
    // 用 .disk/info 第一行给个卷标建议
    var chips = $('#isoLabelChips');
    chips.innerHTML = '';
    if (map['.disk/info']) {
      map['.disk/info'].text().then(function (t) {
        var line = (t || '').split('\n')[0].trim().slice(0, 32);
        if (!line) return;
        chips.innerHTML = '<button class="btn mini" id="isoUseLabel">用 .disk/info 的卷标：' + esc(line) + '</button>';
        $('#isoUseLabel').addEventListener('click', function () {
          $('#isoVol').value = line.toUpperCase();
          flash(this, '已填入');
        });
      }).catch(function () { });
    }
  }
  function runIsoScan(files) {
    isoScan = normalizeIsoMap(files);
    renderIsoCheck();
    if (!isoScan) return;
    var blocked = $$('#isoCheckTbody .tag.bad').length;
    recordRun({
      mod: 'iso',
      title: blocked ? '核对未通过：缺 ' + blocked + ' 项必需文件' : '核对通过：ISO 目录可用',
      detail: isoScan.count + ' 个文件 · ' + fmtSize(isoScan.total)
    });
  }
  $('#isoCheckPick').addEventListener('click', function () { $('#isoCheckInput').click(); });
  $('#isoCheckInput').addEventListener('change', function (e) {
    runIsoScan(e.target.files);
    e.target.value = '';
  });
  $('#isoCheckClear').addEventListener('click', function () {
    isoScan = null; renderIsoCheck();
  });
  ['#isoBoot', '#isoArch'].forEach(function (sel) {
    $(sel).addEventListener('change', function () { if (isoScan) renderIsoCheck(); });
  });
  // 拖拽目录进镜像页也能扫
  (function () {
    var zone = $('#isoCheckSummary');
    zone.addEventListener('dragover', function (e) { e.preventDefault(); });
    zone.addEventListener('drop', async function (e) {
      e.preventDefault();
      var items = e.dataTransfer.items;
      if (!items || !items.length || !items[0].webkitGetAsEntry) return;
      var all = [];
      var walk = function (entry, path) {
        return new Promise(function (res) {
          if (entry.isFile) {
            entry.file(function (f) {
              // 伪造 webkitRelativePath 交给统一归一化
              try { Object.defineProperty(f, 'webkitRelativePath', { value: path + f.name }); } catch (err) { }
              all.push(f); res();
            }, function () { res(); });
          } else {
            var rd = entry.createReader();
            var readAll = function () {
              rd.readEntries(async function (ents) {
                if (!ents.length) return res();
                for (var i = 0; i < ents.length; i++) await walk(ents[i], path + entry.name + '/');
                readAll();
              });
            };
            readAll();
          }
        });
      };
      for (var i = 0; i < items.length; i++) {
        var en = items[i].webkitGetAsEntry && items[i].webkitGetAsEntry();
        if (en) await walk(en, '');
      }
      if (all.length) runIsoScan(all);
    });
  })();

  /* ---------------- 文本对比 ---------------- */
  function diffLines(aText, bText, ignoreWs) {
    var norm = function (s) { return ignoreWs ? s.replace(/^\s+|\s+$/g, '') : s; };
    var A = aText.split('\n').map(norm), B = bText.split('\n').map(norm);
    if (aText === '' && bText === '') return [];
    var pre = 0;
    while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
    var suf = 0;
    while (suf < A.length - pre && suf < B.length - pre && A[A.length - 1 - suf] === B[B.length - 1 - suf]) suf++;
    var out = [];
    for (var i = 0; i < pre; i++) out.push({ t: 'eq', s: A[i] });
    var ma = A.slice(pre, A.length - suf), mb = B.slice(pre, B.length - suf);
    if (ma.length * mb.length <= 4000000) {
      var n = ma.length, m = mb.length;
      var dp = [];
      for (var x = 0; x <= n; x++) dp.push(new Int32Array(m + 1));
      for (x = n - 1; x >= 0; x--) {
        for (var y = m - 1; y >= 0; y--) {
          dp[x][y] = ma[x] === mb[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
        }
      }
      x = 0; y = 0;
      while (x < n && y < m) {
        if (ma[x] === mb[y]) { out.push({ t: 'eq', s: ma[x] }); x++; y++; }
        else if (dp[x + 1][y] >= dp[x][y + 1]) { out.push({ t: 'del', s: ma[x] }); x++; }
        else { out.push({ t: 'add', s: mb[y] }); y++; }
      }
      while (x < n) { out.push({ t: 'del', s: ma[x++] }); }
      while (y < m) { out.push({ t: 'add', s: mb[y++] }); }
    } else {
      ma.forEach(function (s) { out.push({ t: 'del', s: s }); });
      mb.forEach(function (s) { out.push({ t: 'add', s: s }); });
      out.push({ t: 'eq', s: '（内容过大，已切换成整体对照模式）' });
    }
    for (i = A.length - suf; i < A.length; i++) out.push({ t: 'eq', s: A[i] });
    return out;
  }
  $('#diffRun').addEventListener('click', function () {
    var ops = diffLines($('#diffA').value, $('#diffB').value, $('#diffIgnoreWs').checked);
    var add = 0, del = 0, same = 0;
    var html = ops.map(function (o) {
      if (o.t === 'add') { add++; return '<div class="add">+ ' + esc(o.s) + '</div>'; }
      if (o.t === 'del') { del++; return '<div class="del">- ' + esc(o.s) + '</div>'; }
      same++; return '<div class="eq">  ' + esc(o.s) + '</div>';
    }).join('');
    $('#diffOut').innerHTML = html || '<div class="empty">两边都是空的。</div>';
    $('#diffKpi').hidden = false;
    $('#diffAdd').textContent = add; $('#diffDel').textContent = del; $('#diffSame').textContent = same;
    var total = add + del + same;
    $('#diffRate').textContent = total ? Math.round((same / total) * 100) + '%' : '—';
  });
  $('#diffSwap').addEventListener('click', function () {
    var a = $('#diffA').value; $('#diffA').value = $('#diffB').value; $('#diffB').value = a;
  });
  $('#diffClear').addEventListener('click', function () {
    $('#diffA').value = ''; $('#diffB').value = ''; $('#diffOut').innerHTML = ''; $('#diffKpi').hidden = true;
  });

  /* ---------------- Markdown ---------------- */
  function mdToHtml(src) {
    var lines = src.replace(/\r\n/g, '\n').split('\n');
    var out = [], inCode = false, codeBuf = [], listType = null, tableBuf = [];
    function inline(s) {
      s = esc(s);
      s = s.replace(/`([^`]+)`/g, function (_, c) { return '<code>' + c + '</code>'; });
      s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
      s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, text, href) {
        // 只放行 http(s)/mailto 与相对地址：javascript:、data: 这类一旦粘进预览框，
        // 点一下就变成「在本机页面里跑脚本」，没必要给这个口子。
        if (/^(https?:|mailto:|#|\/|\.)/i.test(href)) {
          return '<a href="' + href + '" target="_blank" rel="noopener">' + text + '</a>';
        }
        return text;
      });
      return s;
    }
    function closeList() { if (listType) { out.push('</' + listType + '>'); listType = null; } }
    function flushTable() {
      if (!tableBuf.length) return;
      var rows = tableBuf.filter(function (r) { return !/^\s*\|?[\s:|-]+\|?\s*$/.test(r) || /[a-zA-Z\u4e00-\u9fa5]/.test(r); });
      var cells = rows.map(function (r) {
        return r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (c) { return c.trim(); });
      });
      if (!cells.length) { tableBuf = []; return; }
      var html = '<table><thead><tr>' + cells[0].map(function (c) { return '<th>' + inline(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
      for (var i = 1; i < cells.length; i++) {
        html += '<tr>' + cells[i].map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>';
      }
      out.push(html + '</tbody></table>');
      tableBuf = [];
    }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var fence = ln.match(/^```(\w*)/);
      if (fence) {
        if (inCode) { out.push('<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>'); codeBuf = []; inCode = false; }
        else { closeList(); flushTable(); inCode = true; }
        continue;
      }
      if (inCode) { codeBuf.push(ln); continue; }
      if (/^\s*\|.*\|\s*$/.test(ln)) { tableBuf.push(ln); continue; }
      flushTable();
      if (/^\s*$/.test(ln)) { closeList(); continue; }
      var h = ln.match(/^(#{1,6})\s+(.*)$/);
      if (h) { closeList(); out.push('<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'); continue; }
      if (/^\s*([-*_])\1{2,}\s*$/.test(ln)) { closeList(); out.push('<hr>'); continue; }
      var q = ln.match(/^>\s?(.*)$/);
      if (q) { closeList(); out.push('<blockquote>' + inline(q[1]) + '</blockquote>'); continue; }
      var ul = ln.match(/^\s*[-*+]\s+(.*)$/);
      if (ul) {
        if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
        out.push('<li>' + inline(ul[1]) + '</li>');
        continue;
      }
      var ol = ln.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ol) {
        if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
        out.push('<li>' + inline(ol[1]) + '</li>');
        continue;
      }
      closeList();
      out.push('<p>' + inline(ln) + '</p>');
    }
    if (inCode && codeBuf.length) out.push('<pre><code>' + esc(codeBuf.join('\n')) + '</code></pre>');
    closeList(); flushTable();
    return out.join('\n');
  }
  function renderMd() { $('#mdOut').innerHTML = mdToHtml($('#mdIn').value); }
  (function () {
    var t = null;
    $('#mdIn').addEventListener('input', function () { clearTimeout(t); t = setTimeout(renderMd, 120); });
  })();
  $('#mdExport').addEventListener('click', function () {
    var body = mdToHtml($('#mdIn').value);
    var html = '<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>文档</title><style>body{max-width:780px;margin:48px auto;padding:0 22px;' +
      'font:16px/1.8 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2328}' +
      'pre{background:#f6f8fa;padding:14px;border-radius:8px;overflow:auto}' +
      'code{background:#f0f2f4;padding:1px 5px;border-radius:4px;font-size:.9em}' +
      'pre code{background:none;padding:0}blockquote{border-left:3px solid #d0d7de;margin:0;padding-left:14px;color:#57606a}' +
      'table{border-collapse:collapse}th,td{border:1px solid #d0d7de;padding:6px 12px}' +
      'img{max-width:100%}a{color:#0969da}</style></head><body>\n' + body + '\n</body></html>';
    download(new Blob([html], { type: 'text/html' }), '文档.html');
    recordRun({ mod: 'md', title: '导出 Markdown 为 HTML', detail: (html.length / 1024).toFixed(1) + ' KB' });
  });
  $('#mdCopyHtml').addEventListener('click', function () { copyText(mdToHtml($('#mdIn').value), this); });
  $('#mdClear').addEventListener('click', function () { $('#mdIn').value = ''; renderMd(); });

  /* ---------------- 编码工具箱 ---------------- */
  $$('#codecTabs .tab').forEach(function (t) {
    t.addEventListener('click', function () {
      $$('#codecTabs .tab').forEach(function (x) { x.classList.toggle('on', x === t); });
      $$('.toolpane').forEach(function (p) { p.classList.toggle('on', p.id === 'pane-' + t.dataset.pane); });
    });
  });
  function safeJson() {
    try { return { ok: true, v: JSON.parse($('#jsonIn').value) }; }
    catch (e) { return { ok: false, err: e.message }; }
  }
  $$('[data-json]').forEach(function (b) {
    b.addEventListener('click', function () {
      var mode = b.dataset.json, r = safeJson();
      if (!r.ok) { tag($('#jsonTag'), 'JSON 有语法错误：' + r.err, 'bad'); $('#jsonOut').value = ''; return; }
      tag($('#jsonTag'), '合法 JSON', 'ok');
      var v = r.v;
      if (mode === 'fmt2') $('#jsonOut').value = JSON.stringify(v, null, 2);
      else if (mode === 'fmt4') $('#jsonOut').value = JSON.stringify(v, null, 4);
      else if (mode === 'min') $('#jsonOut').value = JSON.stringify(v);
      else if (mode === 'sort') $('#jsonOut').value = JSON.stringify(sortKeys(v), null, 2);
      else if (mode === 'ts2go') $('#jsonOut').value = toGo(v);
    });
  });
  function sortKeys(o) {
    if (Array.isArray(o)) return o.map(sortKeys);
    if (o && typeof o === 'object') {
      var r = {};
      Object.keys(o).sort().forEach(function (k) { r[k] = sortKeys(o[k]); });
      return r;
    }
    return o;
  }
  function toGo(o) {
    var name = 'AutoGenerated';
    function typ(v) {
      if (v === null) return 'interface{}';
      if (Array.isArray(v)) return '[]' + (v.length ? typ(v[0]) : 'interface{}');
      if (typeof v === 'string') return 'string';
      if (typeof v === 'number') return Number.isInteger(v) ? 'int64' : 'float64';
      if (typeof v === 'boolean') return 'bool';
      return 'struct';
    }
    var lines = [];
    lines.push('type ' + name + ' struct {');
    Object.keys(o).forEach(function (k) {
      var t = typ(o[k]);
      var fname = k.replace(/[^a-zA-Z0-9]+(.)?/g, function (_, c) { return c ? c.toUpperCase() : ''; })
        .replace(/^(.)/, function (c) { return c.toUpperCase(); }) || 'Field';
      var jsonTag = '`json:"' + k + '"`';
      if (t === 'struct') {
        var sub = fname;
        lines.push('\t' + sub + ' struct {');
        Object.keys(o[k]).forEach(function (k2) {
          var f2 = (k2.replace(/^(.)/, function (c) { return c.toUpperCase(); }));
          lines.push('\t\t' + f2 + ' ' + typ(o[k][k2]) + ' `json:"' + k2 + '"`');
        });
        lines.push('\t} ' + jsonTag);
      } else {
        lines.push('\t' + fname + ' ' + t + ' ' + jsonTag);
      }
    });
    lines.push('}');
    return lines.join('\n');
  }
  $('#b64Enc').addEventListener('click', function () {
    var bytes = new TextEncoder().encode($('#b64In').value);
    var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); });
    $('#b64Out').value = btoa(s);
  });
  $('#b64Dec').addEventListener('click', function () {
    var v = $('#b64Out').value.replace(/\s/g, '');
    try {
      var bin = atob(v), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      $('#b64In').value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) { $('#b64In').value = '（不是合法的 Base64 或不是 UTF-8 文本）'; }
  });
  $('#b64UrlEnc').addEventListener('click', function () {
    var bytes = new TextEncoder().encode($('#b64In').value);
    var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); });
    $('#b64Out').value = btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  });
  $('#b64Clear').addEventListener('click', function () { $('#b64In').value = ''; $('#b64Out').value = ''; });
  $('#urlEnc').addEventListener('click', function () { $('#urlOut').value = encodeURIComponent($('#urlIn').value); });
  $('#urlDec').addEventListener('click', function () {
    try { $('#urlOut').value = decodeURIComponent($('#urlIn').value); }
    catch (e) { $('#urlOut').value = '（解码失败：不是合法的百分号编码）'; }
  });
  $('#urlEnc2').addEventListener('click', function () { $('#urlOut').value = encodeURI($('#urlIn').value); });
  $('#urlParse').addEventListener('click', function () {
    var v = $('#urlIn').value.trim();
    try {
      var u = new URL(v.indexOf('://') > 0 ? v : 'http://' + v);
      var rows = [['协议', u.protocol], ['主机', u.host], ['路径', u.pathname], ['锚点', u.hash]];
      var out = rows.map(function (r) { return r[0] + '：' + r[1]; }).join('\n') + '\n\n查询参数：\n';
      var any = false;
      u.searchParams.forEach(function (val, k) { any = true; out += '  ' + k + ' = ' + val + '\n'; });
      if (!any) out += '  （无）\n';
      $('#urlOut').value = out;
    } catch (e) { $('#urlOut').value = '（不是合法的 URL）'; }
  });
  $('#entEnc').addEventListener('click', function () { $('#entOut').value = esc($('#entIn').value); });
  $('#entDec').addEventListener('click', function () {
    var d = document.createElement('textarea');
    d.innerHTML = $('#entIn').value;
    $('#entOut').value = d.value;
  });
  function pad(n) { return ('0' + n).slice(-2); }
  $('#tsRun').addEventListener('click', function () {
    var v = $('#tsIn').value.trim();
    if (!v) { $('#tsOut').value = ''; return; }
    var d = null;
    if (/^\d{13}$/.test(v)) d = new Date(+v);
    else if (/^\d{10}$/.test(v)) d = new Date(+v * 1000);
    else {
      var t = v.replace(/\//g, '-').replace(' ', 'T');
      if (!/[zZ+]/.test(t.slice(10))) t += '+08:00';
      var dd = new Date(t);
      if (!isNaN(dd.getTime())) d = dd;
    }
    if (!d) { $('#tsOut').value = '看不懂这个输入，支持 10 位/13 位时间戳或 2026-12-25 08:30:00'; return; }
    var local = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    var utc = d.toISOString();
    var days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    $('#tsOut').value = '本地时间  ' + local + '（' + days + '）\n' +
      'UTC       ' + utc + '\n' +
      '秒级戳    ' + Math.floor(d.getTime() / 1000) + '\n' +
      '毫秒戳    ' + d.getTime() + '\n' +
      '相对现在  ' + relTime(d);
  });
  function relTime(d) {
    var diff = d.getTime() - Date.now();
    var abs = Math.abs(diff), unit = '秒', val = Math.round(abs / 1000);
    if (val > 86400 * 30) { unit = '天'; val = Math.round(val / 86400); }
    else if (val > 3600) { unit = '小时'; val = Math.round(val / 3600); }
    else if (val > 60) { unit = '分钟'; val = Math.round(val / 60); }
    return (diff >= 0 ? '还有 ' : '已经过去 ') + val + ' ' + unit;
  }
  $('#tsNow').addEventListener('click', function () {
    var d = new Date();
    $('#tsIn').value = String(Math.floor(d.getTime() / 1000));
    $('#tsRun').click();
  });
  $$('[data-line]').forEach(function (b) {
    b.addEventListener('click', function () {
      var arr = $('#lineIn').value.split('\n');
      var m = b.dataset.line, r = arr;
      if (m === 'dedupe') { var seen = {}; r = arr.filter(function (s) { if (seen[s]) return false; seen[s] = 1; return true; }); }
      else if (m === 'sort') r = arr.slice().sort();
      else if (m === 'sortnum') r = arr.slice().sort(function (a, c) { return (parseFloat(a) || 0) - (parseFloat(c) || 0); });
      else if (m === 'trim') r = arr.map(function (s) { return s.trim(); });
      else if (m === 'empty') r = arr.filter(function (s) { return s.trim() !== ''; });
      else if (m === 'number') r = arr.map(function (s, i) { return (i + 1) + '. ' + s; });
      else if (m === 'rev') r = arr.slice().reverse();
      else if (m === 'join') r = [arr.filter(function (s) { return s.trim(); }).join(' ')];
      $('#lineOut').value = r.join('\n');
    });
  });

  /* ---------------- 十六进制 ---------------- */
  var hexBtn = $('#hexRun');
  $('#hexPick').addEventListener('click', function () { $('#hexInput').click(); });
  $('#hexInput').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    state.hexFile = f; state.hexOffset = 0; $('#hexOff').value = '0';
    tag($('#hexStat'), f.name + ' · ' + fmtSize(f.size), 'ok');
    hexBtn.click();
  });
  function parseOff(v) {
    v = String(v).trim();
    if (/^0x/i.test(v)) return parseInt(v, 16) || 0;
    return parseInt(v, 10) || 0;
  }
  hexBtn.addEventListener('click', async function () {
    if (!state.hexFile) { $('#hexOut').textContent = '还没选文件。'; return; }
    var off = parseOff($('#hexOff').value);
    var len = Math.max(16, Math.min(256 * 1024, +$('#hexLen').value || 4096));
    var per = +$('#hexPer').value;
    var f = state.hexFile;
    off = Math.max(0, Math.min(off, Math.max(0, f.size - 1)));
    state.hexOffset = off;
    var buf = new Uint8Array(await f.slice(off, Math.min(f.size, off + len)).arrayBuffer());
    var html = [];
    for (var i = 0; i < buf.length; i += per) {
      var slice = buf.subarray(i, Math.min(i + per, buf.length));
      var hexs = '', txt = '';
      for (var j = 0; j < per; j++) {
        if (j < slice.length) {
          hexs += ('0' + slice[j].toString(16)).slice(-2) + ' ';
          txt += slice[j] >= 32 && slice[j] < 127 ? String.fromCharCode(slice[j]) : '.';
        } else { hexs += '   '; txt += ' '; }
        if (j === per / 2 - 1) hexs += ' ';
      }
      html.push('<span class="off">' + ('00000000' + (off + i).toString(16)).slice(-8) + '</span>  ' + hexs +
        ' <span class="txt">' + esc(txt) + '</span>');
    }
    $('#hexOut').innerHTML = html.join('\n') || '（读到 0 字节，已到文件末尾）';
  });
  $('#hexPrev').addEventListener('click', function () {
    var per = +$('#hexPer').value, len = +$('#hexLen').value || 4096;
    $('#hexOff').value = '0x' + Math.max(0, state.hexOffset - len).toString(16);
    hexBtn.click();
  });
  $('#hexNext').addEventListener('click', function () {
    var len = +$('#hexLen').value || 4096;
    $('#hexOff').value = '0x' + (state.hexOffset + len).toString(16);
    hexBtn.click();
  });
  $('#hexFindBtn').addEventListener('click', async function () {
    var f = state.hexFile, q = $('#hexFind').value;
    if (!f || !q) { $('#hexFindOut').innerHTML = '<div class="note">先选文件，再输入要搜的内容。</div>'; return; }
    var needle = new TextEncoder().encode(q);
    var limit = Math.min(f.size, 64 * 1024 * 1024);
    var buf = new Uint8Array(await f.slice(0, limit).arrayBuffer());
    var hits = [];
    for (var i = 0; i <= buf.length - needle.length && hits.length < 50; i++) {
      var ok = true;
      for (var j = 0; j < needle.length; j++) if (buf[i + j] !== needle[j]) { ok = false; break; }
      if (ok) { hits.push(i); i += needle.length - 1; }
    }
    $('#hexFindOut').innerHTML = hits.length
      ? '<div class="note"><b>找到 ' + hits.length + '</b> 处' + (f.size > limit ? '（只在前 64 MB 里找）' : '') + '：</div>' +
      '<div class="row" style="margin-top:8px">' + hits.map(function (h) {
        return '<button class="btn mini" data-jump="' + h + '">0x' + h.toString(16).toUpperCase() + '</button>';
      }).join('') + '</div>'
      : '<div class="note">没找到「' + esc(q) + '」' + (f.size > limit ? '（只搜了前 64 MB）' : '') + '。</div>';
    $$('[data-jump]', $('#hexFindOut')).forEach(function (b) {
      b.addEventListener('click', function () {
        var o = +b.dataset.jump;
        $('#hexOff').value = '0x' + Math.max(0, o - 32).toString(16);
        hexBtn.click();
      });
    });
  });

  /* ---------------- 批量改名 ---------------- */
  function renderRename() {
    tag($('#rnStat'), state.rename.length ? state.rename.length + ' 个文件' : '未选择文件');
    $('#rnPreview').disabled = !state.rename.length;
    $('#rnExport').disabled = true;
    $('#rnList').style.display = 'none';
  }
  $('#rnPick').addEventListener('click', function () { $('#rnInput').click(); });
  $('#rnInput').addEventListener('change', function (e) {
    state.rename = Array.prototype.map.call(e.target.files, function (f) { return f.name; });
    e.target.value = '';
    renderRename();
    if (state.rename.length) previewRename();
  });
  $('#rnClear').addEventListener('click', function () { state.rename = []; renderRename(); });
  function newName(old, idx) {
    var dot = old.lastIndexOf('.');
    var base = dot > 0 ? old.slice(0, dot) : old;
    var ext = dot > 0 ? old.slice(dot) : '';
    var find = $('#rnFind').value, rep = $('#rnRep').value;
    if (find) base = base.split(find).join(rep);
    var prefix = $('#rnPrefix').value, suffix = $('#rnSuffix').value;
    base = prefix + base + suffix;
    var sp = $('#rnSpace').value;
    if (sp === 'dash') base = base.replace(/\s+/g, '-');
    else if (sp === 'under') base = base.replace(/\s+/g, '_');
    else if (sp === 'drop') base = base.replace(/\s+/g, '');
    var num = $('#rnNum').value;
    if (num !== 'none') {
      var start = +$('#rnStart').value || 1, padN = Math.max(1, +$('#rnPad').value || 3);
      var n = String(start + idx); while (n.length < padN) n = '0' + n;
      base = num === 'suffix' ? base + '_' + n : n + '_' + base;
    }
    var ex = $('#rnExt').value;
    if (ex === 'lower') ext = ext.toLowerCase();
    else if (ex === 'upper') ext = ext.toUpperCase();
    return base + ext;
  }
  var lastPairs = [];
  function previewRename() {
    lastPairs = state.rename.map(function (n, i) { return { from: n, to: newName(n, i) }; });
    var changed = lastPairs.filter(function (p) { return p.from !== p.to; }).length;
    $('#rnList').style.display = '';
    $('#rnTbody').innerHTML = lastPairs.map(function (p) {
      return '<tr><td class="mono">' + esc(p.from) + '</td><td class="mono">' +
        (p.from === p.to ? '<span style="color:var(--muted-2)">（不变）</span>' : esc(p.to)) + '</td></tr>';
    }).join('');
    tag($('#rnStat'), changed + ' / ' + lastPairs.length + ' 个会被改名', changed ? 'ok' : 'warn');
    $('#rnExport').disabled = changed === 0;
  }
  $('#rnPreview').addEventListener('click', previewRename);
  $('#rnExport').addEventListener('click', function () {
    var pairs = lastPairs.filter(function (p) { return p.from !== p.to; });
    if (pairs.length && !confirm('将导出 ' + pairs.length + ' 条改名指令的脚本（不会立刻改名）。继续？')) return;
    var isBat = $('#rnShell').value === 'bat';
    var text;
    if (isBat) {
      var lines = ['@echo off', 'chcp 65001 >nul', 'rem 由制作工具包 MakerKit 生成：把本文件放到要改名的文件夹里双击执行',
        'cd /d "%~dp0"', 'echo 即将重命名 ' + pairs.length + ' 个文件，按任意键继续…', 'pause >nul'];
      pairs.forEach(function (p) { lines.push('ren "' + p.from + '" "' + p.to + '"'); });
      lines.push('echo 完成。按任意键关闭。', 'pause >nul');
      text = lines.join('\r\n');
    } else {
      var l2 = ['#!/usr/bin/env bash', '# 由制作工具包 MakerKit 生成：cd 到目标文件夹后执行 bash rename.sh',
        'set -u', 'cd "$(dirname "$0")"'];
      pairs.forEach(function (p) {
        l2.push('mv -- ' + JSON.stringify(p.from) + ' ' + JSON.stringify(p.to));
      });
      l2.push('echo "完成，共 ' + pairs.length + ' 个。"');
      text = l2.join('\n') + '\n';
    }
    download(new Blob([text], { type: 'text/plain' }), isBat ? 'rename.bat' : 'rename.sh');
    tag($('#rnStat'), '脚本已下载（' + pairs.length + ' 条）', 'ok');
    recordRun({ mod: 'rename', title: '导出改名脚本（' + pairs.length + ' 条）', detail: isBat ? 'rename.bat' : 'rename.sh' });
  });

  /* ---------------- 快捷键 ---------------- */
  document.addEventListener('keydown', function (e) {
    if (!e.altKey) return;
    if (e.key >= '1' && e.key <= '8') {
      e.preventDefault();
      go(ORDER[+e.key]);
    } else if (e.key.toLowerCase() === 'd') {
      e.preventDefault();
      $('#themeBtn').click();
    }
  });

  /* ---------------- 启动 ---------------- */
  initTheme();
  initEnv();
  renderRecent();
  renderChips();
  if (mem.draftZipName) $('#zipName').value = mem.draftZipName;
  $('#zipName').addEventListener('change', function () {
    mem.draftZipName = $('#zipName').value; saveMem();
  });
  // 总览里那 8 张能力卡直接点进对应模块
  (function () {
    var cards = $$('#v-home .grid3 .card');
    ORDER.slice(1, 9).forEach(function (name, i) {
      var c = cards[i];
      if (!c) return;
      c.style.cursor = 'pointer';
      c.title = '打开「' + PAGES[name][0] + '」';
      c.addEventListener('click', function () { go(name); });
      c.addEventListener('mouseenter', function () { c.style.borderColor = 'var(--accent)'; });
      c.addEventListener('mouseleave', function () { c.style.borderColor = ''; });
    });
  })();
  $('#recentClear').addEventListener('click', function () {
    if (!mem.runs.length) return;
    if (!confirm('清空最近任务记录？（常用路径会一起清掉）')) return;
    mem.runs = []; mem.paths = { isoSrc: [], isoOut: [] }; saveMem();
    renderRecent(); renderChips();
  });
  renderHash();
  renderZip();
  renderMd();
  route();
  $('#aboutReset').addEventListener('click', function () {
    try { localStorage.removeItem('mk-theme'); } catch (e) { }
    alert('本地偏好已清空，刷新后恢复默认。');
  });
})();
