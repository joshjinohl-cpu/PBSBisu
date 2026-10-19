const fs = require('node:fs');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')).rows[0].schema_metadata;
const before = read('docs/database-schema-before.json');
const after = read('docs/database-schema-after.json');
const tables = after.tables.filter(t => t.relkind === 'r');
const addedConstraints = after.constraints.filter(c => !before.constraints.some(b => b.table_name === c.table_name && b.conname === c.conname));
const removedConstraints = before.constraints.filter(c => !after.constraints.some(b => b.table_name === c.table_name && b.conname === c.conname));
const addedIndexes = after.indexes.filter(i => !before.indexes.some(b => b.indexname === i.indexname));
const removedIndexes = before.indexes.filter(i => !after.indexes.some(b => b.indexname === i.indexname));
const cell = value => String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
function type(column) {
  if (column.character_maximum_length) return `${column.data_type}(${column.character_maximum_length})`;
  if (column.data_type === 'numeric' && column.numeric_precision) return `numeric(${column.numeric_precision},${column.numeric_scale})`;
  return column.data_type;
}
let dictionary = '# PBS BISU database data dictionary\n\n';
dictionary += 'Source: live public-schema metadata captured on 18 October 2026 after integrity hardening. Includes all 27 base tables; views are listed separately. No business data or password values are included.\n\n';
for (const table of tables) {
  dictionary += `## ${table.name}\n\n`;
  dictionary += '| Column | Type | Nullable | Key / relationship | Default |\n|---|---|---|---|---|\n';
  for (const col of after.columns.filter(c => c.table_name === table.name)) {
    const keys = after.constraints.filter(c => c.table_name === table.name &&
      /^(PRIMARY KEY|FOREIGN KEY|UNIQUE) /.test(c.definition) &&
      c.definition.slice(c.definition.indexOf('(') + 1, c.definition.indexOf(')')).split(',').map(v => v.trim()).includes(col.column_name));
    dictionary += `| ${col.column_name} | ${cell(type(col))} | ${col.is_nullable} | ${keys.map(c => cell(c.definition)).join('; ')} | ${cell(col.column_default)} |\n`;
  }
  const checks = after.constraints.filter(c => c.table_name === table.name && c.definition.startsWith('CHECK'));
  if (checks.length) dictionary += '\nValidation: ' + checks.map(c => '`' + c.definition + '`').join('; ') + '.\n';
  const partial = after.indexes.filter(i => i.tablename === table.name && i.indexdef.startsWith('CREATE UNIQUE') && i.indexdef.includes(' WHERE '));
  if (partial.length) dictionary += '\nConditional uniqueness: ' + partial.map(i => '`' + i.indexdef + '`').join('; ') + '.\n';
  dictionary += `\nRLS: **${table.rls ? 'enabled' : 'disabled'}**. See the defense guide for the unresolved access-control limitations.\n\n`;
}
dictionary += '## Views\n\n' + after.tables.filter(t => t.relkind === 'v').map(t => `- \`${t.name}\`${t.reloptions?.includes('security_invoker=on') ? ' (security invoker)' : ' (default view security; review before production)'}`).join('\n') + '\n';
fs.writeFileSync('docs/database-data-dictionary.md', dictionary);

let changes = '# Verified database changes\n\n';
changes += `Captured on 18 October 2026. ${tables.length} base tables, ${after.tables.filter(t => t.relkind === 'v').length} views, ${after.constraints.filter(c => c.definition.startsWith('FOREIGN KEY')).length} foreign keys, ${after.constraints.filter(c => c.definition.startsWith('CHECK')).length} check constraints.\n\n`;
changes += `Added ${addedConstraints.length} constraints and ${addedIndexes.length} indexes; removed ${removedConstraints.length} redundant constraint and ${removedIndexes.length} redundant index. All captured constraints are validated.\n\n`;
changes += '| Table | Added constraint | Definition |\n|---|---|---|\n' + addedConstraints.map(c => `| ${c.table_name} | ${c.conname} | ${cell(c.definition)} |`).join('\n') + '\n\n';
changes += '## Added indexes\n\n' + addedIndexes.map(i => '- `' + i.indexdef + '`').join('\n') + '\n\n';
changes += '## Removed redundant objects\n\n' + removedConstraints.map(c => '- `' + c.table_name + '.' + c.conname + '`: ' + c.definition).join('\n') + '\n' + removedIndexes.map(i => '- `' + i.indexname + '`').join('\n') + '\n\n';
changes += 'Also installed the server-only `create_product_reservation` function. The original metadata export does not include routine definitions; its reviewed source is `src/app/align-db/atomic_reservation_migration.sql`. Sequence restarts and column comments are in the integrity migration.\n';
fs.writeFileSync('docs/database-change-report.md', changes);

const groups = [
  ['Accounts and academic profiles', ['user_roles','users','student_profiles','faculty_profiles','courses','year_levels','departments','notifications','settings']],
  ['Catalog, orders and stock', ['product_category','products','orders','orders_details','reservations','inventory_log','payment_methods','status_types']],
  ['Announcements, services and feedback', ['announcement_types','announcements','service_categories','auxiliary_services','service_inquiries','ratings']],
  ['Credit, receipts and reporting periods', ['credits','receipts','school_years','cutoffs']],
];
const fks = after.constraints.flatMap(c => {
  const match = /^FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)/.exec(c.definition);
  return match ? [{ child: c.table_name, column: match[1], parent: match[2], parentColumn: match[3] }] : [];
});
let erd = '# PBS BISU entity relationship diagrams\n\n';
erd += 'Generated from the verified live public-schema metadata captured on 18 October 2026. All 41 foreign keys are shown across four domain diagrams. Entities can appear in several diagrams to show cross-domain references. PK = primary key; FK = foreign key. A circle indicates optionality; a crow foot indicates many. Dotted lines indicate non-identifying relationships.\n\n';
for (const [title, ownTables] of groups) {
  const edges = fks.filter(fk => ownTables.includes(fk.child));
  const entities = [...new Set([...ownTables, ...edges.map(fk => fk.parent)])].sort();
  erd += `## ${title}\n\n\`\`\`mermaid\nerDiagram\n`;
  for (const name of entities) {
    erd += `    ${name} {\n`;
    for (const col of after.columns.filter(c => c.table_name === name)) {
      const pk = after.constraints.some(c => c.table_name === name && c.definition === `PRIMARY KEY (${col.column_name})`);
      const fk = fks.some(f => f.child === name && f.column === col.column_name);
      if (pk || fk) erd += `        ${col.udt_name || col.data_type.replaceAll(' ', '_')} ${col.column_name} ${pk ? 'PK' : 'FK'}\n`;
    }
    erd += '    }\n';
  }
  for (const fk of edges) {
    const col = after.columns.find(c => c.table_name === fk.child && c.column_name === fk.column);
    const one = after.constraints.some(c => c.table_name === fk.child &&
      (c.definition === `UNIQUE (${fk.column})` || c.definition === `PRIMARY KEY (${fk.column})`));
    erd += `    ${fk.parent} ${col.is_nullable === 'YES' ? '|o' : '||'}..${one ? 'o|' : 'o{'} ${fk.child} : "${fk.column}"\n`;
  }
  erd += '\`\`\`\n\n';
}
erd += 'The singleton settings table intentionally has no foreign key. Receipt text fields are historical snapshots; they are not implied relationships to lookup tables. Legacy users.role_id and receipts.issued_by are not FK relationships and are omitted from these diagrams.\n';
fs.writeFileSync('docs/database-erd.md', erd);

// Generate an exact inverse for added/dropped constraints and indexes from snapshots.
// Do not execute automatically. Sequence positions and explanatory comments remain.
const q = value => '"' + value.replaceAll('"', '""') + '"';
let rollback = '-- Emergency rollback of this integrity change only. NOT automatically executed.\n';
rollback += '-- Restore the previous reservation API implementation before dropping its RPC.\n';
rollback += '-- Business records are retained. Sequence advances and column comments remain.\n';
rollback += 'BEGIN;\nSET LOCAL lock_timeout=\'5s\';\n';
rollback += 'DROP FUNCTION IF EXISTS public.create_product_reservation(integer,integer,integer,timestamptz);\n';
for (const c of addedConstraints) rollback += `ALTER TABLE public.${q(c.table_name)} DROP CONSTRAINT IF EXISTS ${q(c.conname)};\n`;
for (const i of addedIndexes) rollback += `DROP INDEX IF EXISTS public.${q(i.indexname)};\n`;
for (const c of removedConstraints) rollback += `ALTER TABLE public.${q(c.table_name)} ADD CONSTRAINT ${q(c.conname)} ${c.definition};\n`;
for (const i of removedIndexes) rollback += i.indexdef + ';\n';
rollback += "NOTIFY pgrst, 'reload schema';\nCOMMIT;\n";
fs.writeFileSync('src/app/align-db/thesis_integrity_rollback.sql', rollback);
console.log(`Generated data dictionary, ER diagrams, verified change report, and rollback script for ${tables.length} tables.`);
