import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { appearanceRuntime, appearanceBootstrap } from '../src/lib/appearance.mjs';

function browser({ dark = false, cookie = '' } = {}) {
  const classes = new Set();
  const properties = new Map();
  const root = { classList: { toggle: (name, on) => on ? classes.add(name) : classes.delete(name) }, style: { setProperty: (name, value) => properties.set(name, value) } };
  const context = vm.createContext({ document: { cookie, documentElement: root }, window: { matchMedia: () => ({ matches: dark }) }, location: { protocol: 'https:' } });
  const runtime = vm.runInContext(`(${appearanceRuntime.toString()})()`, context);
  return { context, runtime, root, classes, properties };
}

test('first paint follows system preference without storage', () => {
  for (const dark of [false, true]) {
    const b = browser({ dark });
    vm.runInContext(appearanceBootstrap, b.context);
    assert.equal(b.classes.has('dashboard-dark'), dark);
    assert.equal(b.root.style.colorScheme, dark ? 'dark' : 'light');
  }
});

test('saved explicit preference overrides the opposite OS preference', () => {
  for (const theme of ['light', 'dark']) {
    const b = browser({ dark: theme === 'light', cookie: `pbs_appearance_v1=${encodeURIComponent(JSON.stringify({ appearance: { theme }, explicit: true }))}` });
    vm.runInContext(appearanceBootstrap, b.context);
    assert.equal(b.classes.has('dashboard-dark'), theme === 'dark');
    assert.equal(b.runtime.read().explicit, true);
  }
});

test('malformed storage and invalid settings fall back safely', () => {
  const b = browser({ dark: true, cookie: 'pbs_appearance_v1=%broken' });
  assert.equal(b.runtime.read().appearance.theme, 'system');
  assert.equal(b.runtime.normalize(null).accent_color, '#2563eb');
  assert.equal(b.runtime.normalize({ accent_color: 'red;display:none', compact_mode: 'yes' }).compact_mode, false);
  b.runtime.apply(b.runtime.read().appearance);
  assert.equal(b.classes.has('dashboard-dark'), true);
});

test('cookie persistence survives localStorage clearing and keeps compact/accent settings', () => {
  const b = browser();
  b.runtime.write({ theme: 'dark', accent_color: '#059669', compact_mode: true }, true);
  b.context.localStorage = { clear() {} };
  b.context.localStorage.clear();
  const saved = b.runtime.read();
  b.runtime.apply(saved.appearance);
  assert.equal(saved.explicit, true);
  assert.equal(b.classes.has('dashboard-compact'), true);
  assert.equal(b.properties.get('--accent'), '#059669');
  assert.match(b.context.document.cookie, /SameSite=Lax; Secure/);
});

test('unavailable cookies do not prevent theme switching', () => {
  const b = browser();
  Object.defineProperty(b.context.document, 'cookie', { get() { throw Error('blocked'); }, set() { throw Error('blocked'); } });
  assert.equal(b.runtime.read().explicit, false);
  assert.doesNotThrow(() => b.runtime.write({ theme: 'dark' }, true));
  assert.equal(b.runtime.apply({ theme: 'dark' }), 'dark');
});

test('custom accent uses contrasting text and reset removes compact mode', () => {
  const b = browser();
  b.runtime.apply({ theme: 'dark', accent_color: '#ffffff', compact_mode: true });
  assert.equal(b.properties.get('--color-on-accent'), '#000000');
  b.runtime.apply({ theme: 'light', accent_color: '#000000', compact_mode: false });
  assert.equal(b.properties.get('--color-on-accent'), '#ffffff');
  assert.equal(b.classes.has('dashboard-compact'), false);
  assert.equal(b.classes.has('dashboard-dark'), false);
});

test('extreme custom accents produce readable link text in either theme', () => {
  const luminance = hex => {
    const channels = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  };
  const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
  for (const theme of ['light', 'dark']) {
    for (const accent of ['#ffffff', '#000000', '#2563eb', '#7c3aed', '#059669', '#dc2626', '#d97706', '#0891b2', '#777777']) {
      const b = browser();
      b.runtime.apply({ theme, accent_color: accent });
      assert.ok(contrast(b.properties.get('--color-accent-text'), theme === 'dark' ? '#273549' : '#f8fafc') >= 4.5, `${theme} text ${accent}`);
      assert.ok(contrast(b.properties.get('--color-on-accent'), accent) >= 4.5, `${theme} button ${accent}`);
    }
  }
});
