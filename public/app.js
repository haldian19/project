const fmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const rp = (n) => fmt.format(Number(n) || 0);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayStr = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const monthStartStr = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1 - new Date().getTimezoneOffset() / 1440).toISOString().slice(0, 10);
};

const state = {
  view: 'pos',
  settings: {},
  categories: [],
  products: [],
  posCategory: 'all',
  cart: [],
  paymentMethod: 'Tunai',
  tx: [],
};

const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Error((data && data.error) || `Permintaan gagal (${res.status})`);
  return data;
}

function toast(message, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`.trim();
  el.textContent = message;
  $('toastWrap').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 200); }, 2600);
}

function setView(view) {
  state.view = view;
  $$('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
  const titles = {
    pos: ['Penjualan', 'Kasir'],
    products: ['Katalog', 'Produk'],
    transactions: ['Riwayat', 'Transaksi'],
    reports: ['Analitik', 'Laporan'],
    settings: ['Konfigurasi', 'Pengaturan'],
  };
  const [eyebrow, title] = titles[view] || ['Starbas', 'POS'];
  $('viewEyebrow').textContent = eyebrow;
  $('viewTitle').textContent = title;
  if (view === 'reports') loadReports();
  if (view === 'transactions') loadTransactions();
  if (view === 'products') loadProductsTable();
}

function updateClock() {
  $('clock').textContent = new Date().toLocaleString('id-ID', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

async function loadBootstrap() {
  const data = await api('/api/bootstrap');
  state.settings = data.settings || {};
  $('brandName').textContent = (state.settings.cafe_name || 'Starbas').split(' ')[0] || 'Starbas';
  $('sideTodayRevenue').textContent = rp(data.stats.todayRevenue);
  $('sideTodayCount').textContent = String(data.stats.todayCount);
  $('taxLabel').textContent = String(Number(state.settings.tax_percent || 0));
  syncSettingsForm();
}

async function loadCategories() {
  state.categories = await api('/api/categories');
  renderCategoryChips();
  renderCategoryFilter();
  renderCategoryList();
}

async function loadPOSProducts() {
  const search = $('posSearch').value.trim();
  const params = new URLSearchParams({ active: '1' });
  if (search) params.set('search', search);
  if (state.posCategory !== 'all') params.set('category', state.posCategory);
  state.products = await api(`/api/products?${params.toString()}`);
  renderProductGrid();
}

function renderCategoryChips() {
  const chips = [`<button class="chip ${state.posCategory === 'all' ? 'active' : ''}" data-cat="all">Semua</button>`];
  for (const c of state.categories) {
    chips.push(`<button class="chip ${String(state.posCategory) === String(c.id) ? 'active' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`);
  }
  $('categoryChips').innerHTML = chips.join('');
  $$('#categoryChips .chip').forEach((btn) => btn.addEventListener('click', () => {
    state.posCategory = btn.dataset.cat;
    renderCategoryChips();
    loadPOSProducts().catch(err => toast(err.message, 'error'));
  }));
}

function stockBadge(p) {
  if (!p.track_stock) return '<span class="stock-badge">∞</span>';
  if (p.stock <= 0) return '<span class="stock-badge out">Habis</span>';
  const low = Number(state.settings.low_stock_threshold || 5);
  if (p.stock <= low) return `<span class="stock-badge low">Sisa ${p.stock}</span>`;
  return `<span class="stock-badge">${p.stock}</span>`;
}

function renderProductGrid() {
  if (!state.products.length) {
    $('productGrid').innerHTML = '<div class="cart-empty" style="grid-column:1/-1"><div class="empty-icon">🔎</div>Produk tidak ditemukan.</div>';
    return;
  }
  $('productGrid').innerHTML = state.products.map((p) => {
    const out = p.track_stock && p.stock <= 0;
    return `
      <button class="product-card ${out ? 'out' : ''}" data-id="${p.id}" ${out ? 'disabled' : ''}>
        ${stockBadge(p)}
        <div class="product-icon">${esc(p.icon || '☕')}</div>
        <div class="product-name">${esc(p.name)}</div>
        <div class="product-price">${rp(p.price)}</div>
        <div class="product-meta">${esc(p.category_name || 'Tanpa kategori')}</div>
      </button>`;
  }).join('');
  $$('#productGrid .product-card').forEach((btn) => btn.addEventListener('click', () => {
    const id = Number(btn.dataset.id);
    const product = state.products.find((p) => p.id === id);
    if (product) addToCart(product);
  }));
}

function addToCart(product) {
  const existing = state.cart.find((l) => l.productId === product.id);
  const max = product.track_stock ? product.stock : 999;
  if (existing) {
    if (existing.qty >= max) return toast(`Stok ${product.name} tidak cukup.`, 'error');
    existing.qty += 1;
  } else {
    state.cart.push({
      productId: product.id, name: product.name, price: product.price, qty: 1,
      track_stock: !!product.track_stock, stock: product.stock, icon: product.icon,
    });
  }
  renderCart();
}

function changeQty(productId, delta) {
  const line = state.cart.find((l) => l.productId === productId);
  if (!line) return;
  const next = line.qty + delta;
  const max = line.track_stock ? line.stock : 999;
  if (next <= 0) state.cart = state.cart.filter((l) => l.productId !== productId);
  else if (next > max) return toast(`Stok ${line.name} tidak cukup.`, 'error');
  else line.qty = next;
  renderCart();
}

function cartTotals() {
  const subtotal = state.cart.reduce((s, l) => s + l.price * l.qty, 0);
  const discountPercent = Math.min(100, Math.max(0, Number($('discountPercent').value || 0)));
  const discountAmount = Math.min(subtotal, Math.round(subtotal * discountPercent / 100));
  const taxPercent = Math.min(100, Math.max(0, Number(state.settings.tax_percent || 0)));
  const taxable = subtotal - discountAmount;
  const taxAmount = Math.round(taxable * taxPercent / 100);
  const total = taxable + taxAmount;
  const paidAmount = state.paymentMethod === 'Tunai' ? Math.max(0, Number($('paidAmount').value || 0)) : total;
  const change = Math.max(0, paidAmount - total);
  return { subtotal, discountPercent, discountAmount, taxPercent, taxAmount, total, paidAmount, change };
}

function renderCart() {
  if (!state.cart.length) {
    $('cartItems').innerHTML = '<div class="cart-empty"><div class="empty-icon">☕</div>Belum ada item.<br>Pilih produk untuk mulai.</div>';
  } else {
    $('cartItems').innerHTML = state.cart.map((l) => `
      <div class="cart-item">
        <div>
          <div class="cart-item-name">${esc(l.icon || '☕')} ${esc(l.name)}</div>
          <div class="cart-item-price">${rp(l.price)}</div>
        </div>
        <div class="cart-item-right">
          <div class="qty-control">
            <button class="qty-btn" data-act="dec" data-id="${l.productId}">−</button>
            <span class="qty-val">${l.qty}</span>
            <button class="qty-btn" data-act="inc" data-id="${l.productId}">+</button>
          </div>
          <div class="cart-line-total">${rp(l.price * l.qty)}</div>
        </div>
      </div>`).join('');
    $$('#cartItems .qty-btn').forEach((b) => b.addEventListener('click', () => {
      changeQty(Number(b.dataset.id), b.dataset.act === 'inc' ? 1 : -1);
    }));
  }
  const t = cartTotals();
  $('sumSubtotal').textContent = rp(t.subtotal);
  $('sumDiscount').textContent = `-${rp(t.discountAmount)}`;
  $('sumTax').textContent = rp(t.taxAmount);
  $('sumTotal').textContent = rp(t.total);
  $('sumChange').textContent = rp(state.paymentMethod === 'Tunai' ? t.change : 0);
  $('cashRow').style.display = state.paymentMethod === 'Tunai' ? 'flex' : 'none';
  if (state.paymentMethod !== 'Tunai') $('paidAmount').value = t.total;
  else if (Number($('paidAmount').value || 0) < t.total) $('paidAmount').value = t.total;
}

async function checkout() {
  if (!state.cart.length) return toast('Keranjang masih kosong.', 'error');
  const t = cartTotals();
  if (state.paymentMethod === 'Tunai' && t.paidAmount < t.total) return toast('Jumlah bayar kurang dari total.', 'error');
  const btn = $('checkoutBtn');
  btn.disabled = true; btn.textContent = 'Memproses...';
  try {
    const tx = await api('/api/transactions', {
      method: 'POST',
      body: JSON.stringify({
        customerName: $('customerName').value.trim(),
        items: state.cart.map((l) => ({ productId: l.productId, qty: l.qty })),
        discountPercent: t.discountPercent,
        taxPercent: t.taxPercent,
        paymentMethod: state.paymentMethod,
        paidAmount: state.paymentMethod === 'Tunai' ? t.paidAmount : t.total,
      }),
    });
    toast(`Transaksi ${tx.code} berhasil disimpan.`, 'success');
    state.cart = [];
    $('customerName').value = '';
    $('discountPercent').value = '0';
    $('paidAmount').value = '0';
    renderCart();
    await Promise.all([loadBootstrap(), loadPOSProducts(), loadCategories()]);
    showReceipt(tx.id);
  } catch (err) { toast(err.message, 'error'); }
  finally { btn.disabled = false; btn.textContent = 'Bayar & Simpan'; }
}

async function showReceipt(id) {
  const tx = await api(`/api/transactions/${id}`);
  const s = tx.settings || state.settings;
  const itemsHtml = (tx.items || []).map((i) => `
    <div class="receipt-item">
      <div class="receipt-item-name">${esc(i.product_name)}</div>
      <div class="receipt-row"><span>${i.qty} x ${rp(i.unit_price)}</span><span>${rp(i.subtotal)}</span></div>
    </div>`).join('');
  openModal('Struk Pembayaran', `
    <div class="receipt" id="receiptArea">
      <div class="receipt-center">
        <div class="receipt-title">${esc(s.cafe_name || 'Starbas')}</div>
        <div>${esc(s.cafe_address || '')}</div>
        <div>${esc(s.cafe_phone || '')}</div>
      </div>
      <hr class="receipt-hr">
      <div class="receipt-row"><span>Kode</span><span>${esc(tx.code)}</span></div>
      <div class="receipt-row"><span>Waktu</span><span>${esc(tx.created_at)}</span></div>
      ${tx.customer_name ? `<div class="receipt-row"><span>Pelanggan</span><span>${esc(tx.customer_name)}</span></div>` : ''}
      <hr class="receipt-hr">
      <div class="receipt-items">${itemsHtml}</div>
      <hr class="receipt-hr">
      <div class="receipt-row"><span>Subtotal</span><span>${rp(tx.subtotal)}</span></div>
      <div class="receipt-row"><span>Diskon</span><span>-${rp(tx.discount_amount)}</span></div>
      <div class="receipt-row"><span>Pajak (${tx.tax_percent}%)</span><span>${rp(tx.tax_amount)}</span></div>
      <div class="receipt-row receipt-total"><span>Total</span><span>${rp(tx.total)}</span></div>
      <div class="receipt-row"><span>${esc(tx.payment_method)}</span><span>${rp(tx.paid_amount)}</span></div>
      <div class="receipt-row"><span>Kembali</span><span>${rp(tx.change_amount)}</span></div>
      <hr class="receipt-hr">
      <div class="receipt-center receipt-footer">${esc(s.receipt_footer || '')}</div>
    </div>
    <div class="modal-actions" style="grid-column:auto;margin-top:20px;">
      <button class="btn btn-secondary" id="receiptCloseBtn">Tutup</button>
      <button class="btn btn-primary" id="receiptPrintBtn">Cetak Struk</button>
    </div>`);
  $('receiptCloseBtn').addEventListener('click', closeModal);
  $('receiptPrintBtn').addEventListener('click', () => {
    const host = document.createElement('div');
    host.className = 'print-host';
    host.innerHTML = $('receiptArea').outerHTML;
    document.body.appendChild(host);
    window.print();
    setTimeout(() => host.remove(), 300);
  });
}

/* Products & categories */
function renderCategoryFilter() {
  $('productCategoryFilter').innerHTML = '<option value="">Semua kategori</option>' +
    state.categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
}

async function loadProductsTable() {
  const params = new URLSearchParams();
  const search = $('productSearch').value.trim();
  const category = $('productCategoryFilter').value;
  const active = $('productActiveFilter').value;
  if (search) params.set('search', search);
  if (category) params.set('category', category);
  params.set('active', active);
  const rows = await api(`/api/products?${params.toString()}`);
  if (!rows.length) {
    $('productsTableBody').innerHTML = '<tr><td colspan="6" class="table-empty">Belum ada produk.</td></tr>';
    return;
  }
  const low = Number(state.settings.low_stock_threshold || 5);
  $('productsTableBody').innerHTML = rows.map((p) => {
    let stock = p.track_stock ? String(p.stock) : '∞';
    let stockClass = 'badge-ok';
    if (p.track_stock && p.stock <= 0) stockClass = 'badge-out';
    else if (p.track_stock && p.stock <= low) stockClass = 'badge-low';
    return `<tr>
      <td><div style="font-weight:600">${esc(p.icon || '☕')} ${esc(p.name)}</div><div class="muted">${esc(p.sku || '-')}</div></td>
      <td>${esc(p.category_name || '-')}</td>
      <td class="num">${rp(p.price)}</td>
      <td><span class="badge ${stockClass}">${esc(stock)}</span></td>
      <td><span class="badge ${p.active ? 'badge-ok' : 'badge-off'}">${p.active ? 'Aktif' : 'Nonaktif'}</span></td>
      <td><div class="actions">
        <button class="btn btn-secondary btn-sm" data-edit="${p.id}">Edit</button>
        <button class="btn btn-danger btn-sm" data-del="${p.id}">Hapus</button>
      </div></td></tr>`;
  }).join('');
  $$('#productsTableBody [data-edit]').forEach((b) => b.addEventListener('click', () => editProduct(Number(b.dataset.edit))));
  $$('#productsTableBody [data-del]').forEach((b) => b.addEventListener('click', () => deleteProduct(Number(b.dataset.del))));
}

function productForm(p = {}) {
  const catOpts = ['<option value="">Tanpa kategori</option>']
    .concat(state.categories.map((c) => `<option value="${c.id}" ${String(p.category_id) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`)).join('');
  return `<form id="productForm" class="modal-form">
    <label class="field field-wide"><span>Nama produk</span><input class="input" name="name" required maxlength="120" value="${esc(p.name || '')}"></label>
    <label class="field"><span>SKU</span><input class="input" name="sku" maxlength="40" value="${esc(p.sku || '')}"></label>
    <label class="field"><span>Kategori</span><select class="input" name="category_id">${catOpts}</select></label>
    <label class="field"><span>Harga (Rp)</span><input class="input" name="price" type="number" min="0" required value="${Number(p.price || 0)}"></label>
    <label class="field"><span>Stok</span><input class="input" name="stock" type="number" min="0" value="${Number(p.stock || 0)}"></label>
    <label class="field"><span>Ikon</span><input class="input" name="icon" maxlength="8" value="${esc(p.icon || '☕')}"></label>
    <label class="check-field"><input type="checkbox" name="track_stock" ${p.track_stock === 0 ? '' : 'checked'}> Lacak stok</label>
    <label class="check-field"><input type="checkbox" name="active" ${p.active === 0 ? '' : 'checked'}> Produk aktif</label>
    <div class="modal-actions">
      <button type="button" class="btn btn-secondary" id="cancelProductBtn">Batal</button>
      <button type="submit" class="btn btn-primary">Simpan</button>
    </div></form>`;
}

function bindProductForm(id) {
  $('cancelProductBtn').addEventListener('click', closeModal);
  $('productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = {
      name: fd.get('name'), sku: fd.get('sku'), category_id: fd.get('category_id'),
      price: fd.get('price'), stock: fd.get('stock'), icon: fd.get('icon'),
      track_stock: fd.get('track_stock') ? 1 : 0, active: fd.get('active') ? 1 : 0,
    };
    try {
      if (id) await api(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      else await api('/api/products', { method: 'POST', body: JSON.stringify(body) });
      toast(id ? 'Produk diperbarui.' : 'Produk ditambahkan.', 'success');
      closeModal();
      await Promise.all([loadCategories(), loadPOSProducts(), loadProductsTable(), loadBootstrap()]);
    } catch (err) { toast(err.message, 'error'); }
  });
}

async function editProduct(id) {
  const rows = await api('/api/products?active=all');
  const p = rows.find((r) => r.id === id);
  if (!p) return;
  openModal('Edit Produk', productForm(p));
  bindProductForm(p.id);
}

async function deleteProduct(id) {
  if (!confirm('Hapus produk ini?')) return;
  try {
    await api(`/api/products/${id}`, { method: 'DELETE' });
    toast('Produk dihapus.', 'success');
    await Promise.all([loadCategories(), loadPOSProducts(), loadProductsTable(), loadBootstrap()]);
  } catch (err) { toast(err.message, 'error'); }
}

function renderCategoryList() {
  $('categoryList').innerHTML = state.categories.map((c) => `
    <div class="category-pill">
      <span>${esc(c.name)}</span>
      <span class="count">${c.product_count || 0}</span>
      <button title="Edit" data-edit-cat="${c.id}">✎</button>
      <button class="del" title="Hapus" data-del-cat="${c.id}">✕</button>
    </div>`).join('') || '<span class="muted">Belum ada kategori.</span>';
  $$('#categoryList [data-edit-cat]').forEach((b) => b.addEventListener('click', () => editCategory(Number(b.dataset.editCat))));
  $$('#categoryList [data-del-cat]').forEach((b) => b.addEventListener('click', () => deleteCategory(Number(b.dataset.delCat))));
}

async function addCategory() {
  const name = $('newCategoryName').value.trim();
  if (!name) return;
  try {
    await api('/api/categories', { method: 'POST', body: JSON.stringify({ name }) });
    $('newCategoryName').value = '';
    toast('Kategori ditambahkan.', 'success');
    await loadCategories();
  } catch (err) { toast(err.message, 'error'); }
}

async function editCategory(id) {
  const cat = state.categories.find((c) => c.id === id);
  if (!cat) return;
  const name = prompt('Nama kategori baru:', cat.name);
  if (name === null) return;
  try {
    await api(`/api/categories/${id}`, { method: 'PUT', body: JSON.stringify({ name: name.trim() }) });
    toast('Kategori diperbarui.', 'success');
    await Promise.all([loadCategories(), loadPOSProducts(), loadProductsTable()]);
  } catch (err) { toast(err.message, 'error'); }
}

async function deleteCategory(id) {
  if (!confirm('Hapus kategori ini? Produk terkait akan menjadi tanpa kategori.')) return;
  try {
    await api(`/api/categories/${id}`, { method: 'DELETE' });
    toast('Kategori dihapus.', 'success');
    await Promise.all([loadCategories(), loadPOSProducts(), loadProductsTable()]);
  } catch (err) { toast(err.message, 'error'); }
}

/* Transactions */
async function loadTransactions() {
  const params = new URLSearchParams();
  if ($('txFrom').value) params.set('from', $('txFrom').value);
  if ($('txTo').value) params.set('to', $('txTo').value);
  if ($('txSearch').value.trim()) params.set('search', $('txSearch').value.trim());
  params.set('limit', '100');
  const rows = await api(`/api/transactions?${params.toString()}`);
  if (!rows.length) {
    $('transactionsTableBody').innerHTML = '<tr><td colspan="7" class="table-empty">Belum ada transaksi.</td></tr>';
    return;
  }
  $('transactionsTableBody').innerHTML = rows.map((t) => `<tr>
    <td><strong>${esc(t.code)}</strong></td>
    <td>${esc(t.created_at)}</td>
    <td>${esc(t.customer_name || '-')}</td>
    <td>${t.item_count}</td>
    <td>${esc(t.payment_method)}</td>
    <td class="num"><strong>${rp(t.total)}</strong></td>
    <td><div class="actions"><button class="btn btn-secondary btn-sm" data-receipt="${t.id}">Struk</button></div></td>
  </tr>`).join('');
  $$('#transactionsTableBody [data-receipt]').forEach((b) => b.addEventListener('click', () => showReceipt(Number(b.dataset.receipt))));
}

/* Reports */
async function loadReports() {
  const from = $('reportFrom').value || monthStartStr();
  const to = $('reportTo').value || todayStr();
  const r = await api(`/api/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  const s = r.summary || {};
  $('reportStats').innerHTML = [
    ['Pendapatan', rp(s.revenue), `${s.count || 0} transaksi`],
    ['Rata-rata', rp(s.average), 'per transaksi'],
    ['Diskon', rp(s.discount), 'total potongan'],
    ['Pajak', rp(s.tax), `kotor ${rp(s.gross)}`],
  ].map(([label, value, sub]) => `
    <div class="stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-sub">${sub}</div></div>
  `).join('');

  const max = Math.max(1, ...(r.daily || []).map((d) => Number(d.total)));
  $('dailyChart').innerHTML = (r.daily || []).length ? r.daily.map((d) => {
    const h = Math.max(2, Math.round((Number(d.total) / max) * 100));
    const label = String(d.date).slice(5);
    return `<div class="chart-col" title="${esc(d.date)}: ${rp(d.total)} (${d.count})">
      <div class="chart-val">${d.count}</div>
      <div class="chart-bar-wrap"><div class="chart-bar" style="height:${h}%"></div></div>
      <div class="chart-label">${esc(label)}</div>
    </div>`;
  }).join('') : '<div class="muted">Tidak ada data pada rentang ini.</div>';

  const mMax = Math.max(1, ...(r.byMethod || []).map((m) => Number(m.total)));
  $('methodBreakdown').innerHTML = (r.byMethod || []).length ? r.byMethod.map((m) => `
    <div class="breakdown-row">
      <span>${esc(m.method)}</span>
      <div class="breakdown-bar"><div class="breakdown-fill" style="width:${(Number(m.total) / mMax) * 100}%"></div></div>
      <span class="breakdown-val">${rp(m.total)}</span>
    </div>`).join('') : '<div class="muted">Tidak ada data.</div>';

  $('topProductsBody').innerHTML = (r.topProducts || []).length ? r.topProducts.map((p) => `
    <tr><td>${esc(p.name)}</td><td class="num">${p.qty}</td><td class="num">${rp(p.revenue)}</td></tr>
  `).join('') : '<tr><td colspan="3" class="table-empty">Tidak ada data.</td></tr>';

  $('lowStockBody').innerHTML = (r.lowStock || []).length ? r.lowStock.map((p) => `
    <tr><td>${esc(p.name)}</td><td>${esc(p.sku || '-')}</td><td class="num"><span class="badge ${p.stock <= 0 ? 'badge-out' : 'badge-low'}">${p.stock}</span></td></tr>
  `).join('') : '<tr><td colspan="3" class="table-empty">Stok aman.</td></tr>';
}

/* Settings */
function syncSettingsForm() {
  const s = state.settings || {};
  if ($('setCafeName') && document.activeElement.tagName !== 'INPUT') {
    $('setCafeName').value = s.cafe_name || '';
    $('setCafePhone').value = s.cafe_phone || '';
    $('setCafeAddress').value = s.cafe_address || '';
    $('setTaxPercent').value = s.tax_percent || '0';
    $('setLowStock').value = s.low_stock_threshold || '5';
    $('setReceiptFooter').value = s.receipt_footer || '';
  }
}

async function saveSettings() {
  try {
    const body = {
      cafe_name: $('setCafeName').value.trim(),
      cafe_phone: $('setCafePhone').value.trim(),
      cafe_address: $('setCafeAddress').value.trim(),
      tax_percent: $('setTaxPercent').value,
      low_stock_threshold: $('setLowStock').value,
      receipt_footer: $('setReceiptFooter').value.trim(),
    };
    state.settings = await api('/api/settings', { method: 'PUT', body: JSON.stringify(body) });
    $('taxLabel').textContent = String(Number(state.settings.tax_percent || 0));
    $('brandName').textContent = (state.settings.cafe_name || 'Starbas').split(' ')[0] || 'Starbas';
    renderCart();
    toast('Pengaturan disimpan.', 'success');
  } catch (err) { toast(err.message, 'error'); }
}

/* Modal */
function openModal(title, bodyHtml) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = bodyHtml;
  $('modalBackdrop').classList.remove('hidden');
}
function closeModal() { $('modalBackdrop').classList.add('hidden'); $('modalBody').innerHTML = ''; }

/* Init */
function bindEvents() {
  $$('.nav-item').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  $('posSearch').addEventListener('input', debounce(() => loadPOSProducts().catch(e => toast(e.message, 'error')), 250));
  $('clearCartBtn').addEventListener('click', () => { state.cart = []; renderCart(); });
  $('discountPercent').addEventListener('input', () => { $('discountPercent').dataset.touched = '1'; renderCart(); });
  $('paidAmount').addEventListener('input', renderCart);
  $$('#paymentMethods .pay-btn').forEach((b) => b.addEventListener('click', () => {
    state.paymentMethod = b.dataset.method;
    $$('#paymentMethods .pay-btn').forEach((x) => x.classList.toggle('active', x === b));
    renderCart();
  }));
  $('checkoutBtn').addEventListener('click', checkout);

  $('addProductBtn').addEventListener('click', () => { openModal('Tambah Produk', productForm()); bindProductForm(null); });
  $('productSearch').addEventListener('input', debounce(() => loadProductsTable().catch(e => toast(e.message, 'error')), 250));
  $('productCategoryFilter').addEventListener('change', () => loadProductsTable().catch(e => toast(e.message, 'error')));
  $('productActiveFilter').addEventListener('change', () => loadProductsTable().catch(e => toast(e.message, 'error')));
  $('addCategoryBtn').addEventListener('click', addCategory);
  $('newCategoryName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } });

  $('txRefreshBtn').addEventListener('click', () => loadTransactions().catch(e => toast(e.message, 'error')));
  $('reportRefreshBtn').addEventListener('click', () => loadReports().catch(e => toast(e.message, 'error')));
  $('saveSettingsBtn').addEventListener('click', saveSettings);

  $('modalClose').addEventListener('click', closeModal);
  $('modalBackdrop').addEventListener('click', (e) => { if (e.target === $('modalBackdrop')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
}

function debounce(fn, ms) {
  let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

async function init() {
  bindEvents();
  updateClock();
  setInterval(updateClock, 15000);
  const d = todayStr();
  $('txFrom').value = d; $('txTo').value = d;
  $('reportFrom').value = monthStartStr(); $('reportTo').value = d;
  try {
    await loadBootstrap();
    await loadCategories();
    await loadPOSProducts();
    renderCart();
  } catch (err) {
    console.error(err);
    toast('Gagal memuat data awal: ' + err.message, 'error');
  }
}

init();
