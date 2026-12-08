require('./server/db.js');
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync('./data/starbas.db');
console.log(db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(x=>x.name));
console.log(db.prepare('SELECT count(*) c FROM ingredients').get());
console.log(db.prepare('SELECT count(*) c FROM customers').get());
