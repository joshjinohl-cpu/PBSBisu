import test from 'node:test';
import assert from 'node:assert/strict';
import { settingsSection, settingsUpdate } from '../src/lib/settingsFields.mjs';

test('appearance uses the existing flat columns and keeps false values', () => {
  const value = { theme: 'dark', accent_color: '#123456', compact_mode: false };
  assert.deepEqual(settingsUpdate('appearance', value), value);
  assert.deepEqual(settingsSection(value, 'appearance'), value);
});
test('notification names round-trip to the actual database column names', () => {
  const value = { new_order: false, email_notifs: true, low_stock: true };
  const columns = { notif_new_order: false, notif_email: true, notif_low_stock: true };
  assert.deepEqual(settingsUpdate('notifications', value), columns);
  assert.deepEqual(settingsSection(columns, 'notifications'), value);
});
test('store fields are flat, whitelist payloads, and preserve empty strings', () => {
  assert.deepEqual(settingsUpdate('store_info', { store_name: 'Demo', tagline: '', id: 99 }), { store_name: 'Demo', tagline: '' });
  assert.deepEqual(settingsSection({ store_name: 'Demo', tagline: '', email: null }, 'store_info'), { store_name: 'Demo', tagline: '' });
});
test('delivery remains the existing JSONB field', () => {
  const value = { fee: 0, enabled: false, policy: 'Pickup' };
  assert.deepEqual(settingsUpdate('delivery', value), { delivery: value });
  assert.deepEqual(settingsSection({ delivery: value }, 'delivery'), value);
});
test('unknown sections cannot become arbitrary database columns', () => {
  assert.throws(() => settingsUpdate('unexpected', {}));
  assert.throws(() => settingsSection({}, 'unexpected'));
});
