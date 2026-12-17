(function () {
  var me = document.currentScript;
  var cfg = (me && me.dataset) || {};
  var modes = (cfg.mode || 'pad').toLowerCase().split(',').map(function (s) { return s.trim(); });
  var force = cfg.force === 'true';
  var TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  var opacity = cfg.opacity || 0.3;

  /* ---------- key helpers ---------- */
  var NAMED = {
    space: ['Space', ' ', 32], enter: ['Enter', 'Enter', 13], shift: ['ShiftLeft', 'Shift', 16],
    up: ['ArrowUp', 'ArrowUp', 38], down: ['ArrowDown', 'ArrowDown', 40],
    left: ['ArrowLeft', 'ArrowLeft', 37], right: ['ArrowRight', 'ArrowRight', 39]
  };
  function info(name) {
    name = name.toLowerCase();
    if (NAMED[name]) return { code: NAMED[name][0], key: NAMED[name][1], kc: NAMED[name][2] };
    return { code: 'Key' + name.toUpperCase(), key: name, kc: name.toUpperCase().charCodeAt(0) };
  }
  var held = {};
  function fireKey(type, name) {
    var k = info(name);
    var e = new KeyboardEvent(type, { key: k.key, code: k.code, bubbles: true, cancelable: true });
    try {
      Object.defineProperty(e, 'keyCode', { get: function () { return k.kc; } });
      Object.defineProperty(e, 'which', { get: function () { return k.kc; } });
    } catch (_) {}
    (document.activeElement || document.body).dispatchEvent(e);
  }
  function keyDown(name) { if (held[name]) return; held[name] = true; fireKey('keydown', name); }
  function keyUp(name) { if (!held[name]) return; held[name] = false; fireKey('keyup', name); }

  /* ---------- MODE: tap (touch anywhere = one key) ---------- */
  function setupTap() {
    if (!TOUCH && !force) return;
    var key = cfg.key || 'space', active = 0;
    addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && !force) return;
      if (e.target.closest && e.target.closest('a,button,input,select,textarea')) return;
      active++; keyDown(key);
    });
    function up(e) {
      if (e.pointerType === 'mouse' && !force) return;
      active = Math.max(0, active - 1);
      if (!active) keyUp(key);
    }
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  /* ---------- MODE: pad (on-screen WASD + buttons) ---------- */
  function setupPad() {
    if (!TOUCH && !force) return;
    var set = (cfg.keys || 'wasd').toLowerCase();
    var dirKeys = {
      up: set === 'arrows' ? ['up'] : set === 'both' ? ['w', 'up'] : ['w'],
      down: set === 'arrows' ? ['down'] : set === 'both' ? ['s', 'down'] : ['s'],
      left: set === 'arrows' ? ['left'] : set === 'both' ? ['a', 'left'] : ['a'],
      right: set === 'arrows' ? ['right'] : set === 'both' ? ['d', 'right'] : ['d']
    };
    var labels = set === 'arrows'
      ? { up: '▲', down: '▼', left: '◀', right: '▶' }
      : { up: 'W', down: 'S', left: 'A', right: 'D' };
    var actions = (cfg.actions || 'space').split(',').map(function (s) { return s.trim(); }).filter(Boolean);

    var style = document.createElement('style');
    style.textContent =
      '.gc-wrap{position:fixed;inset:0;pointer-events:none;z-index:99999;opacity:' + opacity + ';' +
      '-webkit-user-select:none;user-select:none;touch-action:none}' +
      '.gc-pad{position:absolute;left:18px;bottom:22px;width:150px;height:150px;border-radius:50%;' +
      'background:rgba(255,255,255,.18);border:2px solid #fff;pointer-events:auto;touch-action:none}' +
      '.gc-pad span{position:absolute;color:#fff;font:700 18px system-ui,sans-serif;width:30px;text-align:center}' +
      '.gc-pad .u{left:60px;top:8px}.gc-pad .d{left:60px;bottom:8px}.gc-pad .l{left:8px;top:62px}.gc-pad .r{right:8px;top:62px}' +
      '.gc-knob{position:absolute;left:55px;top:55px;width:40px;height:40px;border-radius:50%;background:#fff;opacity:.6}' +
      '.gc-btn{position:absolute;width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.18);' +
      'border:2px solid #fff;color:#fff;font:700 13px system-ui,sans-serif;display:flex;align-items:center;' +
      'justify-content:center;pointer-events:auto;touch-action:none}' +
      '.gc-btn.on{background:rgba(255,255,255,.55)}' +
      '.gc-toggle{position:absolute;top:8px;right:8px;width:36px;height:36px;border-radius:8px;' +
      'background:rgba(255,255,255,.18);border:2px solid #fff;color:#fff;font-size:16px;display:flex;' +
      'align-items:center;justify-content:center;pointer-events:auto}';
    document.head.appendChild(style);

    var wrap = document.createElement('div');
    wrap.className = 'gc-wrap';
    var ui = document.createElement('div');
    ui.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    wrap.appendChild(ui);

    // stick
    var pad = document.createElement('div');
    pad.className = 'gc-pad';
    pad.innerHTML = '<span class="u">' + labels.up + '</span><span class="d">' + labels.down +
      '</span><span class="l">' + labels.left + '</span><span class="r">' + labels.right +
      '</span><div class="gc-knob"></div>';
    var knob = pad.querySelector('.gc-knob');
    var cur = { up: false, down: false, left: false, right: false };
    function setDir(d, on) {
      if (cur[d] === on) return;
      cur[d] = on;
      dirKeys[d].forEach(function (k) { on ? keyDown(k) : keyUp(k); });
    }
    function stickMove(e) {
      var r = pad.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      var m = Math.min(1, Math.hypot(dx, dy) / 75) || 0, a = Math.atan2(dy, dx);
      knob.style.transform = 'translate(' + Math.cos(a) * m * 40 + 'px,' + Math.sin(a) * m * 40 + 'px)';
      var dead = 22;
      setDir('left', dx < -dead); setDir('right', dx > dead);
      setDir('up', dy < -dead); setDir('down', dy > dead);
    }
    function stickEnd() {
      knob.style.transform = '';
      ['up', 'down', 'left', 'right'].forEach(function (d) { setDir(d, false); });
    }
    pad.addEventListener('pointerdown', function (e) { e.preventDefault(); pad.setPointerCapture(e.pointerId); stickMove(e); });
    pad.addEventListener('pointermove', function (e) { if (pad.hasPointerCapture(e.pointerId)) stickMove(e); });
    pad.addEventListener('pointerup', stickEnd);
    pad.addEventListener('pointercancel', stickEnd);
    pad.addEventListener('lostpointercapture', stickEnd);
    ui.appendChild(pad);

    // action buttons
    actions.forEach(function (name, i) {
      var b = document.createElement('div');
      b.className = 'gc-btn';
      b.textContent = name.toUpperCase();
      b.style.right = (18 + (i % 2) * 78) + 'px';
      b.style.bottom = (30 + Math.floor(i / 2) * 78 + (i % 2) * 34) + 'px';
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); keyDown(name); });
      function end() { b.classList.remove('on'); keyUp(name); }
      b.addEventListener('pointerup', end);
      b.addEventListener('pointercancel', end);
      b.addEventListener('lostpointercapture', end);
      ui.appendChild(b);
    });

    // show/hide toggle
    var t = document.createElement('div');
    t.className = 'gc-toggle';
    t.textContent = '🎮';
    var shown = true;
    t.addEventListener('pointerdown', function (e) {
      e.preventDefault(); shown = !shown;
      ui.style.display = shown ? '' : 'none';
    });
    wrap.appendChild(t);
    document.body.appendChild(wrap);
  }

  /* ---------- MODE: keys (keyboard drives touch games) ---------- */
  function setupKeys() {
    function point() {
      var c = document.querySelector('canvas');
      var r = c ? c.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    function pt(kind, x, y) {
      var el = document.elementFromPoint(x, y) || document.body;
      var base = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
      var P = { down: 'pointerdown', move: 'pointermove', up: 'pointerup' }[kind];
      var M = { down: 'mousedown', move: 'mousemove', up: 'mouseup' }[kind];
      var T = { down: 'touchstart', move: 'touchmove', up: 'touchend' }[kind];
      try {
        el.dispatchEvent(new PointerEvent(P, Object.assign({ pointerId: 77, pointerType: 'touch', isPrimary: true, button: 0, buttons: kind === 'up' ? 0 : 1 }, base)));
      } catch (_) {}
      try {
        var tc = new Touch({ identifier: 77, target: el, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY });
        el.dispatchEvent(new TouchEvent(T, {
          bubbles: true, cancelable: true,
          touches: kind === 'up' ? [] : [tc], targetTouches: kind === 'up' ? [] : [tc], changedTouches: [tc]
        }));
      } catch (_) {}
      el.dispatchEvent(new MouseEvent(M, Object.assign({ button: 0, buttons: kind === 'up' ? 0 : 1 }, base)));
      if (kind === 'up') el.dispatchEvent(new MouseEvent('click', Object.assign({ button: 0 }, base)));
    }
    function swipe(dx, dy) {
      var p = point(), steps = 6, i = 0;
      pt('down', p.x, p.y);
      (function step() {
        i++;
        pt('move', p.x + dx * i / steps, p.y + dy * i / steps);
        if (i < steps) setTimeout(step, 16);
        else setTimeout(function () { pt('up', p.x + dx, p.y + dy); }, 16);
      })();
    }
    var DIRS = {
      ArrowUp: [0, -90], KeyW: [0, -90], ArrowDown: [0, 90], KeyS: [0, 90],
      ArrowLeft: [-90, 0], KeyA: [-90, 0], ArrowRight: [90, 0], KeyD: [90, 0]
    };
    var tapDown = false;
    addEventListener('keydown', function (e) {
      if (!e.isTrusted || e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!tapDown) { tapDown = true; var p = point(); pt('down', p.x, p.y); }
      } else if (DIRS[e.code]) {
        e.preventDefault();
        swipe(DIRS[e.code][0], DIRS[e.code][1]);
      }
    }, true);
    addEventListener('keyup', function (e) {
      if (!e.isTrusted) return;
      if ((e.code === 'Space' || e.code === 'Enter') && tapDown) {
        tapDown = false; var p = point(); pt('up', p.x, p.y);
      }
    }, true);
  }

  function start() {
    if (modes.indexOf('tap') > -1) setupTap();
    if (modes.indexOf('pad') > -1) setupPad();
    if (modes.indexOf('keys') > -1) setupKeys();
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
