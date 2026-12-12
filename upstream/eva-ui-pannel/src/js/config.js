/* 配置模块：倒计时时长档位、定时触发规则、左侧抽屉 UI
   暴露 window.EVA_CFG；主文件只需调用 durationMs / tier / format / checkRules / resetFired / mount */
(function(){
  'use strict';

  const KEY = 'eva-timer-config-v1';
  const DEFAULT_MIN = 5;
  const ACTIONS = [
    { key:'danger', label:'红' },
    { key:'blue',   label:'予备' },
    { key:'dusk',   label:'AT' },
    { key:'beast',  label:'獣化' }
  ];

  function clone(v){ return JSON.parse(JSON.stringify(v)); }

  function isValidRule(r){
    return r && (r.axis === 'countdown' || r.axis === 'clock') &&
      Number.isFinite(r.at) && r.at > 0 &&
      r.act && typeof r.act === 'object';
  }

  function normRule(r){
    return {
      id: String(r.id || ('r' + Date.now() + Math.random().toString(36).slice(2, 7))),
      axis: r.axis,
      at: r.at,
      act: {
        danger: !!r.act.danger,
        blue:   !!r.act.blue,
        dusk:   !!r.act.dusk,
        beast:  !!r.act.beast
      }
    };
  }

  function defaults(){
    return { durationMs: DEFAULT_MIN * 60000, rules: [], side:'left' };
  }

  function load(){
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      const p = JSON.parse(raw);
      const out = defaults();
      if (Number.isFinite(p.durationMs) && p.durationMs >= 1000 && p.durationMs <= 1440 * 60000)
        out.durationMs = p.durationMs;
      if (Array.isArray(p.rules)) out.rules = p.rules.filter(isValidRule).map(normRule);
      out.side = p.side === 'right' ? 'right' : 'left';
      return out;
    } catch (e){
      return defaults();
    }
  }

  let state = load();
  let hooks = {};
  const fired = new Set();
  const prevVal = {};
  let panelEl = null;
  let maskEl = null;
  let lastFocus = null;

  function save(){
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e){}
  }

  function persist(){
    save();
    if (typeof hooks.onConfigChange === 'function') hooks.onConfigChange(state);
  }

  function tier(){
    const m = state.durationMs / 60000;
    return m <= 9 ? 'short' : m <= 59 ? 'mid' : 'long';
  }

  /* 按当前档位把毫秒格式化成数码管数字；short 返回 5 位，mid/long 返回 6 位 */
  function format(ms){
    const t = tier();
    const v = Math.max(0, ms);
    const d = [0, 0, 0, 0, 0, 0];
    if (t === 'short'){
      const centis = Math.floor(v / 10);
      const sec = Math.floor(centis / 100) % 60;
      d[0] = Math.min(Math.floor(centis / 6000), 9);
      d[1] = (sec / 10) | 0;
      d[2] = sec % 10;
      d[3] = Math.floor(centis / 10) % 10;
      d[4] = centis % 10;
      return { tier:t, count:5, digits:d };
    }
    if (t === 'mid'){
      const centis = Math.floor(v / 10);
      const sec = Math.floor(centis / 100) % 60;
      const min = Math.floor(centis / 6000);
      d[0] = (min / 10) | 0;
      d[1] = min % 10;
      d[2] = (sec / 10) | 0;
      d[3] = sec % 10;
      d[4] = Math.floor(centis / 10) % 10;
      d[5] = centis % 10;
      return { tier:t, count:6, digits:d };
    }
    const total = Math.floor(v / 1000);
    const sec = total % 60;
    const min = Math.floor(total / 60) % 60;
    const hr = Math.floor(total / 3600);
    d[0] = (hr / 10) | 0;
    d[1] = hr % 10;
    d[2] = (min / 10) | 0;
    d[3] = min % 10;
    d[4] = (sec / 10) | 0;
    d[5] = sec % 10;
    return { tier:t, count:6, digits:d };
  }

  function resetFired(axis){
    if (!axis || axis === 'countdown'){
      fired.clear();
      delete prevVal.countdown;
    }
    if (!axis || axis === 'clock') delete prevVal.clock;
  }

  /* 检查本次是否跨过规则时间点；返回需要执行的动作数组
     倒计时轴 value 为毫秒、r.at 为分钟；prev 统一存分钟后再比较 */
  function checkRules(axis, value){
    const v = axis === 'countdown' ? value / 60000 : value;
    const prev = prevVal[axis];
    prevVal[axis] = v;
    if (axis === 'clock' && prev !== undefined && prev > v) fired.clear();
    const hits = [];
    for (const r of state.rules){
      if (r.axis !== axis || fired.has(r.id)) continue;
      const crossed = axis === 'countdown'
        ? (prev !== undefined && prev > r.at && v <= r.at)
        : (prev !== undefined && prev < r.at && v >= r.at);
      if (crossed){
        fired.add(r.id);
        hits.push(clone(r.act));
      }
    }
    return hits;
  }

  function fireActions(hits){
    for (const act of hits){
      if (typeof hooks.onFire === 'function') hooks.onFire(act);
    }
  }

  function setDuration(min){
    const raw = Number(min);
    const m = Math.max(1 / 60, Math.min(1440, Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_MIN));
    state.durationMs = m * 60000;
    persist();
    syncDurInputs();
    return m;
  }

  function resetAll(){
    state = defaults();
    fired.clear();
    delete prevVal.countdown;
    delete prevVal.clock;
    save();
    if (typeof hooks.onConfigChange === 'function') hooks.onConfigChange(state);
    renderRules();
    syncDurInputs();
  }

  function addRule(axis){
    const a = axis === 'clock' ? 'clock' : 'countdown';
    state.rules.push(normRule({ axis: a, at: a === 'clock' ? 540 : 1, act: {} }));
    persist();
    renderRules();
  }

  function removeRule(id){
    state.rules = state.rules.filter(r => r.id !== id);
    fired.delete(id);
    persist();
    renderRules();
  }

  /* 时间点以分钟存储；界面拆成时 / 分 / 秒三段 */
  function splitHMS(at){
    const total = Math.round(at * 60);
    return { h:Math.floor(total / 3600), m:Math.floor((total % 3600) / 60), s:total % 60 };
  }
  function joinHMS(h, m, s, axis){
    const hh = Math.max(0, Math.min(axis === 'clock' ? 23 : 24, Math.round(Number(h) || 0)));
    const mm = Math.max(0, Math.min(59, Math.round(Number(m) || 0)));
    const ss = Math.max(0, Math.min(59, Math.round(Number(s) || 0)));
    return hh * 60 + mm + ss / 60;
  }
  function hmsInputs(v, axis, prefix){
    return '<input class="cfg-h ' + prefix + 'h" type="number" min="0" max="' + (axis === 'clock' ? 23 : 24) +
      '" value="' + v.h + '" aria-label="时">' +
      '<span class="cfg-colon">:</span>' +
      '<input class="cfg-m ' + prefix + 'm" type="number" min="0" max="59" value="' + v.m + '" aria-label="分">' +
      '<span class="cfg-colon">:</span>' +
      '<input class="cfg-s ' + prefix + 's" type="number" min="0" max="59" value="' + v.s + '" aria-label="秒">';
  }
  function readHMS(host, prefix, axis){
    const q = k => host.querySelector('.' + prefix + k);
    return joinHMS(q('h') && q('h').value, q('m') && q('m').value, q('s') && q('s').value, axis);
  }
  function syncDurInputs(){
    if (!panelEl) return;
    const host = panelEl.querySelector('.cfg-dur');
    if (!host) return;
    const v = splitHMS(state.durationMs / 60000);
    host.querySelector('.cfg-dur-h').value = v.h;
    host.querySelector('.cfg-dur-m').value = v.m;
    host.querySelector('.cfg-dur-s').value = v.s;
  }

  function renderRules(){
    const host = panelEl && panelEl.querySelector('.cfg-rules');
    if (!host) return;
    host.textContent = '';
    state.rules.forEach(r => {
      const row = document.createElement('div');
      row.className = 'cfg-rule';

      const axis = document.createElement('select');
      axis.className = 'cfg-axis';
      [['countdown', '内部剩余'], ['clock', '现在时刻']].forEach(([v, label]) => {
        const o = document.createElement('option');
        o.value = v; o.textContent = label;
        if (r.axis === v) o.selected = true;
        axis.appendChild(o);
      });

      const at = document.createElement('span');
      at.className = 'cfg-hms';
      at.innerHTML = hmsInputs(splitHMS(r.at), r.axis, 'cfg-rule-');

      const acts = document.createElement('span');
      acts.className = 'cfg-acts';
      ACTIONS.forEach(a => {
        const lab = document.createElement('label');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = a.key;
        cb.checked = !!r.act[a.key];
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(a.label));
        acts.appendChild(lab);
      });

      const del = document.createElement('button');
      del.className = 'cfg-del';
      del.type = 'button';
      del.textContent = '×';

      row.appendChild(axis);
      row.appendChild(at);
      row.appendChild(acts);
      row.appendChild(del);
      host.appendChild(row);
    });
  }

  function injectCSS(){
    const css = [
      '.cfg-mask{position:fixed;inset:0;background:rgba(0,0,0,.5);opacity:0;pointer-events:none;',
        'transition:opacity .18s ease;z-index:60}',
      'body.cfgopen .cfg-mask{opacity:1;pointer-events:auto}',
      '.cfg-panel{position:fixed;left:0;top:0;bottom:0;width:min(420px,92vw);',
        'box-sizing:border-box;overflow-y:auto;padding:18px 18px 24px;',
        'font-family:"Microsoft YaHei",sans-serif;font-size:12px;line-height:1.7;letter-spacing:.04em;',
        'text-align:left;color:var(--hintC);text-shadow:var(--hintGlow);',
        'background:var(--hintBg);border-right:1px solid var(--hintRim);box-shadow:var(--hintTab);',
        'transform:translateX(-101%);pointer-events:none;',
        'transition:transform .18s ease;z-index:61}',
      'body.cfgopen .cfg-panel{transform:translateX(0);pointer-events:auto}',
      'body.cfg-right .cfg-panel{left:auto;right:0;',
        'border-right:0;border-left:1px solid var(--hintRim);',
        'transform:translateX(101%)}',
      'body.cfg-right.cfgopen .cfg-panel{transform:translateX(0)}',
      '.cfg-side button[aria-pressed="true"]{border-color:var(--hintC);background:rgba(255,255,255,.12)}',
      '.cfg-close{position:absolute;top:10px;right:12px;line-height:1;padding:2px 8px}',
      '.cfg-panel h3{font-size:13px;font-weight:500;margin:0 0 8px;padding-right:28px;color:var(--hintC);text-shadow:var(--hintGlow)}',
      '.cfg-sec{padding:8px 0;border-top:1px solid var(--hintRim)}',
      '.cfg-sec:first-of-type{border-top:0}',
      '.cfg-panel input,.cfg-panel select,.cfg-panel button{',
        'font-family:inherit;font-size:12px;color:var(--hintC);',
        'background:rgba(0,0,0,.55);border:1px solid var(--hintRim);',
        'border-radius:3px;padding:3px 6px;outline:none}',
      '.cfg-panel button{cursor:pointer}',
      '.cfg-panel button:hover{border-color:var(--hintC)}',
      '.cfg-panel button:disabled{opacity:.45;cursor:default}',
      '.cfg-filter[aria-pressed="true"]{border-color:var(--hintC);background:rgba(255,255,255,.12)}',
      '.cfg-hms{display:inline-flex;align-items:center;gap:2px}',
      '.cfg-hms input{width:32px;padding:3px 2px;text-align:center;',
        '-webkit-appearance:textfield;appearance:textfield}',
      '.cfg-hms input::-webkit-inner-spin-button,.cfg-hms input::-webkit-outer-spin-button{',
        '-webkit-appearance:none;margin:0}',
      '.cfg-colon{opacity:.6}',
      '.cfg-axis{width:82px}',
      '.cfg-acts{margin:0 2px}',
      '.cfg-acts label{margin-right:2px;white-space:nowrap;cursor:pointer}',
      '.cfg-acts input{width:auto;vertical-align:-2px;margin-right:2px}',
      '.cfg-rule{display:flex;align-items:center;flex-wrap:wrap;gap:2px;padding:3px 0}',
      '.cfg-rules{margin:6px 0}',
      '.cfg-builtin{margin:4px 0 2px;padding:4px 0;border-top:1px solid var(--hintRim);',
        'opacity:.7;font-size:11px;line-height:1.6}',
      '.cfg-del{line-height:1;padding:2px 4px}',
      '.cfg-empty{opacity:.6}',
      '.cfg-hint{opacity:.78;line-height:1.9}'
    ].join('');
    const st = document.createElement('style');
    st.id = 'eva-cfg-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function syncFilters(){
    if (!panelEl) return;
    const s = typeof hooks.getFilters === 'function' ? hooks.getFilters() : {};
    const blueBtn = panelEl.querySelector('.cfg-filter-blue');
    const duskBtn = panelEl.querySelector('.cfg-filter-dusk');
    if (blueBtn){
      blueBtn.setAttribute('aria-pressed', s.blue ? 'true' : 'false');
      blueBtn.disabled = !s.blueScope;
    }
    if (duskBtn){
      duskBtn.setAttribute('aria-pressed', s.dusk ? 'true' : 'false');
      duskBtn.disabled = !s.duskScope;
    }
  }

  function applySide(){
    if (!panelEl) return;
    document.body.classList.toggle('cfg-right', state.side === 'right');
    const l = panelEl.querySelector('.cfg-side-left');
    const r = panelEl.querySelector('.cfg-side-right');
    if (l) l.setAttribute('aria-pressed', state.side === 'left' ? 'true' : 'false');
    if (r) r.setAttribute('aria-pressed', state.side === 'right' ? 'true' : 'false');
  }

  function setSide(side){
    state.side = side === 'right' ? 'right' : 'left';
    save();
    applySide();
  }

  function mount(h){
    hooks = h || {};
    injectCSS();

    maskEl = document.createElement('div');
    maskEl.className = 'cfg-mask';
    document.body.appendChild(maskEl);

    panelEl = document.createElement('div');
    panelEl.className = 'cfg-panel';
    panelEl.setAttribute('role', 'dialog');
    panelEl.setAttribute('aria-label', '配置');
    panelEl.innerHTML =
      '<button class="cfg-close" type="button" aria-label="关闭配置">×</button>' +
      '<h3>配置</h3>' +
      '<div class="cfg-sec"><span>倒计时时长</span> ' +
        '<span class="cfg-hms cfg-dur">' + hmsInputs(splitHMS(state.durationMs / 60000), 'countdown', 'cfg-dur-') + '</span> ' +
        '<button class="cfg-apply" type="button">应用</button> ' +
        '<button class="cfg-default" type="button">恢复默认</button></div>' +
      '<div class="cfg-sec"><h3>触发规则</h3><div class="cfg-rules"></div>' +
        '<div class="cfg-builtin">内置：内部剩余 0:00:07 → 红（原著告急，始终生效）</div>' +
        '<button class="cfg-add" type="button">+ 添加规则</button></div>' +
      '<div class="cfg-sec cfg-side"><h3>侧边</h3>' +
        '<button class="cfg-side-left" type="button" aria-pressed="true">左</button> ' +
        '<button class="cfg-side-right" type="button" aria-pressed="false">右</button></div>' +
      '<div class="cfg-sec"><h3>滤镜</h3>' +
        '<button class="cfg-filter cfg-filter-blue" type="button" aria-pressed="false">予备滤镜</button> ' +
        '<button class="cfg-filter cfg-filter-dusk" type="button" aria-pressed="false">A.T Field 滤镜</button></div>' +
      '<div class="cfg-sec cfg-hint">TAB：打开 / 关闭本配置（手机从侧边边缘向内滑打开）· 「主電源供給システム」断电重启 · 「内部 / 外部」切换供电模式 ·「活動限界まで」左侧小方块 [倒计时 / 24H / 12H ]时钟 · 左下角斜槽：EOE → ROE → ROE EVA-05 配色 · 獣化（Esc 退出）</div>';
    document.body.appendChild(panelEl);
    applySide();
    renderRules();
    syncFilters();

    function openCfg(){
      if (document.body.classList.contains('cfgopen')) return;
      lastFocus = document.activeElement;
      document.body.classList.add('cfgopen');
      syncFilters();
      const first = panelEl.querySelector('.cfg-dur input') || panelEl.querySelector('button, input, select');
      if (first) first.focus();
    }
    function closeCfg(){
      if (!document.body.classList.contains('cfgopen')) return;
      document.body.classList.remove('cfgopen');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    maskEl.addEventListener('click', closeCfg);
    panelEl.querySelector('.cfg-close').addEventListener('click', closeCfg);

    window.addEventListener('keydown', e => {
      const open = document.body.classList.contains('cfgopen');
      if (open && e.key === 'Escape'){
        e.preventDefault();
        e.stopPropagation();
        closeCfg();
        return;
      }
      if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (open) closeCfg();
      else openCfg();
    }, true);

    let touchStart = null;
    window.addEventListener('touchstart', e => {
      const t = e.changedTouches[0];
      touchStart = { x:t.clientX, y:t.clientY, t:Date.now() };
    }, { passive:true });
    window.addEventListener('touchend', e => {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      const dur = Date.now() - touchStart.t;
      const right = state.side === 'right';
      const fromEdge = right ? touchStart.x >= innerWidth - 40 : touchStart.x <= 40;
      const openDx = right ? dx < -64 : dx > 64;
      const closeDx = right ? dx > 64 : dx < -64;
      touchStart = null;
      if (dur > 800 || Math.abs(dy) > 60) return;
      const open = document.body.classList.contains('cfgopen');
      if (!open && fromEdge && openDx) openCfg();
      else if (open && closeDx) closeCfg();
    }, { passive:true });

    const applyDur = () => {
      const min = readHMS(panelEl.querySelector('.cfg-dur'), 'cfg-dur-', 'countdown');
      setDuration(min);
      syncDurInputs();
    };
    panelEl.querySelector('.cfg-apply').addEventListener('click', applyDur);
    panelEl.querySelectorAll('.cfg-dur input').forEach(inp => {
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') applyDur(); });
    });
    panelEl.querySelector('.cfg-default').addEventListener('click', resetAll);
    panelEl.querySelector('.cfg-add').addEventListener('click', addRule);

    panelEl.querySelectorAll('.cfg-filter').forEach(btn => {
      btn.addEventListener('click', () => {
        if (typeof hooks.onFilter === 'function')
          hooks.onFilter(btn.classList.contains('cfg-filter-blue') ? 'blue' : 'dusk');
        syncFilters();
      });
    });
    panelEl.querySelector('.cfg-side-left').addEventListener('click', () => setSide('left'));
    panelEl.querySelector('.cfg-side-right').addEventListener('click', () => setSide('right'));

    panelEl.addEventListener('change', e => {
      const t = e.target;
      const row = t.closest('.cfg-rule');
      if (!row) return;
      const idx = [...panelEl.querySelectorAll('.cfg-rule')].indexOf(row);
      const r = state.rules[idx];
      if (!r) return;
      if (t.classList.contains('cfg-axis')){
        r.axis = t.value;
        r.at = r.axis === 'clock' ? 540 : 1;
        const host = panelEl.querySelectorAll('.cfg-rule')[idx].querySelector('.cfg-hms');
        host.innerHTML = hmsInputs(splitHMS(r.at), r.axis, 'cfg-rule-');
      } else if (t.classList.contains('cfg-acts') || t.type === 'checkbox'){
        const cbs = row.querySelectorAll('input[type=checkbox]');
        cbs.forEach(cb => { r.act[cb.value] = cb.checked; });
      }
      persist();
    });

    panelEl.addEventListener('input', e => {
      const t = e.target;
      const row = t.closest('.cfg-rule');
      if (!row) return;
      const idx = [...panelEl.querySelectorAll('.cfg-rule')].indexOf(row);
      const r = state.rules[idx];
      if (!r) return;
      const at = readHMS(row.querySelector('.cfg-hms'), 'cfg-rule-', r.axis);
      r.at = at;
      persist();
    });

    panelEl.addEventListener('click', e => {
      const del = e.target.closest('.cfg-del');
      if (!del) return;
      const row = del.closest('.cfg-rule');
      const idx = [...panelEl.querySelectorAll('.cfg-rule')].indexOf(row);
      const r = state.rules[idx];
      if (r) removeRule(r.id);
    });
  }

  window.EVA_CFG = {
    get durationMs(){ return state.durationMs; },
    get rules(){ return clone(state.rules); },
    tier,
    format,
    checkRules,
    fireActions,
    resetFired,
    setDuration,
    resetAll,
    addRule,
    removeRule,
    mount
  };
})();
