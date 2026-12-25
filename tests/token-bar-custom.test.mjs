import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { createSettingsStore, DEFAULT_SETTINGS, LOCKED_DISABLED_SETTINGS, normalizeSettings } from '../lib/settings.mjs';
import { createQuotaRefreshController, formatRelativeQuotaTime } from '../lib/quota.mjs';

test('custom minimal build locks all removed features off in defaults, normalizeSettings, and settings store', () => {
  for (const [key, lockedVal] of Object.entries(LOCKED_DISABLED_SETTINGS)) {
    assert.equal(DEFAULT_SETTINGS[key], lockedVal, `DEFAULT_SETTINGS.${key} should be locked`);
  }
  const normalized = normalizeSettings({
    multiAccount: true,
    accountSwitcher: true,
    autoSwitchAccount: true,
    autoCheckUpdates: true,
    autoInstallUpdates: true,
    proxyEnabled: true,
    proxyUrl: 'http://127.0.0.1:7890',
    proxyForceHttp1: true,
    externalSubagents: true,
    externalWorkerTarget: 'openai::gpt-4o',
    webdavEnabled: true,
    syncEnabled: true,
    syncDir: '/tmp/sync',
    syncSshHosts: 'host1',
    betaThinkingTranslate: true,
    betaActivityTranslate: true,
    betaSidebarTitleTranslate: true,
    betaPromptEnhance: true,
    // Kept features must stay mutable
    progressOrb: true,
    composerWorkingBeam: true,
    sidebarRunningBeam: true,
    betaComposerPredict: true
  });
  for (const [key, lockedVal] of Object.entries(LOCKED_DISABLED_SETTINGS)) {
    assert.equal(normalized[key], lockedVal, `normalizeSettings must force ${key}=${JSON.stringify(lockedVal)}`);
  }
  assert.equal(normalized.progressOrb, true);
  assert.equal(normalized.composerWorkingBeam, true);
  assert.equal(normalized.sidebarRunningBeam, true);
  assert.equal(normalized.betaComposerPredict, true);

  const dir = mkdtempSync(join(tmpdir(), 'agy-custom-settings-'));
  try {
    const store = createSettingsStore(dir);
    const updated = store.set({
      multiAccount: true,
      autoCheckUpdates: true,
      proxyEnabled: true,
      externalSubagents: true,
      webdavEnabled: true,
      syncEnabled: true,
      betaThinkingTranslate: true,
      betaPromptEnhance: true,
      betaComposerPredict: true,
      composerWorkingBeam: true,
      sidebarRunningBeam: true,
      progressOrb: false
    });
    for (const [key, lockedVal] of Object.entries(LOCKED_DISABLED_SETTINGS)) {
      assert.equal(updated[key], lockedVal);
    }
    assert.equal(updated.betaComposerPredict, true);
    assert.equal(updated.composerWorkingBeam, true);
    assert.equal(updated.sidebarRunningBeam, true);
    assert.equal(updated.progressOrb, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('hooks.json and mcp_config.json unregister external subagent hooks and MCP servers', () => {
  const hooks = JSON.parse(readFileSync(new URL('../hooks.json', import.meta.url), 'utf8'));
  assert.equal(hooks['agy-powertools/external-wakeup']?.enabled, false);
  assert.deepEqual(hooks['agy-powertools/external-wakeup']?.PreToolUse, []);

  const mcp = JSON.parse(readFileSync(new URL('../mcp_config.json', import.meta.url), 'utf8'));
  assert.deepEqual(mcp.mcpServers, {});
});

test('native-ui.js defines Sci-Fi HUD ComposerTokenBar, model chip + thinking bars, HUD model dropdown, and dual HUD Quota Pods', () => {
  const src = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function ComposerTokenBar('));
  assert.ok(src.includes("'data-testid': 'agy-composer-token-bar'"));
  assert.ok(!src.includes('backdrop-filter:blur(12px)'));
  assert.ok(src.includes('backdrop-filter:blur(16px)'));
  assert.ok(src.includes('setInterval(periodicRefresh, 6000)'));
  assert.ok(src.includes('--agy-hud-accent:#0284C7'));
  assert.ok(src.includes('--agy-hud-accent:#00E5FF'));
  assert.ok(src.includes('@keyframes agy-hud-shimmer'));
  assert.ok(src.includes('@keyframes agy-hud-breathe'));
  assert.ok(src.includes('@keyframes agy-hud-wave'));
  assert.ok(src.includes('repeating-linear-gradient(90deg'));
  assert.ok(src.includes('prefers-reduced-motion:reduce'));
  assert.ok(src.includes("'data-testid': 'agy-token-bar-toggle'"));
  assert.ok(src.includes('agy-powertools-hud-collapsed'));
  assert.ok(src.includes("'data-testid': 'agy-hud-cache-led'"));
  assert.ok(src.includes('function SpeedWaveIcon('));
  assert.ok(src.includes("'data-testid': 'agy-token-bar-compact-btn'"));
  assert.ok(src.includes("triggerCompactInCard(card)"));
  assert.ok(src.includes("'/compact'"));
  assert.ok(!src.includes('agy-composer-quota-line'));
  assert.ok(!src.includes('agy-quota-bottom-line'));
  assert.ok(!src.includes('agy-quota-inline-bar'));
  // Model selector chip + 1-4 thinking energy bars + HUD dropdown panel
  assert.ok(src.includes('data-agy-model-family'));
  assert.ok(src.includes('data-agy-model-depth'));
  assert.ok(src.includes('[data-testid="model-selector-trigger"][data-agy-model-depth="4"]::after'));
  assert.ok(src.includes('[data-testid="model-selector-panel"], .agy-hud-model-panel'));
  assert.ok(src.includes('agy-hud-model-panel'));
  assert.ok(!src.includes('[data-agy-row-family]::before'), 'model rows should not render blue status dots');
  assert.ok(!src.includes('@keyframes agy-hud-dot-pulse'));
  // Dual HUD Quota Pods
  assert.ok(src.includes("'data-testid': 'agy-composer-quota-strip'"));
  assert.ok(src.includes('agy-quota-pod'));
  assert.ok(src.includes('agy-quota-pod-bar'));
  assert.ok(src.includes('agy-quota-pod-fill'));
  assert.ok(src.includes('function QuotaBrandIcon('));
  assert.ok(src.includes("'data-testid': 'agy-quota-icon-antigravity'"));
  assert.ok(src.includes("'data-testid': 'agy-quota-icon-claude'"));
  assert.ok(src.includes('.agy-composer-footer > [data-agy-powertools-root="ring"]{margin-left:auto;margin-right:6px;flex-shrink:0}'));
  assert.ok(src.includes('actualTokenBars >= expectedTokenBars') || src.includes('actualTokenBars>=expectedTokenBars'));
  assert.ok(!src.includes("const actualRings = document.querySelectorAll('[data-testid=\"agy-context-ring-trigger\"]').length;"));
  assert.ok(src.includes('tabular-nums'));
  assert.ok(src.includes('[data-testid="agy-composer-quota-popover"]'));
  assert.ok(src.includes("'data-testid': 'agy-composer-quota-updated-at'"));
  assert.ok(src.includes('--agy-q-high:#00F5A0'));
  assert.ok(src.includes('function requestQuotaRefresh('));
  assert.ok(src.includes('function scheduleTurnFinishQuotaRefresh('));
  assert.ok(src.includes('const autoUpdateEnabled = () => false;'));
  assert.ok(src.includes('const switcherActive = false;'));
});

test('formatRelativeQuotaTime formats <10s, <60s, and >=60s accurately in zh and en', () => {
  const base = 1_700_000_000_000;
  assert.equal(formatRelativeQuotaTime(base, base + 4_000, 'zh-CN'), '刚刚');
  assert.equal(formatRelativeQuotaTime(base, base + 9_999, 'zh-CN'), '刚刚');
  assert.equal(formatRelativeQuotaTime(base, base + 10_000, 'zh-CN'), '10s前');
  assert.equal(formatRelativeQuotaTime(base, base + 59_000, 'zh-CN'), '59s前');
  assert.equal(formatRelativeQuotaTime(base, base + 60_000, 'zh-CN'), '1m前');
  assert.equal(formatRelativeQuotaTime(base, base + 185_000, 'zh-CN'), '3m前');
  assert.equal(formatRelativeQuotaTime(base, base + 3_600_000, 'zh-CN'), '1h前');
  assert.equal(formatRelativeQuotaTime(base, base + 5_000, 'en'), 'just now');
  assert.equal(formatRelativeQuotaTime(base, base + 25_000, 'en'), '25s ago');
  assert.equal(formatRelativeQuotaTime(base, base + 120_000, 'en'), '2m ago');
});

test('createQuotaRefreshController enforces single-flight lock, 12s auto cooldown, hover/focus staleness, manual priority, and turn-finish 1.5s + 4s single retry', async () => {
  let clock = 100_000;
  let calls = [];
  let pendingResolve = null;
  let fingerprint = 'gemini:5h=0.9000';
  const timers = new Map();
  let nextTimerId = 1;
  const setTimer = (fn, ms) => {
    const id = nextTimerId++;
    timers.set(id, { fn, runAt: clock + ms });
    return id;
  };
  const clearTimer = id => { timers.delete(id); };
  const flushTimers = async advanceMs => {
    clock += advanceMs;
    for (const [id, entry] of [...timers.entries()]) {
      if (entry.runAt <= clock) {
        timers.delete(id);
        entry.fn();
      }
    }
    await new Promise(r => setImmediate(r));
  };

  const ctrl = createQuotaRefreshController({
    now: () => clock,
    setTimer,
    clearTimer,
    getFingerprint: () => fingerprint,
    fetcher: ({ reason, force, bypassCooldown }) => {
      calls.push({ reason, force, bypassCooldown, at: clock });
      if (reason === 'hold') {
        return new Promise(resolve => { pendingResolve = resolve; });
      }
      if (reason === 'fail-test') {
        return Promise.reject(new Error('network down'));
      }
      return Promise.resolve({ ok: true });
    }
  });

  // 1. Single-flight lock: concurrent requests coalesce to the exact same in-flight promise
  const p1 = ctrl.request('hold');
  const p2 = ctrl.request('manual');
  assert.equal(p1, p2);
  assert.equal(ctrl.getState().refreshing, true);
  await Promise.resolve();
  assert.equal(calls.length, 1);
  pendingResolve({ ok: true });
  await p1;
  assert.equal(ctrl.getState().refreshing, false);
  assert.equal(ctrl.getState().lastSuccessAt, 100_000);

  // 2. Auto cooldown (12s): auto trigger within 12s is skipped
  clock += 5_000;
  const skippedCooldown = await ctrl.request('poll');
  assert.equal(skippedCooldown.skipped, true);
  assert.equal(skippedCooldown.reason, 'cooldown');
  assert.equal(calls.length, 1);

  // 3. Manual refresh skips 12s cooldown immediately
  const manualRes = await ctrl.request('manual');
  assert.equal(manualRes.ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls.at(-1).bypassCooldown, true);
  assert.equal(ctrl.getState().lastSuccessAt, 105_000);

  // 4. Hover stale check (20s): skipped at +15s, runs at +21s
  clock += 15_000; // 120_000 (15s since lastSuccessAt 105_000)
  const hoverEarly = await ctrl.request('hover');
  assert.equal(hoverEarly.skipped, true);
  assert.equal(hoverEarly.reason, 'fresh');
  clock += 6_000; // 126_000 (21s since 105_000)
  const hoverDue = await ctrl.request('hover');
  assert.equal(hoverDue.ok, true);
  assert.equal(calls.length, 3);

  // 5. Focus stale check (30s): skipped at +20s, runs at +31s
  clock += 20_000; // 146_000
  const focusEarly = await ctrl.request('focus');
  assert.equal(focusEarly.skipped, true);
  clock += 11_000; // 157_000 (31s since 126_000)
  const focusDue = await ctrl.request('focus');
  assert.equal(focusDue.ok, true);
  assert.equal(calls.length, 4);

  // 6. Failure preserves previous lastSuccessAt and records lastError
  clock += 15_000; // 172_000
  const failRes = await ctrl.request('fail-test');
  assert.equal(failRes.ok, false);
  assert.equal(ctrl.getState().lastSuccessAt, 157_000);
  assert.equal(ctrl.getState().lastError, 'network down');

  // 7. Turn finish: 1500ms delay + 4000ms single retry when fingerprint unchanged
  clock += 15_000; // 187_000 (clear of 12s cooldown)
  const beforeCalls = calls.length;
  ctrl.onTurnFinished();
  await flushTimers(1_400);
  assert.equal(calls.length, beforeCalls); // not fired yet
  await flushTimers(100); // 1500ms reached
  assert.equal(calls.length, beforeCalls + 1);
  assert.equal(calls.at(-1).reason, 'turn-finish');
  // Fingerprint unchanged -> single retry fires at +4000ms
  await flushTimers(3_900);
  assert.equal(calls.length, beforeCalls + 1);
  await flushTimers(100); // 4000ms reached
  assert.equal(calls.length, beforeCalls + 2);
  assert.equal(calls.at(-1).reason, 'turn-retry');
  // No second retry even after waiting another 10s
  await flushTimers(10_000);
  assert.equal(calls.length, beforeCalls + 2);

  ctrl.dispose();
});

function createMiniDom() {
  const splitSelectors = sel => String(sel || '').split(',').map(s => s.trim()).filter(Boolean);
  const matchesSimple = (el, part) => {
    if (!el || el.nodeType !== 1) return false;
    let rest = part.trim();
    if (!rest) return false;
    if (rest.startsWith(':scope > ')) rest = rest.slice(9).trim();
    const tagMatch = rest.match(/^([a-zA-Z][\w-]*)/);
    if (tagMatch) {
      if (el.tagName.toLowerCase() !== tagMatch[1].toLowerCase()) return false;
      rest = rest.slice(tagMatch[0].length);
    }
    const tokenRe = /(\.[a-zA-Z0-9_-]+|\[[^\]]+\])/g;
    let m;
    while ((m = tokenRe.exec(rest)) !== null) {
      const tok = m[1];
      if (tok.startsWith('.')) {
        if (!el.classList.contains(tok.slice(1))) return false;
      } else {
        const inner = tok.slice(1, -1);
        const eq = inner.indexOf('=');
        if (eq === -1) {
          if (!el.hasAttribute(inner)) return false;
        } else {
          let attr = inner.slice(0, eq);
          let op = '=';
          if (attr.endsWith('^')) { op = '^='; attr = attr.slice(0, -1); }
          const want = inner.slice(eq + 1).replace(/^["']|["']$/g, '');
          const got = el.getAttribute(attr);
          if (got === null) return false;
          if (op === '=' && got !== want) return false;
          if (op === '^=' && !got.startsWith(want)) return false;
        }
      }
    }
    return true;
  };
  const matchesSelector = (el, sel) => splitSelectors(sel).some(group => {
    const parts = group.replace(/:scope\s*>\s*/g, '').split(/\s+/).filter(Boolean);
    if (!parts.length) return false;
    if (!matchesSimple(el, parts[parts.length - 1])) return false;
    let cur = el.parentElement;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (cur && !matchesSimple(cur, parts[i])) cur = cur.parentElement;
      if (!cur) return false;
      cur = cur.parentElement;
    }
    return true;
  });

  const makeText = value => ({ nodeType: 3, nodeValue: String(value), get textContent() { return this.nodeValue; }, set textContent(v) { this.nodeValue = String(v); }, parentElement: null });
  const makeEl = (tag, attrs = {}) => {
    const attrMap = new Map();
    const listeners = new Map();
    const styleProps = new Map();
    const classes = new Set();
    const el = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      parentElement: null,
      childNodes: [],
      get children() { return this.childNodes.filter(n => n.nodeType === 1); },
      get isConnected() {
        let cur = this;
        while (cur) { if (cur === doc.documentElement || cur === doc.body || cur === doc.head) return true; cur = cur.parentElement; }
        return false;
      },
      get className() { return [...classes].join(' '); },
      set className(v) { classes.clear(); for (const c of String(v || '').split(/\s+/).filter(Boolean)) classes.add(c); },
      classList: {
        add(...cs) { for (const c of cs) classes.add(c); },
        remove(...cs) { for (const c of cs) classes.delete(c); },
        contains(c) { return classes.has(c); }
      },
      dataset: new Proxy({}, {
        get(_, prop) {
          const attr = 'data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
          return attrMap.has(attr) ? attrMap.get(attr) : undefined;
        },
        set(_, prop, val) {
          const attr = 'data-' + String(prop).replace(/[A-Z]/g, m => '-' + m.toLowerCase());
          attrMap.set(attr, String(val));
          return true;
        }
      }),
      style: {
        setProperty(k, v) { styleProps.set(k, String(v)); },
        getPropertyValue(k) { return styleProps.get(k) || ''; },
        removeProperty(k) { styleProps.delete(k); }
      },
      get textContent() { return this.childNodes.map(n => n.textContent || '').join(''); },
      set textContent(v) {
        for (const c of this.childNodes) c.parentElement = null;
        this.childNodes = v === '' || v == null ? [] : [makeText(v)];
        if (this.childNodes[0]) this.childNodes[0].parentElement = this;
      },
      setAttribute(k, v) { if (k === 'class') this.className = v; else attrMap.set(k, String(v)); },
      getAttribute(k) { if (k === 'class') return this.className; return attrMap.has(k) ? attrMap.get(k) : null; },
      hasAttribute(k) { return k === 'class' ? classes.size > 0 : attrMap.has(k); },
      removeAttribute(k) { if (k === 'class') classes.clear(); else attrMap.delete(k); },
      toggleAttribute(k, force) { const next = force === undefined ? !this.hasAttribute(k) : Boolean(force); if (next) this.setAttribute(k, ''); else this.removeAttribute(k); return next; },
      appendChild(child) {
        if (child.parentElement) {
          const idx = child.parentElement.childNodes.indexOf(child);
          if (idx >= 0) child.parentElement.childNodes.splice(idx, 1);
        }
        child.parentElement = this;
        this.childNodes.push(child);
        return child;
      },
      append(...nodes) { for (const n of nodes) this.appendChild(typeof n === 'string' ? makeText(n) : n); },
      insertBefore(node, ref) {
        if (!ref) return this.appendChild(node);
        const idx = this.childNodes.indexOf(ref);
        if (idx === -1) return this.appendChild(node);
        node.parentElement = this;
        this.childNodes.splice(idx, 0, node);
        return node;
      },
      remove() {
        if (!this.parentElement) return;
        const idx = this.parentElement.childNodes.indexOf(this);
        if (idx >= 0) this.parentElement.childNodes.splice(idx, 1);
        this.parentElement = null;
      },
      contains(other) {
        let cur = other;
        while (cur) { if (cur === this) return true; cur = cur.parentElement; }
        return false;
      },
      matches(sel) { return matchesSelector(this, sel); },
      closest(sel) { let cur = this; while (cur) { if (cur.nodeType === 1 && cur.matches(sel)) return cur; cur = cur.parentElement; } return null; },
      querySelectorAll(sel) {
        const res = [];
        const walk = node => {
          for (const c of node.childNodes) {
            if (c.nodeType !== 1) continue;
            if (c.matches(sel)) res.push(c);
            walk(c);
          }
        };
        walk(this);
        return res;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      addEventListener(type, fn, opts) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
        if (opts?.signal) opts.signal.addEventListener('abort', () => this.removeEventListener(type, fn));
      },
      removeEventListener(type, fn) {
        const arr = listeners.get(type);
        if (!arr) return;
        const idx = arr.indexOf(fn);
        if (idx >= 0) arr.splice(idx, 1);
      },
      dispatchEvent(ev) {
        const event = ev || { type: '' };
        event.target ??= this;
        let stopped = false;
        const origStop = event.stopPropagation?.bind(event);
        event.stopPropagation = () => { stopped = true; origStop?.(); };
        event.preventDefault ??= () => {};
        const chain = [];
        for (let cur = this; cur; cur = cur.parentElement) chain.push(cur);
        chain.push(doc);
        for (const node of chain) {
          event.currentTarget = node;
          for (const fn of [...(node._listeners?.get(event.type) || [])]) fn(event);
          if (stopped || event.bubbles === false) break;
        }
        return true;
      },
      click() { this.dispatchEvent({ type: 'click', bubbles: true, cancelable: true }); },
      focus() {},
      getBoundingClientRect() { return { left: 10, top: 10, width: 200, height: 30 }; },
      _listeners: listeners
    };
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  const docListeners = new Map();
  const doc = {
    readyState: 'complete',
    documentElement: null,
    head: null,
    body: null,
    _listeners: docListeners,
    createElement: tag => makeEl(tag),
    querySelectorAll: sel => doc.documentElement.querySelectorAll(sel),
    querySelector: sel => doc.documentElement.querySelector(sel),
    addEventListener(type, fn, opts) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
      if (opts?.signal) opts.signal.addEventListener('abort', () => {
        const arr = docListeners.get(type);
        const idx = arr ? arr.indexOf(fn) : -1;
        if (idx >= 0) arr.splice(idx, 1);
      });
    }
  };
  doc.documentElement = makeEl('html');
  doc.head = makeEl('head');
  doc.body = makeEl('body');
  doc.documentElement.append(doc.head, doc.body);
  return { doc, makeEl };
}

test('model selector thinking effort dock syncs bidirectionally, ignores other models open submenus, handles google-symbols/descriptions, and snaps back unsupported tiers', async () => {
  const nativeUiSrc = readFileSync(new URL('../lib/native-ui.js', import.meta.url), 'utf8');
  const { doc, makeEl } = createMiniDom();

  const makeRow = (modelKey, label, effortText, extraTexts = []) => {
    const row = makeEl('div', { role: 'menuitem', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'data-model': modelKey });
    const nameSpan = makeEl('span'); nameSpan.textContent = label;
    const effortSpan = makeEl('span', { class: 'effort-badge' }); effortSpan.textContent = effortText;
    row.append(nameSpan, effortSpan);
    for (const txt of extraTexts) {
      const sp = makeEl('span'); sp.textContent = txt;
      row.appendChild(sp);
    }
    const infoIcon = makeEl('span', { class: 'google-symbols' }); infoIcon.textContent = 'info';
    const chev = makeEl('span', { class: 'google-symbols' }); chev.textContent = 'chevron_right';
    row.append(infoIcon, chev);
    return { row, effortSpan };
  };

  const trigger = makeEl('button', { 'data-testid': 'model-selector-trigger', 'aria-expanded': 'true' });
  const setTriggerText = (modelLabel, effortText) => {
    trigger.textContent = '';
    const s1 = makeEl('span'); s1.textContent = modelLabel;
    const s2 = makeEl('span'); s2.textContent = effortText;
    const ico = makeEl('span', { class: 'google-symbols' }); ico.textContent = 'keyboard_arrow_down';
    trigger.append(s1, s2, ico);
  };
  setTriggerText('Gemini Neon', '极高');
  doc.body.appendChild(trigger);

  const panel = makeEl('div', { 'data-testid': 'model-selector-panel', role: 'menu' });
  const neon = makeRow('neon', 'Gemini Neon', '极高', ['新']);
  const carbon = makeRow('carbon', 'Gemini Carbon', '中');
  const orch = makeRow('orchestrator', 'Orchestrator', 'Gemini Neon 高', ['新功能']);
  const claude = makeRow('claude', 'Claude Sonnet 5.5', '中');
  const usageRow = makeEl('div', { role: 'menuitem' }); usageRow.textContent = '查看用量';
  panel.append(neon.row, carbon.row, orch.row, claude.row, usageRow);
  doc.body.appendChild(panel);

  const wait = ms => new Promise(r => setTimeout(r, ms));
  let claudeClicks = 0;
  let neonClicks = [];

  const mountSubmenu = (row, modelKey, tiers) => {
    for (const old of doc.querySelectorAll('[data-test-sub]')) old.remove();
    for (const r of doc.querySelectorAll('[data-model]')) r.setAttribute('aria-expanded', 'false');
    row.setAttribute('aria-expanded', 'true');
    const sub = makeEl('div', { role: 'menu', 'data-test-sub': modelKey, 'data-testid': 'context-menu-submenu-popup' });
    for (const tier of tiers) {
      const item = makeEl('div', { role: 'menuitemradio' });
      const chk = makeEl('span', { class: 'google-symbols' }); chk.textContent = 'check';
      const titleDiv = makeEl('div'); titleDiv.textContent = tier.label;
      const descDiv = makeEl('div'); descDiv.textContent = tier.desc;
      item.append(chk, titleDiv, descDiv);
      item.addEventListener('click', () => {
        if (modelKey === 'claude') {
          claudeClicks++;
        } else if (modelKey === 'neon') {
          neonClicks.push(tier.label);
          neon.effortSpan.textContent = tier.label;
          setTriggerText('Gemini Neon', tier.label);
        }
        row.setAttribute('aria-expanded', 'false');
        sub.remove();
      });
      sub.appendChild(item);
    }
    doc.body.appendChild(sub);
    return sub;
  };

  let neonTiers = [
    { label: '低', desc: '快速响应' },
    { label: '中', desc: '平衡速度与深度' },
    { label: '高', desc: '深入分析' },
    { label: '极高', desc: '最高推理强度' }
  ];
  neon.row.addEventListener('pointerenter', () => mountSubmenu(neon.row, 'neon', neonTiers));
  neon.row.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight') mountSubmenu(neon.row, 'neon', neonTiers); });

  class FakeEvent {
    constructor(type, opts = {}) { Object.assign(this, { type, bubbles: true, cancelable: true }, opts); }
    preventDefault() {}
    stopPropagation() {}
  }
  const win = { addEventListener() {}, removeEventListener() {} };
  const ctx = vm.createContext({
    window: win,
    document: doc,
    location: { pathname: '/' },
    navigator: {},
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    MutationObserver: class { observe() {} disconnect() {} },
    Event: FakeEvent,
    MouseEvent: FakeEvent,
    PointerEvent: FakeEvent,
    KeyboardEvent: FakeEvent,
    AbortController,
    React: { createElement() { return {}; } },
    ReactDOM: { createRoot() { return { render() {}, unmount() {} }; } },
    HC() {},
    __agyNativeAdapter: { wrap() {} },
    __agyInitialSettings: { enabled: true, language: 'zh-CN' },
    setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}
  });

  vm.runInContext(nativeUiSrc, ctx);
  try {
    // 1. Initial sync: ONLY Gemini Neon is active, and effort dock reflects 极高 (level 4), NOT 中
    const dock = doc.querySelector('[data-agy-effort-dock="true"]');
    assert.ok(dock, 'effort dock should mount inside model selector panel');
    assert.equal(neon.row.getAttribute('data-agy-row-active'), 'true');
    assert.equal(claude.row.hasAttribute('data-agy-row-active'), false);
    assert.equal(dock.getAttribute('data-agy-effort-level'), '4');
    assert.equal(dock.querySelector('.agy-hud-effort-val').textContent, '极高');
    assert.equal(dock.querySelector('.agy-hud-effort-stop[data-active="true"]').textContent, '极高');
    assert.equal(trigger.getAttribute('data-agy-model-depth'), '4');

    // 2. Wrong-submenu protection: Claude Sonnet 5.5's submenu is open when user clicks "中" on dock
    mountSubmenu(claude.row, 'claude', [
      { label: '低', desc: '低' },
      { label: '中', desc: '中' },
      { label: '高', desc: '高' }
    ]);
    const medBtn = [...dock.querySelectorAll('.agy-hud-effort-stop')].find(b => b.textContent === '中');
    medBtn.click();
    await wait(260);
    assert.equal(claudeClicks, 0, 'dock must NOT click another model open submenu');
    assert.deepEqual(neonClicks, ['中'], 'dock should open active model submenu and click 中');
    assert.equal(neon.effortSpan.textContent, '中');
    assert.equal(trigger.getAttribute('data-agy-model-depth'), '2');
    assert.equal(dock.getAttribute('data-agy-effort-level'), '2');
    assert.equal(dock.querySelector('.agy-hud-effort-val').textContent, '中');

    // 3. Native -> Dock sync: user picks "极高" in native submenu -> dock updates to 极高
    const nativeSub = mountSubmenu(neon.row, 'neon', neonTiers);
    const xhighItem = [...nativeSub.querySelectorAll('[role="menuitemradio"]')].find(el => el.textContent.includes('极高'));
    xhighItem.click();
    await wait(280);
    assert.equal(trigger.getAttribute('data-agy-model-depth'), '4');
    assert.equal(dock.getAttribute('data-agy-effort-level'), '4');
    assert.equal(dock.querySelector('.agy-hud-effort-val').textContent, '极高');

    // 4. Unsupported tier snap-back: if active model submenu only has 低/中/高 and user clicks 极高 when currently 中
    neon.effortSpan.textContent = '中';
    setTriggerText('Gemini Neon', '中');
    neonTiers = [
      { label: '低', desc: '快速' },
      { label: '中', desc: '均衡' },
      { label: '高', desc: '深度' }
    ];
    trigger.click();
    await wait(120);
    assert.equal(dock.getAttribute('data-agy-effort-level'), '2');
    const xhighBtn = [...dock.querySelectorAll('.agy-hud-effort-stop')].find(b => b.textContent === '极高');
    xhighBtn.click();
    await wait(160);
    assert.equal(dock.getAttribute('data-agy-effort-level'), '2', 'dock should snap back when tier is unsupported');
    assert.equal(dock.querySelector('.agy-hud-effort-val').textContent, '中');
  } finally {
    ctx.__agyPowertools?.dispose?.();
  }
});
