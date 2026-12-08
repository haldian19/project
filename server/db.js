const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, 'starbas.db'));
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')));
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    price INTEGER NOT NULL DEFAULT 0 CHECK(price>=0), stock INTEGER NOT NULL DEFAULT 0, icon TEXT NOT NULL DEFAULT '?',
    bg TEXT NOT NULL DEFAULT 'bg-amber-100/80', active INTEGER NOT NULL DEFAULT 1, cost INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')), updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, unit TEXT NOT NULL DEFAULT 'ml', stock REAL NOT NULL DEFAULT 0,
    min_stock REAL NOT NULL DEFAULT 0, cost_per_unit INTEGER NOT NULL DEFAULT 0, supplier TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE, qty REAL NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', points INTEGER NOT NULL DEFAULT 0,
    stamps INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, date_text TEXT NOT NULL,
    customer_name TEXT NOT NULL DEFAULT 'Pelanggan Umum', customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    order_type TEXT NOT NULL DEFAULT 'Dine In', table_no TEXT NOT NULL DEFAULT '-', status TEXT NOT NULL DEFAULT 'Selesai',
    subtotal INTEGER NOT NULL DEFAULT 0, discount INTEGER NOT NULL DEFAULT 0, promo_label TEXT NOT NULL DEFAULT '',
    service_charge INTEGER NOT NULL DEFAULT 0, tax INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'Tunai', cash_paid INTEGER NOT NULL DEFAULT 0, change_amount INTEGER NOT NULL DEFAULT 0,
    cashier_name TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', parent_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS transaction_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, product_name TEXT NOT NULL, unit_price INTEGER NOT NULL,
    qty INTEGER NOT NULL, options_text TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', line_total INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'Antrean'
  );
  CREATE TABLE IF NOT EXISTS cash_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '',
    cashier_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT NOT NULL PRIMARY KEY, value TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
  CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at);
  CREATE INDEX IF NOT EXISTS idx_items_transaction ON transaction_items(transaction_id);
`);


function hasCol(t,c){ return db.prepare("PRAGMA table_info("+t+")").all().some(x=>x.name===c); }
function addCol(t,c,def){ if(!hasCol(t,c)) db.exec("ALTER TABLE "+t+" ADD COLUMN "+c+" "+def); }
function migrate(){
  addCol('products','cost','INTEGER NOT NULL DEFAULT 0');
  addCol('transactions','customer_id','INTEGER');
  addCol('transactions','status',"TEXT NOT NULL DEFAULT 'Selesai'");
  addCol('transactions','service_charge','INTEGER NOT NULL DEFAULT 0');
  addCol('transactions','notes',"TEXT NOT NULL DEFAULT ''");
  addCol('transactions','parent_id','INTEGER');
  addCol('transaction_items','status',"TEXT NOT NULL DEFAULT 'Selesai'");
}
migrate();
const defaults = {
  store_name: 'STARBAS COFFEE', store_address: 'Jl. Jend. Sudirman Kav. 45, Jakarta',
  cashier_name: 'Andi Pratama', shift_period: 'Shift Pagi', initial_cash: '500000',
  tax_percent: '11', service_dinein_percent: '5', service_takeaway_percent: '0'
};
const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(defaults)) insertSetting.run(k, v);

function seed() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (count > 0) return;
  const cats = ['Espresso Based', 'Manual Brew', 'Non-Coffee', 'Pastry & Snack'];
  const catStmt = db.prepare('INSERT INTO categories (name) VALUES (?)');
  const catIds = {};
  for (const c of cats) catIds[c] = Number(catStmt.run(c).lastInsertRowid);

  const prodStmt = db.prepare('INSERT INTO products (name, category_id, price, stock, icon, bg) VALUES (?, ?, ?, ?, ?, ?)');
  const products = [
    ['Kopi Susu Gula Aren', 'Espresso Based', 24000, 45, '🥤', 'bg-amber-100/80'],
    ['Caffè Latte', 'Espresso Based', 26000, 38, '☕', 'bg-orange-100/70'],
    ['Cappuccino Classic', 'Espresso Based', 26000, 30, '☕', 'bg-coffee-200/70'],
    ['Americano', 'Espresso Based', 20000, 50, '☕', 'bg-stone-200/70'],
    ['Caramel Macchiato', 'Espresso Based', 30000, 25, '🍮', 'bg-amber-100'],
    ['V60 Single Origin Gayo', 'Manual Brew', 28000, 20, '🫖', 'bg-orange-100'],
    ['Japanese Iced Coffee', 'Manual Brew', 29000, 18, '🧊', 'bg-sky-100/70'],
    ['Matcha Ceremonial Latte', 'Non-Coffee', 28000, 22, '🍵', 'bg-emerald-100/80'],
    ['Belgian Dark Chocolate', 'Non-Coffee', 27000, 28, '🍫', 'bg-amber-900/15'],
    ['Lychee Yakult Breeze', 'Non-Coffee', 25000, 15, '🥤', 'bg-rose-100/70'],
    ['Butter Croissant', 'Pastry & Snack', 22000, 14, '🥐', 'bg-yellow-100/80'],
    ['Pain au Chocolat', 'Pastry & Snack', 25000, 12, '🥐', 'bg-amber-100/80'],
    ['Cinnamon Roll Glaze', 'Pastry & Snack', 24000, 8, '🥯', 'bg-orange-100/80'],
    ['Truffle French Fries', 'Pastry & Snack', 28000, 19, '🍟', 'bg-yellow-100']
  ];
  for (const p of products) prodStmt.run(p[0], catIds[p[1]], p[2], p[3], p[4], p[5]);

  const txStmt = db.prepare(`
    INSERT INTO transactions (code,date_text,customer_name,order_type,table_no,subtotal,discount,promo_label,tax,total,payment_method,cash_paid,change_amount,cashier_name)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  const itemStmt = db.prepare(`
    INSERT INTO transaction_items (transaction_id,product_id,product_name,unit_price,qty,options_text,notes,line_total)
    VALUES (?,?,?,?,?,?,?,?)
  `);
  const tx1 = Number(txStmt.run('INV-20261203-001','03 Des 2026, 08:45','Budi Santoso','Dine In','04',70000,0,'',7700,77700,'QRIS',77700,0,'Andi Pratama').lastInsertRowid);
  itemStmt.run(tx1, 1, 'Kopi Susu Gula Aren', 24000, 2, 'Large, Iced, Normal', '', 48000);
  itemStmt.run(tx1, 11, 'Butter Croissant', 22000, 1, '', 'Hangatkan', 22000);
  const tx2 = Number(txStmt.run('INV-20261203-002','03 Des 2026, 09:30','Siti Rahma','Take Away','-',28000,0,'',3080,31080,'Tunai',50000,18920,'Andi Pratama').lastInsertRowid);
  itemStmt.run(tx2, 8, 'Matcha Ceremonial Latte', 28000, 1, 'Regular, Iced, Less Sugar', '', 28000);

  const ing = db.prepare('INSERT INTO ingredients(name,unit,stock,min_stock,cost_per_unit,supplier) VALUES(?,?,?,?,?,?)');
  const ingIds = {};
  [['Espresso Shot','ml',5000,500,80,'Roastery Lokal'],['Susu Segar','ml',10000,2000,25,'Dairy Farm'],['Gula Aren','ml',3000,500,35,'Supplier Lokal'],['Sirup Caramel','ml',2000,300,45,'Syrup Co'],['Matcha Powder','g',1000,200,180,'Japan Tea'],['Dark Chocolate','g',1500,300,120,'Cocoa'],['Es Batu','g',20000,5000,2,'Internal'],['Cup 16oz','pcs',200,40,900,'Packaging'],['Cup 12oz','pcs',200,40,800,'Packaging']].forEach(r=>{ ingIds[r[0]]=Number(ing.run(...r).lastInsertRowid); });
  const rec = db.prepare('INSERT INTO recipes(product_id,ingredient_id,qty) VALUES(?,?,?)');
  const R=(pid,name,qty)=>rec.run(pid,ingIds[name],qty);
  R(1,'Espresso Shot',30);R(1,'Susu Segar',150);R(1,'Gula Aren',20);R(1,'Es Batu',120);R(1,'Cup 16oz',1);
  R(2,'Espresso Shot',30);R(2,'Susu Segar',180);R(2,'Cup 12oz',1);
  R(3,'Espresso Shot',30);R(3,'Susu Segar',150);R(3,'Cup 12oz',1);
  R(4,'Espresso Shot',30);R(4,'Cup 12oz',1);
  R(5,'Espresso Shot',30);R(5,'Susu Segar',150);R(5,'Sirup Caramel',20);R(5,'Cup 16oz',1);
  R(8,'Matcha Powder',12);R(8,'Susu Segar',180);R(8,'Cup 16oz',1);
  R(9,'Dark Chocolate',25);R(9,'Susu Segar',180);R(9,'Cup 16oz',1);
  db.prepare("INSERT INTO customers(name,phone,points,stamps,visits) VALUES (?,?,?,?,?)").run('Budi Santoso','08123456789',120,3,8);
  db.prepare("INSERT INTO customers(name,phone,points,stamps,visits) VALUES (?,?,?,?,?)").run('Siti Rahma','08129876543',60,1,4);
  db.prepare("INSERT INTO cash_movements(type,amount,note,cashier_name) VALUES (?,?,?,?)").run('in',500000,'Modal awal kas','Andi Pratama');
}

seed();
module.exports = db;
