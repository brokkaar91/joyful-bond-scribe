import initSqlJs from 'sql.js/dist/sql-asm.js';
let ready = null;
function wrap(db) {
  const run = (sql, params = []) => { const st = db.prepare(sql); try { st.bind(params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? Number(p) : p))); st.step(); } finally { st.free(); } };
  const all = (sql, params = []) => { const st = db.prepare(sql); const out = []; try { st.bind(params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? Number(p) : p))); while (st.step()) out.push(st.getAsObject()); } finally { st.free(); } return out; };
  const handle = {
    async execAsync(sql) { db.exec(sql); },
    async runAsync(sql, params) { run(sql, params); return { lastInsertRowId: all('SELECT last_insert_rowid() AS id')[0].id, changes: db.getRowsModified() }; },
    async getFirstAsync(sql, params) { return all(sql, params)[0] ?? null; },
    async getAllAsync(sql, params) { return all(sql, params); },
    async withTransactionAsync(fn) { await fn(); },
  };
  return handle;
}
export async function openDatabaseAsync() {
  ready ??= initSqlJs().then((SQL) => wrap(new SQL.Database()));
  const h = await ready;
  globalThis.__db = h;
  return h;
}
