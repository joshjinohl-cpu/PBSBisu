// Map settings UI sections to the existing, normalized database columns.
const fields = {
  store_info: { store_name: 'store_name', tagline: 'tagline', email: 'email', phone: 'phone', address: 'address', website: 'website' },
  notifications: { new_order: 'notif_new_order', low_stock: 'notif_low_stock', new_customer: 'notif_new_customer', daily_report: 'notif_daily_report', system_alerts: 'notif_system_alerts', email_notifs: 'notif_email' },
  appearance: { theme: 'theme', accent_color: 'accent_color', compact_mode: 'compact_mode' },
  delivery: { fee: 'fee', policy: 'policy', enabled: 'enabled' },
};

export function settingsSection(row, section) {
  if (!fields[section]) throw new Error('Unknown settings section');
  const source = section === 'delivery' ? row?.delivery : row;
  return Object.fromEntries(Object.entries(fields[section])
    .filter(([, column]) => source?.[column] !== undefined && source?.[column] !== null)
    .map(([key, column]) => [key, source[column]]));
}

export function settingsUpdate(section, payload) {
  if (!fields[section]) throw new Error('Unknown settings section');
  const columns = Object.fromEntries(Object.entries(fields[section])
    .filter(([key]) => payload[key] !== undefined)
    .map(([key, column]) => [column, payload[key]]));
  return section === 'delivery' ? { delivery: columns } : columns;
}
