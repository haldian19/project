# Starbas POS

Sistem Point of Sale (POS) web untuk Kafe Starbas.

## Fitur

- **Kasir/POS**: katalog produk, filter kategori, pencarian, keranjang, diskon, pajak, metode bayar (Tunai/QRIS/Kartu/Transfer), kembalian, struk cetak.
- **Produk**: CRUD produk, kategori, SKU, harga, stok, ikon, aktif/nonaktif, lacak stok.
- **Transaksi**: riwayat transaksi, filter tanggal/pencarian, lihat struk.
- **Laporan**: pendapatan, rata-rata, diskon, pajak, grafik harian, metode bayar, produk terlaris, stok menipis.
- **Pengaturan**: identitas kafe, pajak default, ambang stok menipis, footer struk.
- **Database**: SQLite (`data/starbas.db`) dengan WAL, dibuat otomatis saat server pertama kali jalan.

## Persyaratan

- Node.js **24+** (menggunakan modul bawaan `node:sqlite`)
- npm

## Menjalankan

```bash
npm install
npm start
```

Buka `http://localhost:3000`.

Untuk mode development (auto-restart saat file berubah, Node 22+):

```bash
npm run dev
```

## Struktur

```text
.
├── package.json
├── public/              # Frontend statis
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── server/
│   ├── db.js            # SQLite schema + seed data
│   └── index.js         # Express API + static serving
└── data/                # Dibuat otomatis, berisi starbas.db
```

## Catatan

- Data awal (kategori/produk contoh) hanya dibuat jika database masih kosong.
- Stok dikurangi saat transaksi berhasil disimpan.
- Aplikasi ini dirancang untuk penggunaan lokal/jaringan internal kafe. Untuk produksi publik, tambahkan autentikasi dan hardening tambahan.
# project
