const express = require('express');
const path = require('node:path');
const crypto = require('node:crypto');
const fs = require('node:fs');
const db = require('./db');

const app = express();
const port = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' https://cdn.tailwindcss.com https://cdn.jsdelivr.net 'unsafe-inline'",
    "style-src 'self' https://fonts.googleapis.com https://cdn.jsdelivr.net 'unsafe-inline'",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https://images.unsplash.com data: blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
    "form-action 'self'"
  ].join('; '));
}

app.disable('x-powered-by');
app.set('etag', false);
app.use((req, res, next) => {
  setSecurityHeaders(res);
  const _end = res.end;
  res.end = function(...args){ try{ setSecurityHeaders(res); }catch{} return _end.apply(this,args); };
  next();
});
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));


// Simple in-memory rate limit for API/auth-sensitive endpoints
const rateBuckets = new Map();
app.use('/api', (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const key = ip + ':' + (req.path.startsWith('/auth') ? 'auth' : 'api');
  const now = Date.now();
  const windowMs = req.path.startsWith('/auth') ? 15 * 60 * 1000 : 60 * 1000;
  const limit = req.path.startsWith('/auth') ? 20 : 180;
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.reset) rateBuckets.set(key, { count: 1, reset: now + windowMs });
  else {
    entry.count += 1;
    if (entry.count > limit) return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi nanti.' });
  }
  next();
});

app.use((req, res, next) => { setSecurityHeaders(res); next(); });

class ApiError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const toInt = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : d; };
const toNum = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const toText = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const nowIdDate = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}`; };
const formatDateId = (d = new Date()) => d.toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });

function getSettings() { return Object.fromEntries(db.prepare('SELECT key,value FROM settings').all().map(r=>[r.key,r.value])); }
function setSettings(patch) {
  const allowed = new Set(['store_name','store_address','cashier_name','shift_period','initial_cash','tax_percent','service_dinein_percent','service_takeaway_percent','role']);
  const stmt = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  for (const [k,v] of Object.entries(patch||{})) if (allowed.has(k)) stmt.run(k, toText(v,300));
}
function getProducts() {
  return db.prepare(`SELECT p.*, c.name AS category FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.active DESC, c.name, p.name`).all();
}
function categoryIdByName(name) { const r=db.prepare('SELECT id FROM categories WHERE name=?').get(name); return r?r.id:null; }
function ensureCategory(name) {
  let r=db.prepare('SELECT id FROM categories WHERE name=?').get(name);
  if (r) return r.id;
  return Number(db.prepare('INSERT INTO categories(name) VALUES(?)').run(name).lastInsertRowid);
}
function getTxWithItems(id) {
  const tx = db.prepare('SELECT * FROM transactions WHERE id=?').get(id);
  if (!tx) return null;
  tx.items = db.prepare('SELECT id,product_id,product_name AS name,qty,unit_price AS unitPrice,options_text AS options,notes,line_total AS lineTotal,status FROM transaction_items WHERE transaction_id=? ORDER BY id').all(id);
  return tx;
}
function allTransactions(limit=150) {
  return db.prepare('SELECT * FROM transactions ORDER BY id DESC LIMIT ?').all(limit).map(tx => ({...tx, items: db.prepare('SELECT id,product_id,product_name AS name,qty,unit_price AS unitPrice,options_text AS options,notes,line_total AS lineTotal,status FROM transaction_items WHERE transaction_id=? ORDER BY id').all(tx.id)}));
}
function tableStatus() {
  const tables = Array.from({length:12}, (_,i)=>String(i+1).padStart(2,'0'));
  const open = db.prepare("SELECT table_no, order_type, status, code, total, customer_name FROM transactions WHERE order_type='Dine In' AND status IN ('Antrean','Diproses','Siap') ORDER BY id DESC").all();
  return tables.map(t => {
    const tx = open.find(x => String(x.table_no) === t);
    return { table:t, status: tx ? (tx.status==='Siap'?'Menunggu Bayar':'Terisi') : 'Kosong', order: tx||null };
  });
}

app.get('/api/bootstrap', wrap((req,res)=>{
  res.json({
    settings:getSettings(),
    products:getProducts(),
    transactions:allTransactions(120),
    ingredients:db.prepare('SELECT * FROM ingredients ORDER BY name').all(),
    recipes:db.prepare('SELECT r.*, i.name ingredient_name, i.unit, p.name product_name FROM recipes r JOIN ingredients i ON i.id=r.ingredient_id JOIN products p ON p.id=r.product_id ORDER BY p.name,i.name').all(),
    customers:db.prepare('SELECT * FROM customers ORDER BY points DESC, name').all(),
    cashMovements:db.prepare('SELECT * FROM cash_movements ORDER BY id DESC LIMIT 50').all(),
    tables:tableStatus(),
  });
}));

app.put('/api/settings', wrap((req,res)=>{
  const s=req.body||{};
  const tax=Math.min(100,Math.max(0,toInt(s.tax_percent,11)));
  const sd=Math.min(100,Math.max(0,toInt(s.service_dinein_percent,5)));
  const st=Math.min(100,Math.max(0,toInt(s.service_takeaway_percent,0)));
  setSettings({...s,tax_percent:String(tax),service_dinein_percent:String(sd),service_takeaway_percent:String(st),initial_cash:String(Math.max(0,toInt(s.initial_cash,0)))});
  res.json({settings:getSettings()});
}));

app.post('/api/products', wrap((req,res)=>{
  const b=req.body||{}; const name=toText(b.name,120); if(!name) throw new ApiError('Nama menu wajib diisi.');
  const category=toText(b.category,60)||'Tanpa Kategori'; const catId=ensureCategory(category);
  const r=db.prepare('INSERT INTO products(name,category_id,price,stock,icon,bg,active,cost) VALUES(?,?,?,?,?,?,1,?)')
    .run(name,catId,Math.max(0,toInt(b.price)),Math.max(0,toInt(b.stock)),toText(b.icon,8)||'?',toText(b.bg,60)||'bg-amber-100/80',Math.max(0,toInt(b.cost)));
  res.status(201).json({id:Number(r.lastInsertRowid)});
}));
app.put('/api/products/:id', wrap((req,res)=>{
  const id=toInt(req.params.id); if(!db.prepare('SELECT id FROM products WHERE id=?').get(id)) throw new ApiError('Produk tidak ditemukan.',404);
  const b=req.body||{}; const name=toText(b.name,120); if(!name) throw new ApiError('Nama menu wajib diisi.');
  const catId=ensureCategory(toText(b.category,60)||'Tanpa Kategori');
  db.prepare('UPDATE products SET name=?,category_id=?,price=?,stock=?,icon=?,cost=?,updated_at=datetime("now","localtime") WHERE id=?')
    .run(name,catId,Math.max(0,toInt(b.price)),Math.max(0,toInt(b.stock)),toText(b.icon,8)||'?',Math.max(0,toInt(b.cost)),id);
  res.json({ok:true});
}));
app.patch('/api/products/:id/stock', wrap((req,res)=>{
  const id=toInt(req.params.id); const p=db.prepare('SELECT stock FROM products WHERE id=?').get(id); if(!p) throw new ApiError('Produk tidak ditemukan.',404);
  const stock=Math.max(0,p.stock+toInt(req.body?.delta,0)); db.prepare('UPDATE products SET stock=?,updated_at=datetime("now","localtime") WHERE id=?').run(stock,id);
  res.json({id,stock});
}));
app.delete('/api/products/:id', wrap((req,res)=>{ const r=db.prepare('DELETE FROM products WHERE id=?').run(toInt(req.params.id)); if(!r.changes) throw new ApiError('Produk tidak ditemukan.',404); res.json({ok:true}); }));

app.get('/api/ingredients', wrap((req,res)=>res.json(db.prepare('SELECT * FROM ingredients ORDER BY name').all())));
app.post('/api/ingredients', wrap((req,res)=>{ const b=req.body||{}; const name=toText(b.name,120); if(!name) throw new ApiError('Nama bahan wajib diisi.');
  const r=db.prepare('INSERT INTO ingredients(name,unit,stock,min_stock,cost_per_unit,supplier,active) VALUES(?,?,?,?,?,?,1)').run(name,toText(b.unit,20)||'ml',Math.max(0,toNum(b.stock)),Math.max(0,toNum(b.min_stock)),Math.max(0,toInt(b.cost_per_unit)),toText(b.supplier,120));
  res.status(201).json({id:Number(r.lastInsertRowid)});
}));
app.put('/api/ingredients/:id', wrap((req,res)=>{ const id=toInt(req.params.id); const b=req.body||{};
  db.prepare('UPDATE ingredients SET name=?,unit=?,stock=?,min_stock=?,cost_per_unit=?,supplier=? WHERE id=?').run(toText(b.name,120),toText(b.unit,20)||'ml',Math.max(0,toNum(b.stock)),Math.max(0,toNum(b.min_stock)),Math.max(0,toInt(b.cost_per_unit)),toText(b.supplier,120),id);
  res.json({ok:true});
}));
app.post('/api/recipes', wrap((req,res)=>{ const b=req.body||{}; db.prepare('INSERT INTO recipes(product_id,ingredient_id,qty) VALUES(?,?,?)').run(toInt(b.product_id),toInt(b.ingredient_id),Math.max(0,toNum(b.qty))); res.status(201).json({ok:true}); }));
app.delete('/api/recipes/:id', wrap((req,res)=>{ db.prepare('DELETE FROM recipes WHERE id=?').run(toInt(req.params.id)); res.json({ok:true}); }));

app.get('/api/customers', wrap((req,res)=>res.json(db.prepare('SELECT * FROM customers ORDER BY points DESC, name').all())));
app.post('/api/customers', wrap((req,res)=>{ const b=req.body||{}; const name=toText(b.name,80); if(!name) throw new ApiError('Nama pelanggan wajib.'); const r=db.prepare('INSERT INTO customers(name,phone) VALUES(?,?)').run(name,toText(b.phone,30)); res.status(201).json({id:Number(r.lastInsertRowid)}); }));

app.post('/api/cash-movements', wrap((req,res)=>{ const b=req.body||{}; const type=b.type==='out'?'out':'in'; const amount=Math.max(0,toInt(b.amount));
  if(!amount) throw new ApiError('Nominal tidak valid.'); const settings=getSettings();
  db.prepare('INSERT INTO cash_movements(type,amount,note,cashier_name) VALUES(?,?,?,?)').run(type,amount,toText(b.note,200),toText(settings.cashier_name,80));
  res.status(201).json({ok:true});
}));

function calcTotals(items, b, settings) {
  const subtotal = items.reduce((s,i)=>s+i.lineTotal,0);
  const promoRaw = toText(b.promo,60); let discount=0, promoLabel='';
  if (promoRaw==='MEMBER10') { discount=Math.round(subtotal*0.10); promoLabel='Member STARBAS10 (10%)'; }
  else if (promoRaw==='MORNING15') { discount=Math.round(subtotal*0.15); promoLabel='Promo Starbas Morning (15%)'; }
  else if (promoRaw==='VOUCHER10K') { discount=Math.min(subtotal,10000); promoLabel='Voucher Starbas Rp 10.000'; }
  const afterDiscount=Math.max(0,subtotal-discount);
  const orderType = b.orderType==='Take Away'?'Take Away':b.orderType==='Delivery'?'Delivery':'Dine In';
  const svcPct = orderType==='Dine In'?toInt(settings.service_dinein_percent,5):toInt(settings.service_takeaway_percent,0);
  const serviceCharge = Math.round(afterDiscount * Math.max(0,svcPct) / 100);
  const taxPercent = Math.min(100,Math.max(0,toInt(settings.tax_percent,11)));
  const tax = Math.round((afterDiscount+serviceCharge) * taxPercent / 100);
  const total = afterDiscount + serviceCharge + tax;
  return {subtotal,discount,promoLabel,serviceCharge,tax,total,taxPercent,orderType};
}

function deductInventoryForItems(items) {
  const recStmt = db.prepare('SELECT r.ingredient_id, r.qty, i.name, i.stock FROM recipes r JOIN ingredients i ON i.id=r.ingredient_id WHERE r.product_id=?');
  const upd = db.prepare('UPDATE ingredients SET stock=stock-? WHERE id=? AND stock>=?');
  const needs = new Map();
  for (const it of items) {
    for (const r of recStmt.all(it.productId)) {
      const need = r.qty * it.qty;
      const cur = needs.get(r.ingredient_id) || { need: 0, name: r.name, stock: r.stock };
      cur.need += need;
      needs.set(r.ingredient_id, cur);
    }
  }
  for (const [id, v] of needs) if (v.stock < v.need) throw new ApiError(`Stok bahan ${v.name} tidak cukup.`);
  for (const [id, v] of needs) { const r = upd.run(v.need, id, v.need); if (r.changes !== 1) throw new ApiError(`Stok bahan ${v.name} berubah, coba lagi.`); }
}

app.post('/api/transactions', wrap((req,res)=>{
  const b=req.body||{}; const items=Array.isArray(b.items)?b.items:[]; if(!items.length) throw new ApiError('Keranjang masih kosong.');
  const settings=getSettings(); const findProduct=db.prepare('SELECT id,name,price,stock,category_id FROM products WHERE id=? AND active=1'); const getCat=db.prepare('SELECT name FROM categories WHERE id=?');
  const normalized=[];
  for (const it of items) {
    const p=findProduct.get(toInt(it.productId)); const qty=Math.max(1,toInt(it.qty,1)); if(!p) throw new ApiError('Produk tidak ditemukan.');
    if(p.stock<qty) throw new ApiError(`Stok ${p.name} tidak cukup (sisa ${p.stock}).`);
    const cat=getCat.get(p.category_id)?.name||''; const options=toText(it.options,120); const notes=toText(it.notes,140);
    const extra = cat==='Pastry & Snack' ? 0 : (/Large/i.test(options)?5000:0);
    const unitPrice=p.price+extra; normalized.push({productId:p.id,name:p.name,unitPrice,qty,options,notes,lineTotal:unitPrice*qty,status:'Antrean'});
  }
  const t=calcTotals(normalized,b,settings);
  const paymentMethod=['Tunai','QRIS','Debit / Kartu','Transfer','E-Wallet'].includes(b.paymentMethod)?b.paymentMethod:'Tunai';
  const cashPaid = paymentMethod==='Tunai'?Math.max(0,toInt(b.cashPaid,t.total)):t.total;
  if(paymentMethod==='Tunai' && cashPaid<t.total) throw new ApiError('Nominal uang tunai kurang dari total tagihan.');
  const change=paymentMethod==='Tunai'?cashPaid-t.total:0;
  const tableNo = t.orderType==='Dine In' ? (toText(b.table,20)||'-') : '-';
  const customerName = toText(b.customerName,80)||'Pelanggan Umum';
  const customerId = toInt(b.customerId,0) || null;
  const cashierName = toText(settings.cashier_name,80)||'Kasir';
  const status = b.status==='Antrean' ? 'Antrean' : 'Selesai';
  const dayPrefix=`INV-${nowIdDate()}-`; const seq=db.prepare('SELECT COUNT(*) AS c FROM transactions WHERE code LIKE ?').get(`${dayPrefix}%`).c+1;
  const code=`${dayPrefix}${String(seq).padStart(3,'0')}`; const dateText=formatDateId(new Date());

  db.exec('BEGIN IMMEDIATE');
  try {
    const deduct=db.prepare('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?');
    for(const it of normalized){ const r=deduct.run(it.qty,it.productId,it.qty); if(r.changes!==1) throw new ApiError(`Stok ${it.name} berubah, coba lagi.`); }
    deductInventoryForItems(normalized);
    const txR=db.prepare(`INSERT INTO transactions(code,date_text,customer_name,customer_id,order_type,table_no,status,subtotal,discount,promo_label,service_charge,tax,total,payment_method,cash_paid,change_amount,cashier_name,notes)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code,dateText,customerName,customerId,t.orderType,tableNo,status,t.subtotal,t.discount,t.promoLabel,t.serviceCharge,t.tax,t.total,paymentMethod,cashPaid,change,cashierName,toText(b.notes,300));
    const txId=Number(txR.lastInsertRowid);
    const ins=db.prepare('INSERT INTO transaction_items(transaction_id,product_id,product_name,unit_price,qty,options_text,notes,line_total,status) VALUES(?,?,?,?,?,?,?,?,?)');
    for(const it of normalized) ins.run(txId,it.productId,it.name,it.unitPrice,it.qty,it.options,it.notes,it.lineTotal,status==='Selesai'?'Selesai':'Antrean');
    if (customerId) db.prepare('UPDATE customers SET visits=visits+1, points=points+?, stamps=stamps+1 WHERE id=?').run(Math.floor(t.total/10000), customerId);
    if (status==='Selesai' && paymentMethod==='Tunai') db.prepare('INSERT INTO cash_movements(type,amount,note,cashier_name) VALUES(?,?,?,?)').run('in',t.total,`Penjualan ${code}`,cashierName);
    db.exec('COMMIT');
    res.status(201).json({id:txId,code});
  } catch(e){ db.exec('ROLLBACK'); throw e; }
}));

app.patch('/api/transactions/:id/status', wrap((req,res)=>{
  const id=toInt(req.params.id); const status=['Antrean','Diproses','Siap','Selesai','Batal'].includes(req.body?.status)?req.body.status:null;
  if(!status) throw new ApiError('Status tidak valid.');
  db.prepare('UPDATE transactions SET status=? WHERE id=?').run(status,id);
  db.prepare('UPDATE transaction_items SET status=? WHERE transaction_id=?').run(status,id);
  res.json(getTxWithItems(id));
}));
app.patch('/api/transaction-items/:id/status', wrap((req,res)=>{
  const id=toInt(req.params.id); const status=['Antrean','Diproses','Siap','Selesai'].includes(req.body?.status)?req.body.status:null;
  if(!status) throw new ApiError('Status tidak valid.'); db.prepare('UPDATE transaction_items SET status=? WHERE id=?').run(status,id); res.json({ok:true});
}));
app.post('/api/transactions/:id/split', wrap((req,res)=>{
  const id=toInt(req.params.id); const tx=getTxWithItems(id); if(!tx) throw new ApiError('Transaksi tidak ditemukan.',404);
  const splits=Array.isArray(req.body?.splits)?req.body.splits:[]; if(splits.length<2) throw new ApiError('Split minimal 2 bagian.');
  // simple split by amount proportions; create child payment records
  const sum=splits.reduce((s,x)=>s+Math.max(0,toInt(x.amount)),0); if(sum!==tx.total) throw new ApiError('Total split harus sama dengan total tagihan.');
  db.exec('BEGIN IMMEDIATE');
  try {
    splits.forEach((sp,idx)=>{
      const code=`${tx.code}-S${idx+1}`;
      db.prepare(`INSERT INTO transactions(code,date_text,customer_name,customer_id,order_type,table_no,status,subtotal,discount,promo_label,service_charge,tax,total,payment_method,cash_paid,change_amount,cashier_name,notes,parent_id)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code,tx.date_text,toText(sp.customerName,80)||tx.customer_name,tx.customer_id,tx.order_type,tx.table_no,'Selesai',0,0,'Split Bill',0,0,Math.max(0,toInt(sp.amount)),toText(sp.paymentMethod,30)||'Tunai',Math.max(0,toInt(sp.amount)),0,tx.cashier_name,`Split dari ${tx.code}`,tx.id);
    });
    db.prepare("UPDATE transactions SET status='Selesai', notes=COALESCE(notes,'') || ' [Split]' WHERE id=?").run(id);
    db.exec('COMMIT'); res.json({ok:true});
  } catch(e){ db.exec('ROLLBACK'); throw e; }
}));
app.post('/api/transactions/merge', wrap((req,res)=>{
  const ids=Array.isArray(req.body?.ids)?req.body.ids.map(x=>toInt(x)).filter(Boolean):[];
  if(ids.length<2) throw new ApiError('Pilih minimal 2 transaksi.');
  const txs=ids.map(getTxWithItems).filter(Boolean); if(txs.length!==ids.length) throw new ApiError('Transaksi tidak valid.');
  const total=txs.reduce((s,t)=>s+t.total,0);
  const settings=getSettings(); const code=`MRG-${nowIdDate()}-${String(Date.now()).slice(-4)}`;
  db.exec('BEGIN IMMEDIATE');
  try {
    const txR=db.prepare(`INSERT INTO transactions(code,date_text,customer_name,order_type,table_no,status,subtotal,discount,promo_label,service_charge,tax,total,payment_method,cash_paid,change_amount,cashier_name,notes)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code,formatDateId(),toText(req.body?.customerName,80)||'Gabungan',txs[0].order_type,txs[0].table_no,'Selesai',txs.reduce((s,t)=>s+t.subtotal,0),txs.reduce((s,t)=>s+t.discount,0),'Merged',txs.reduce((s,t)=>s+t.service_charge,0),txs.reduce((s,t)=>s+t.tax,0),total,toText(req.body?.paymentMethod,30)||'Tunai',total,0,toText(settings.cashier_name,80),'Gabungan: '+txs.map(t=>t.code).join(', '));
    const txId=Number(txR.lastInsertRowid);
    const ins=db.prepare('INSERT INTO transaction_items(transaction_id,product_id,product_name,unit_price,qty,options_text,notes,line_total,status) VALUES(?,?,?,?,?,?,?,?,?)');
    txs.forEach(t=>t.items.forEach(it=>ins.run(txId,it.product_id,it.name,it.unitPrice,it.qty,it.options,`[${t.code}] ${it.notes||''}`.trim(),it.lineTotal,'Selesai')));
    db.prepare(`UPDATE transactions SET status='Selesai', notes=COALESCE(notes,'') || ' [Merged]' WHERE id IN (${ids.map(()=>'?').join(',')})`).run(...ids);
    db.exec('COMMIT'); res.status(201).json({id:txId,code});
  } catch(e){ db.exec('ROLLBACK'); throw e; }
}));

app.get('/api/reports/summary', wrap((req,res)=>{
  const tx=db.prepare("SELECT * FROM transactions WHERE status='Selesai' AND parent_id IS NULL").all();
  const revenue=tx.reduce((s,t)=>s+t.total,0); const count=tx.length; const avg=count?Math.round(revenue/count):0;
  const byMethod={}; tx.forEach(t=>{byMethod[t.payment_method]=(byMethod[t.payment_method]||0)+t.total;});
  const items=db.prepare("SELECT ti.product_name name, SUM(ti.qty) qty, SUM(ti.line_total) sales FROM transaction_items ti JOIN transactions t ON t.id=ti.transaction_id WHERE t.status='Selesai' AND t.parent_id IS NULL GROUP BY ti.product_name ORDER BY qty DESC LIMIT 8").all();
  const hours=db.prepare("SELECT substr(created_at,12,2) h, SUM(total) total FROM transactions WHERE status='Selesai' AND parent_id IS NULL GROUP BY h ORDER BY h").all();
  const cogs=db.prepare("SELECT SUM(r.qty*ti.qty*i.cost_per_unit) cogs FROM transaction_items ti JOIN transactions t ON t.id=ti.transaction_id JOIN recipes r ON r.product_id=ti.product_id JOIN ingredients i ON i.id=r.ingredient_id WHERE t.status='Selesai' AND t.parent_id IS NULL").get().cogs||0;
  res.json({revenue,count,avg,byMethod,topItems:items,peakHours:hours,cogs:Math.round(cogs),profit:revenue-Math.round(cogs)});
}));

app.use('/api', (req,res)=>res.status(404).json({error:'Endpoint tidak ditemukan.'}));

function sendPublicFile(res, file) {
  const safe = path.normalize(file).replace(/^([/\\])+/, '');
  const full = path.join(PUBLIC_DIR, safe);
  if (!full.startsWith(PUBLIC_DIR)) return res.status(400).send('Bad request');
  setSecurityHeaders(res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  if (full.endsWith('.html')) {
    const html = fs.readFileSync(full);
    res.type('html');
    return res.end(html);
  }
  return res.sendFile(full, { cacheControl: false, lastModified: false, etag: false, dotfiles: 'deny', headers: { 'Cache-Control': 'no-store' } });
}

app.get('/', (req, res) => sendPublicFile(res, 'index.html'));

app.use(express.static(PUBLIC_DIR, {
  dotfiles: 'deny',
  index: false,
  setHeaders(res, filePath) {
    setSecurityHeaders(res);
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
  }
}));
app.get('/order', (req, res) => {
  const table = toText(req.query.table, 10);
  if (table && /^[A-Za-z0-9-]{1,10}$/.test(table)) {
    return res.redirect(302, '/?mode=visitor&table=' + encodeURIComponent(table));
  }
  return res.redirect(302, '/?mode=visitor');
});

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).send('Method not allowed');
  const ext = path.extname(req.path);
  if (ext) return res.status(404).send('Not found');
  return sendPublicFile(res, 'index.html');
});

app.use((err,req,res,next)=>{ if(res.headersSent) return next(err); const status=err instanceof ApiError?err.status:500; if(status===500) console.error(err); res.status(status).json({error:status===500?'Terjadi kesalahan pada server.':err.message}); });
app.listen(port,'0.0.0.0',()=>console.log(`Starbas POS berjalan di http://localhost:${port}`));
