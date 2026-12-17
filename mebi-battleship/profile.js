import { catalog, gearDefault } from './catalog.js';
import { gameChange, restricted } from '../src/bank-store.js';

// Internal only. The public router never forwards reward amounts or receipt keys.
export function navalProfile(profile, b) {
  const db = profile.ctx.storage,
    sql = db.sql;
  return db.transactionSync(() => {
    const one = (q, ...args) => sql.exec(q, ...args).toArray()[0];
    const balance = () => profile.balanceData().balance;
    const available = () => balance() - restricted(profile);
    const row = one('SELECT data FROM naval_inventory WHERE id=1');
    const bag = row ? JSON.parse(row.data) : { owned: { skin0: true, fx0: true }, gear: gearDefault() };
    const error = (error) => Response.json({ error }, { status: 409 });
    const write = () => sql.exec('INSERT OR REPLACE INTO naval_inventory VALUES(1,?)', JSON.stringify(bag));
    function change(key, delta, kind) {
      const before = balance();
      sql.exec('INSERT INTO merit_transactions(transaction_id,delta) VALUES(?,?)', key, delta);
      sql.exec('UPDATE merit_balance SET balance=balance+?, legacy_imported=1 WHERE id=1', delta);
      gameChange(profile, delta, kind, Math.max(0, delta), null, key);
      const net = balance() - before;
      sql.exec('INSERT INTO naval_receipts VALUES(?,?,?)', key, delta, net);
      return net;
    }
    if (b.op === 'reward') {
      const prior = one('SELECT delta,net FROM naval_receipts WHERE ref=?', b.key);
      if (prior) return prior.delta === b.amount ? Response.json({ net: prior.net }) : error('Sai giao dịch');
      return Response.json({ net: change(b.key, b.amount, 'GAME') });
    }
    if (b.op === 'buy') {
      const item = catalog.find((x) => x.sku === b.sku && x.sale);
      if (!item || item.version !== b.version) return error('Giá thay đổi, vui lòng tải lại');
      const key = 'naval:buy:' + b.id;
      if (bag.owned[item.sku]?.key !== key) {
        if (bag.owned[item.sku]) return error('Đã sở hữu');
        if (available() < item.price) return error('Không đủ Công Đức khả dụng');
        if (one('SELECT delta FROM naval_receipts WHERE ref=?', key)) return error('Trùng mã giao dịch');
        change(key, -item.price, item.effect ? 'NAVAL_EFFECT_PURCHASE' : 'NAVAL_SKIN_PURCHASE');
        bag.owned[item.sku] = { key, at: Date.now() };
        write();
      }
    }
    if (b.op === 'equip') {
      if (
        !Array.isArray(b.gear) ||
        b.gear.length !== 6 ||
        !b.gear.every((n, i) => Number.isInteger(n) && bag.owned[(i === 5 ? 'fx' : 'skin') + n])
      )
        return error('Chưa sở hữu vật phẩm');
      bag.gear = b.gear;
      write();
    }
    return Response.json({ ...bag, balance: balance(), available: available() });
  });
}
