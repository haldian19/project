
    const formatRp = (num) => 'Rp ' + Math.round(num).toLocaleString('id-ID');
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const safeText = (v, max=120) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g,'').trim().slice(0,max);
    function sanitizeUrl(url){ try{ const u=new URL(String(url), window.location.origin); if(u.protocol==='http:'||u.protocol==='https:') return u.href; }catch{} return ''; }
    function safeImg(url, fallback=''){ const u=sanitizeUrl(url); return u || fallback; }
    let currentUser = null; // { role: 'owner'|'cashier'|'visitor', name: string }
    let currentRole = 'manager';
    let isOnline = true;
    let offlineSyncQueue = [];
    let addStockMode = 'existing';
    let shiftFilter = 'all';
    let reportPeriod = 'shift1';
    let shiftLogs = [
      { id:'SH-001', date:'2026-12-04', employee:'Raka', shift:'Shift 1', clockIn:'07:55', clockOut:'16:05', note:'Buka toko' },
      { id:'SH-002', date:'2026-12-04', employee:'Nadia', shift:'Shift 1', clockIn:'08:00', clockOut:'16:00', note:'' },
      { id:'SH-003', date:'2026-12-04', employee:'Dimas', shift:'Shift 2', clockIn:'15:55', clockOut:null, note:'Sedang berjalan' },
    ];

    let ingredients = [
      { id: 'ING-01', name: 'Biji Kopi Arabica House Blend', category: 'Coffee Beans', stock: 2400, minStock: 1000, unit: 'gram', costPerUnit: 240 },
      { id: 'ING-02', name: 'Fresh Milk Pasteurized', category: 'Dairy', stock: 4500, minStock: 2000, unit: 'ml', costPerUnit: 22 },
      { id: 'ING-03', name: 'Oat Milk Barista Edition', category: 'Plant Milk', stock: 1200, minStock: 1000, unit: 'ml', costPerUnit: 45 },
      { id: 'ING-04', name: 'Gula Aren Organik Cair', category: 'Syrup & Sweetener', stock: 1800, minStock: 600, unit: 'ml', costPerUnit: 35 },
      { id: 'ING-05', name: 'Sirup Vanilla Madagascar', category: 'Syrup & Sweetener', stock: 550, minStock: 500, unit: 'ml', costPerUnit: 60 },
      { id: 'ING-06', name: 'Matcha Uji Powder Grade A', category: 'Powder', stock: 420, minStock: 200, unit: 'gram', costPerUnit: 450 },
      { id: 'ING-07', name: 'Cup Iced 12oz + Lid Starbas', category: 'Packaging', stock: 85, minStock: 50, unit: 'pcs', costPerUnit: 1200 },
      { id: 'ING-08', name: 'Butter Croissant Frozen Dough', category: 'Bakery', stock: 18, minStock: 10, unit: 'pcs', costPerUnit: 9500 },
      { id: 'ING-09', name: 'Spaghetti & Smoked Beef Pack', category: 'Kitchen', stock: 14, minStock: 8, unit: 'porsi', costPerUnit: 16500 },
    ];

    const menuCatalog = [
      { id: 'MN-01', name: 'Es Kopi Susu Starbas', category: 'Espresso Based', station: 'bar', price: 28000, desc: 'Double ristretto house blend, fresh milk & gula aren organik.', img: 'https://images.unsplash.com/photo-1559496417-e7f25cb247f3?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-01', qty: 18 }, { ingId: 'ING-02', qty: 130 }, { ingId: 'ING-04', qty: 25 }, { ingId: 'ING-07', qty: 1 }] },
      { id: 'MN-02', name: 'Iced Caramel Macchiato', category: 'Espresso Based', station: 'bar', price: 35000, desc: 'Espresso shot di atas susu segar dingin & sirup vanilla.', img: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-01', qty: 18 }, { ingId: 'ING-02', qty: 150 }, { ingId: 'ING-05', qty: 20 }, { ingId: 'ING-07', qty: 1 }] },
      { id: 'MN-03', name: 'V60 Manual Brew Gayo', category: 'Manual Brew', station: 'bar', price: 32000, desc: 'Single origin Aceh Gayo washed, notes floral & citrus.', img: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-01', qty: 15 }, { ingId: 'ING-07', qty: 1 }] },
      { id: 'MN-04', name: 'Uji Matcha Oat Latte', category: 'Non-Coffee', station: 'bar', price: 38000, desc: 'Pure ceremonial Uji matcha dikocok dengan oat milk creamy.', img: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-06', qty: 12 }, { ingId: 'ING-03', qty: 160 }, { ingId: 'ING-07', qty: 1 }] },
      { id: 'MN-05', name: 'French Butter Croissant', category: 'Pastry & Bakery', station: 'kitchen', price: 26000, desc: 'Croissant renyah berlapis mentega Prancis hangat.', img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-08', qty: 1 }] },
      { id: 'MN-06', name: 'Almond Pain au Chocolat', category: 'Pastry & Bakery', station: 'kitchen', price: 30000, desc: 'Pastry cokelat hitam dengan taburan kacang almond panggang.', img: 'https://images.unsplash.com/photo-1530610476181-d83430b64dcd?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-08', qty: 1 }] },
      { id: 'MN-07', name: 'Truffle Smoked Beef Aglio Olio', category: 'Main Course', station: 'kitchen', price: 48000, desc: 'Spaghetti panggang bawang putih, smoked beef & minyak truffle.', img: 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-09', qty: 1 }] },
      { id: 'MN-08', name: 'Americano On The Rocks', category: 'Espresso Based', station: 'bar', price: 24000, desc: 'Double shot espresso arabica dengan air mineral dingin.', img: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80', recipe: [{ ingId: 'ING-01', qty: 18 }, { ingId: 'ING-07', qty: 1 }] }
    ];

    let tables = [
      { id: 'T1', name: 'Meja 01', zone: 'Indoor AC', seats: 2, status: 'occupied', guestName: 'Budi S.', since: '13:45', items: [{ uid: 101, menuId: 'MN-01', name: 'Es Kopi Susu Starbas', station: 'bar', basePrice: 28000, modPrice: 0, qty: 2, modifiers: ['Less Sugar', 'Fresh Milk'], note: '' },{ uid: 102, menuId: 'MN-05', name: 'French Butter Croissant', station: 'kitchen', basePrice: 26000, modPrice: 0, qty: 1, modifiers: ['Warm Up'], note: 'Potong dua' }]},
      { id: 'T2', name: 'Meja 02', zone: 'Indoor AC', seats: 4, status: 'available', guestName: '', since: '', items: [] },
      { id: 'T3', name: 'Meja 03', zone: 'Indoor AC', seats: 4, status: 'billing', guestName: 'Sinta & Tim', since: '13:10', items: [{ uid: 103, menuId: 'MN-07', name: 'Truffle Smoked Beef Aglio Olio', station: 'kitchen', basePrice: 48000, modPrice: 0, qty: 2, modifiers: ['Mild Spicy'], note: '' },{ uid: 104, menuId: 'MN-04', name: 'Uji Matcha Oat Latte', station: 'bar', basePrice: 38000, modPrice: 0, qty: 2, modifiers: ['No Sugar', 'Oat Milk'], note: '' }]},
      { id: 'T4', name: 'Meja 04', zone: 'Indoor AC', seats: 6, status: 'reserved', guestName: 'Reservasi: Ibu Maya (15:30)', since: '15:30', items: [] },
      { id: 'B1', name: 'Bar Seat 01', zone: 'Espresso Bar Counter', seats: 1, status: 'available', guestName: '', since: '', items: [] },
      { id: 'B2', name: 'Bar Seat 02', zone: 'Espresso Bar Counter', seats: 1, status: 'occupied', guestName: 'Andi (Coffee Geek)', since: '14:15', items: [{ uid: 105, menuId: 'MN-03', name: 'V60 Manual Brew Gayo', station: 'bar', basePrice: 32000, modPrice: 0, qty: 1, modifiers: ['No Sugar'], note: 'Seduh 92?C' }]},
      { id: 'O1', name: 'Terrace 01', zone: 'Outdoor Terrace', seats: 4, status: 'available', guestName: '', since: '', items: [] },
      { id: 'O2', name: 'Terrace 02', zone: 'Outdoor Terrace', seats: 4, status: 'available', guestName: '', since: '', items: [] },
    ];
    let members = [
      { id: 'MEM-01', name: 'Clarissa Putri', phone: '0812-8890-1122', tier: 'Gold Roaster', points: 420, stamps: 8 },
      { id: 'MEM-02', name: 'Reza Gunawan', phone: '0813-7741-9001', tier: 'Silver Brewer', points: 185, stamps: 4 },
      { id: 'MEM-03', name: 'Nadya Almira', phone: '0857-1122-3344', tier: 'Gold Roaster', points: 610, stamps: 9 },
    ];
    let kdsTickets = [
      { id: 'ORD-1042', source: 'Dine-In ? Meja 01', time: '14:24', elapsedSec: 340, status: 'preparing', items: [{ name: '2x Es Kopi Susu Starbas', station: 'bar', mods: 'Less Sugar, Fresh Milk', done: true },{ name: '1x French Butter Croissant', station: 'kitchen', mods: 'Warm Up ? Note: Potong dua', done: false }] },
      { id: 'ORD-1043', source: 'Dine-In ? Bar Seat 02', time: '14:28', elapsedSec: 95, status: 'new', items: [{ name: '1x V60 Manual Brew Gayo', station: 'bar', mods: 'No Sugar ? Note: Seduh 92?C', done: false }] }
    ];
    let purchaseOrders = [
      { id: 'PO-2026-089', date: '04 Des 2026', supplier: 'PT Roastery Nusantara', item: 'Biji Kopi Arabica House Blend (5.000g)', total: 1200000, status: 'Diterima' },
      { id: 'PO-2026-088', date: '03 Des 2026', supplier: 'CV Dairy Segar Sentosa', item: 'Fresh Milk Pasteurized (10.000ml)', total: 220000, status: 'Diterima' }
    ];
    let completedTransactions = [
      { id: 'INV-091', time: '09:15', shift: 'Shift 1', dayOffset: 0, type: 'Dine-In (Meja 02)', method: 'QRIS', total: 89000, cogs: 26500, itemsSummary: '2x Es Kopi Susu, 1x Croissant' },
      { id: 'INV-092', time: '10:40', shift: 'Shift 1', dayOffset: 0, type: 'Takeaway', method: 'Tunai', total: 64000, cogs: 19200, itemsSummary: '1x Caramel Macchiato, 1x Almond Pain' },
      { id: 'INV-093', time: '17:20', shift: 'Shift 2', dayOffset: 0, type: 'Delivery (GoFood)', method: 'GoPay / OVO / Dana', total: 142000, cogs: 43000, itemsSummary: '2x Truffle Aglio Olio, 1x Americano' },
      { id: 'INV-094', time: '13:50', shift: 'Shift 1', dayOffset: 0, type: 'Dine-In (Meja 01)', method: 'Tunai', total: 96000, cogs: 29800, itemsSummary: '2x Uji Matcha Oat Latte' },
      { id: 'INV-090', time: '11:10', shift: 'Shift 1', dayOffset: -1, type: 'Takeaway', method: 'QRIS', total: 74000, cogs: 22000, itemsSummary: '2x Americano, 1x Croissant' },
      { id: 'INV-089', time: '19:05', shift: 'Shift 2', dayOffset: -1, type: 'Dine-In (Meja 03)', method: 'Tunai', total: 156000, cogs: 51000, itemsSummary: '2x Aglio Olio, 2x Kopi Susu' },
      { id: 'INV-088', time: '15:30', shift: 'Shift 1', dayOffset: -3, type: 'Dine-In (Meja 02)', method: 'QRIS', total: 112000, cogs: 36000, itemsSummary: '2x Matcha, 2x Croissant' },
      { id: 'INV-087', time: '18:40', shift: 'Shift 2', dayOffset: -5, type: 'Takeaway', method: 'Tunai', total: 98000, cogs: 31000, itemsSummary: '2x Caramel Macchiato' },
      { id: 'INV-086', time: '14:15', shift: 'Shift 1', dayOffset: -12, type: 'Delivery', method: 'QRIS', total: 210000, cogs: 68000, itemsSummary: '4x Kopi Susu, 2x Pastry' },
      { id: 'INV-085', time: '20:10', shift: 'Shift 2', dayOffset: -20, type: 'Dine-In', method: 'Kartu Debit/Kredit', total: 185000, cogs: 59000, itemsSummary: '3x Main Course, 2x Minuman' },
      { id: 'INV-084', time: '13:05', shift: 'Shift 1', dayOffset: -40, type: 'Dine-In', method: 'Tunai', total: 245000, cogs: 79000, itemsSummary: 'Catering kecil meeting' },
      { id: 'INV-083', time: '19:30', shift: 'Shift 2', dayOffset: -75, type: 'Takeaway', method: 'QRIS', total: 132000, cogs: 42000, itemsSummary: '3x Kopi Susu, 1x Pastry' },
    ];
    let pettyCashLogs = [{ time: '08:05', type: 'in', amount: 1000000, note: 'Saldo Modal Awal Laci Kasir' },{ time: '11:30', type: 'out', amount: 35000, note: 'Beli 4 kantong es batu kristal tambahan' }];
    let currentOrder = { type: 'dine-in', tableId: 'T2', deliveryPlatform: 'GoFood (Komisi 20%)', memberId: null, discountLabel: '', discountPercent: 0, discountFixed: 0, includeTax: true, items: [] };
    let selectedCategory = 'Semua';
    let kdsStationFilter = 'all';
    let activeModContext = null;
    let selectedPayMethod = 'Tunai';
    let qrSimQuantities = { 'MN-01': 1, 'MN-05': 1 };

    function initApp() {
      renderCategoryTabs(); renderMenuGrid(); renderOrderContextBar(); renderCart();
      renderFloorPlan(); renderKdsBoard(); renderInventoryTable(); renderRecipesGrid(); renderPoHistory();
      renderShiftLogs(); renderReports(); updateLowStockAlerts(); renderVisitorMenu();
      addPrinterLog('SYSTEM READY: KDS Bar & Dapur terhubung via LAN.');
      const link = document.getElementById('visitor-menu-link');
      if (link) link.href = window.location.origin + window.location.pathname + '?mode=visitor';
      const params = new URLSearchParams(window.location.search);
      const mode = safeText(params.get('mode'), 20);
      if (mode === 'visitor') {
        currentUser = { role: 'visitor', name: 'Pengunjung QR' };
        const table = safeText(params.get('table'), 10);
        if (/^[A-Za-z0-9-]{1,10}$/.test(table)) window.__initialVisitorTable = table;
      }
      applySessionUI();
      setInterval(() => {
        const now = new Date();
        const clock = document.getElementById('live-clock');
        if (clock) clock.textContent = now.toTimeString().split(' ')[0];
        kdsTickets.forEach(t => t.elapsedSec++);
        const kdsView = document.getElementById('view-kds');
        if (kdsView && !kdsView.classList.contains('hidden')) renderKdsBoard();
      }, 1000);
    }

    let selectedLoginRole = 'owner';
    let loginAttempts = 0;
    let loginLockedUntil = 0;
    const STAFF_ACCOUNTS = [
      { role: 'owner', name: 'Raka (Owner)', pin: '1234' },
      { role: 'cashier', name: 'Nadia (Kasir)', pin: '0000' }
    ];
    function setLoginError(msg='') {
      const el = document.getElementById('login-error');
      if (!el) return;
      if (!msg) { el.classList.add('hidden'); el.textContent=''; return; }
      el.textContent = msg;
      el.classList.remove('hidden');
    }
    function selectLoginRole(role) {
      if (role !== 'owner' && role !== 'cashier') return;
      selectedLoginRole = role;
      const ownerBtn = document.getElementById('login-role-owner');
      const cashierBtn = document.getElementById('login-role-cashier');
      ownerBtn.className = 'login-role-btn px-3 py-2.5 rounded-lg text-sm ' + (role==='owner' ? 'font-bold bg-white text-espresso shadow-sm' : 'font-semibold text-stone-600');
      cashierBtn.className = 'login-role-btn px-3 py-2.5 rounded-lg text-sm ' + (role==='cashier' ? 'font-bold bg-white text-espresso shadow-sm' : 'font-semibold text-stone-600');
      setLoginError('');
    }
    function submitStaffLogin() {
      const now = Date.now();
      if (now < loginLockedUntil) {
        const sec = Math.ceil((loginLockedUntil - now)/1000);
        setLoginError('Terlalu banyak percobaan. Coba lagi dalam ' + sec + ' detik.');
        return;
      }
      const username = safeText(document.getElementById('login-username').value, 40);
      const pin = safeText(document.getElementById('login-pin').value, 12);
      if (!/^[0-9]{4,12}$/.test(pin)) { setLoginError('PIN harus 4-12 digit angka.'); return; }
      if (username && !/^[a-zA-Z0-9 ._-]{2,40}$/.test(username)) { setLoginError('Nama pengguna mengandung karakter tidak valid.'); return; }
      const account = STAFF_ACCOUNTS.find(a => a.role === selectedLoginRole && a.pin === pin);
      if (!account) {
        loginAttempts += 1;
        if (loginAttempts >= 5) { loginLockedUntil = Date.now() + 30_000; loginAttempts = 0; setLoginError('Terlalu banyak percobaan. Coba lagi dalam 30 detik.'); }
        else setLoginError('Nama pengguna, PIN, atau peran akses tidak sesuai.');
        return;
      }
      loginAttempts = 0; loginLockedUntil = 0; setLoginError('');
      currentUser = { role: account.role, name: username || account.name };
      currentRole = account.role === 'owner' ? 'manager' : 'cashier';
      document.getElementById('login-pin').value = '';
      applySessionUI();
      showToast('Berhasil masuk sebagai ' + esc(currentUser.name) + '.');
    }
    function loginAs(role) { // compatibility
      if (role === 'visitor') { currentUser = { role:'visitor', name:'Pengunjung QR' }; applySessionUI(); return; }
      selectLoginRole(role);
      submitStaffLogin();
    }

    function logoutApp() {
      currentUser = null;
      const u = document.getElementById('login-username'); if (u) u.value = '';
      const p = document.getElementById('login-pin'); if (p) p.value = '';
      applySessionUI();
    }

    function copyVisitorLink() {
      const link = window.location.origin + window.location.pathname + '?mode=visitor';
      const input = document.getElementById('visitor-menu-link');
      if (input) input.href = link;
      navigator.clipboard?.writeText(link).then(()=>showToast('Link web menu pengunjung disalin.')).catch(()=>{
        prompt('Salin link menu pengunjung:', link);
      });
    }

    function applySessionUI() {
      const login = document.getElementById('login-screen');
      const app = document.getElementById('app-shell');
      const visitor = document.getElementById('visitor-screen');
      if (!currentUser) {
        login.classList.remove('hidden'); app.classList.add('hidden'); visitor.classList.add('hidden');
        return;
      }
      login.classList.add('hidden');
      if (currentUser.role === 'visitor') {
        visitor.classList.remove('hidden'); app.classList.add('hidden');
        renderVisitorMenu();
        return;
      }
      visitor.classList.add('hidden'); app.classList.remove('hidden');
      const roleLabel = currentUser.role === 'owner' ? 'Akses Penuh' : 'Operasional (Tanpa Laporan Keuangan)';
      document.getElementById('header-user-name').textContent = safeText(currentUser.name,40);
      document.getElementById('header-user-role').textContent = roleLabel;
      document.getElementById('sidebar-user-name').textContent = safeText(currentUser.name,40);
      document.getElementById('sidebar-role-tag').textContent = currentUser.role === 'owner' ? 'Owner' : 'Kasir';
      document.getElementById('sidebar-role-tag').className = 'font-bold ' + (currentUser.role === 'owner' ? 'text-sage' : 'text-amberwarm');
      document.querySelectorAll('#app-nav .nav-btn').forEach(btn => btn.classList.remove('hidden'));
      if (currentUser.role === 'cashier') document.getElementById('nav-reports').classList.add('hidden');
      updateHeaderShiftLabel();
      const defaultTab = currentUser.role === 'cashier' && !document.getElementById('view-reports').classList.contains('hidden') ? 'pos' : 'pos';
      switchTab(defaultTab);
      renderReports(); renderShiftLogs(); renderInventoryTable();
    }

    function requireOwner(actionLabel) {
      if (currentUser && currentUser.role === 'owner') return true;
      showToast((actionLabel || 'Fitur ini') + ' hanya tersedia untuk Owner.');
      return false;
    }
    function switchTab(tabName) {
      if (tabName === 'reports' && currentUser && currentUser.role !== 'owner') {
        showToast('Laporan Keuangan khusus Owner.');
        tabName = 'pos';
      }
      ['pos','tables','kds','inventory','shifts','reports'].forEach(v => {
        const view = document.getElementById('view-'+v);
        if (view) view.classList.add('hidden');
        const btn = document.getElementById('nav-'+v);
        if (btn) { btn.classList.remove('bg-espresso','text-cream','shadow-sm'); btn.classList.add('text-stone-600','hover:bg-stoneborder/60'); }
      });
      const target = document.getElementById('view-'+tabName);
      if (target) target.classList.remove('hidden');
      const activeBtn = document.getElementById('nav-'+tabName);
      if (activeBtn) { activeBtn.classList.add('bg-espresso','text-cream','shadow-sm'); activeBtn.classList.remove('text-stone-600','hover:bg-stoneborder/60'); }
      if (tabName==='tables') renderFloorPlan();
      if (tabName==='kds') renderKdsBoard();
      if (tabName==='inventory') { renderInventoryTable(); updateLowStockAlerts(); renderRecipesGrid(); renderPoHistory(); }
      if (tabName==='shifts') renderShiftLogs();
      if (tabName==='reports') renderReports();
    }
    function switchRole(role) { currentRole = role; }
    function toggleNetworkMode() {
      isOnline = !isOnline;
      const btn=document.getElementById('network-toggle-btn'), dot=document.getElementById('network-dot'), label=document.getElementById('network-label');
      if (isOnline) {
        btn.className='flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition bg-sage/20 border-sage/50 text-emerald-200';
        dot.className='w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse'; label.textContent='Online';
        if (offlineSyncQueue.length>0){ showToast('Koneksi pulih! Menyinkronkan '+offlineSyncQueue.length+' transaksi offline ke cloud...'); offlineSyncQueue=[]; updateSyncBadge(); }
        else showToast('Koneksi Internet Online.');
      } else {
        btn.className='flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition bg-amberwarm/25 border-amberwarm text-amber-200';
        dot.className='w-2.5 h-2.5 rounded-full bg-amberwarm'; label.textContent='Mode Offline';
        showToast('Mode Offline Aktif: Transaksi tetap berjalan & disimpan di antrean lokal.');
      }
    }
    function updateSyncBadge(){ const b=document.getElementById('sync-queue-badge'); if(offlineSyncQueue.length>0){b.classList.remove('hidden');b.textContent=offlineSyncQueue.length+' Antrean';} else b.classList.add('hidden'); }

    function renderCategoryTabs() {
      const categories = ['Semua','Espresso Based','Manual Brew','Non-Coffee','Pastry & Bakery','Main Course'];
      document.getElementById('category-tabs').innerHTML = categories.map(cat => {
        const active = selectedCategory===cat;
        return '<button onclick="selectCategory(\''+esc(cat)+'\')" class="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition '+(active?'bg-espresso text-cream shadow-xs':'bg-white border border-stoneborder text-stone-600 hover:bg-parchment')+'">'+esc(cat)+'</button>';
      }).join('');
    }
    function selectCategory(cat){ selectedCategory=cat; renderCategoryTabs(); renderMenuGrid(); }
    function renderMenuGrid() {
      const q = (document.getElementById('menu-search').value||'').toLowerCase();
      const filtered = menuCatalog.filter(m => (selectedCategory==='Semua'||m.category===selectedCategory) && (m.name.toLowerCase().includes(q)||m.desc.toLowerCase().includes(q)));
      const grid = document.getElementById('menu-grid');
      grid.innerHTML = filtered.map(item => {
        const isBar = item.station==='bar';
        const stationBadge = isBar ? 'bg-espresso/80 text-amber-100' : 'bg-terracotta/90 text-white';
        const stationLabel = isBar ? '? Bar' : '?? Kitchen';
        return '<div onclick="openModifierModal(\''+item.id+'\')" class="menu-card bg-white rounded-2xl border border-stoneborder overflow-hidden cursor-pointer group flex flex-col">' +
          '<div class="img-wrap relative h-36 sm:h-40 overflow-hidden bg-parchment">' +
            '<img src="'+esc(safeImg(item.img))+'" alt="'+esc(item.name)+'" loading="lazy" class="w-full h-full object-cover" onerror="this.style.display=\'none\'">' +
            '<div class="absolute top-2.5 left-2.5 z-10"><span class="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider '+stationBadge+' backdrop-blur-sm">'+stationLabel+'</span></div>' +
            '<div class="absolute top-2.5 right-2.5 z-10"><span class="px-2 py-1 rounded-lg bg-white/90 backdrop-blur-sm font-mono text-[10px] font-bold text-espresso">'+item.id+'</span></div>' +
            '<div class="absolute bottom-2.5 left-2.5 z-10"><span class="px-2.5 py-1 rounded-lg bg-black/35 backdrop-blur-sm text-[10px] font-semibold text-white">'+item.category+'</span></div>' +
          '</div>' +
          '<div class="p-3.5 flex flex-col flex-1">' +
            '<h3 class="font-bold text-sm text-espresso group-hover:text-terracotta transition leading-snug">'+esc(item.name)+'</h3>' +
            '<p class="text-[11px] text-stone-500 mt-1 line-clamp-2 leading-relaxed flex-1">'+esc(item.desc)+'</p>' +
            '<div class="mt-3 pt-2.5 border-t border-stoneborder/70 flex items-center justify-between">' +
              '<span class="font-mono font-extrabold text-sm text-espresso">'+formatRp(item.price)+'</span>' +
              '<span class="w-8 h-8 rounded-xl bg-cream group-hover:bg-terracotta group-hover:text-white flex items-center justify-center font-bold text-base transition shadow-sm">+</span>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    function setOrderType(type) {
      currentOrder.type = type;
      ['dine-in','takeaway','delivery'].forEach(t => {
        const btn = document.getElementById('otype-'+t);
        btn.className = t===type ? 'otype-btn py-1.5 rounded-lg text-xs font-bold bg-white text-espresso shadow-xs transition' : 'otype-btn py-1.5 rounded-lg text-xs font-bold text-stone-500 hover:text-espresso transition';
      });
      renderOrderContextBar(); renderCart();
    }
    function renderOrderContextBar() {
      const bar = document.getElementById('order-context-bar');
      if (currentOrder.type==='dine-in') {
        const opts = tables.map(t => '<option value="'+t.id+'" '+(t.id===currentOrder.tableId?'selected':'')+'>'+t.name+' ('+t.zone+' ? '+(t.status==='available'?'Kosong':'Aktif')+')</option>').join('');
        bar.innerHTML = '<span class="font-semibold text-stone-600">Pilih Meja:</span><select onchange="loadTableIntoPos(this.value)" class="flex-1 bg-white border border-stoneborder rounded-lg px-2.5 py-1.5 font-bold text-espresso">'+opts+'</select>';
      } else if (currentOrder.type==='takeaway') {
        bar.innerHTML = '<span class="font-semibold text-stone-600">Kemasan Takeaway:</span><span class="font-mono font-bold text-terracottadark bg-amberlight px-2.5 py-1 rounded-lg">+Rp 2.000 (Paper Bag & Cup Holder)</span>';
      } else {
        bar.innerHTML = '<span class="font-semibold text-stone-600">Platform Ojol:</span><select onchange="currentOrder.deliveryPlatform=this.value;renderCart();" class="flex-1 bg-white border border-stoneborder rounded-lg px-2.5 py-1.5 font-bold text-espresso"><option value="GoFood (Komisi 20%)">GoFood (+20% Komisi App)</option><option value="GrabFood (Komisi 20%)">GrabFood (+20% Komisi App)</option><option value="ShopeeFood (Komisi 15%)">ShopeeFood (+15% Komisi App)</option></select>';
      }
    }

    function openModifierModal(menuId) {
      const menu = menuCatalog.find(m=>m.id===menuId); if(!menu) return;
      activeModContext = { menu, qty:1, sugar:'Normal Sugar', milk:'Fresh Milk', milkPrice:0, spice:'No Spicy' };
      document.getElementById('mod-item-cat').textContent = menu.category;
      document.getElementById('mod-item-name').textContent = menu.name;
      document.getElementById('mod-qty').textContent = '1';
      document.getElementById('mod-custom-note').value = '';
      document.getElementById('addon-shot').checked = false;
      document.getElementById('addon-caramel').checked = false;
      if(menu.station==='bar'){ document.getElementById('mod-drink-section').classList.remove('hidden'); document.getElementById('mod-food-section').classList.add('hidden'); }
      else { document.getElementById('mod-drink-section').classList.add('hidden'); document.getElementById('mod-food-section').classList.remove('hidden'); }
      refreshModifierButtons(); updateModifierTotal(); document.getElementById('modifier-modal').classList.remove('hidden');
    }
    function selectModOption(group,val,extraPrice=0){ if(group==='sugar') activeModContext.sugar=val; if(group==='milk'){activeModContext.milk=val; activeModContext.milkPrice=extraPrice;} if(group==='spice') activeModContext.spice=val; refreshModifierButtons(); updateModifierTotal(); }
    function refreshModifierButtons(){
      document.querySelectorAll('.mod-sugar-btn').forEach(b=>{ const active=b.textContent.includes(activeModContext.sugar.split(' ')[0]); b.className='mod-sugar-btn py-2 px-2 rounded-xl border font-semibold '+(active?'border-terracotta bg-amberlight text-espresso':'border-stoneborder text-stone-600'); });
      document.querySelectorAll('.mod-milk-btn').forEach(b=>{ const active=b.textContent.includes(activeModContext.milk); b.className='mod-milk-btn py-2 px-2 rounded-xl border font-semibold text-center '+(active?'border-terracotta bg-amberlight text-espresso':'border-stoneborder text-stone-600'); });
      document.querySelectorAll('.mod-spice-btn').forEach(b=>{ const active=b.textContent.includes(activeModContext.spice.split(' ')[0]); b.className='mod-spice-btn py-2 px-2 rounded-xl border font-semibold '+(active?'border-terracotta bg-amberlight text-espresso':'border-stoneborder text-stone-600'); });
    }
    function changeModQty(delta){ activeModContext.qty=Math.max(1,activeModContext.qty+delta); document.getElementById('mod-qty').textContent=activeModContext.qty; updateModifierTotal(); }
    function updateModifierTotal(){ let extra=0; if(activeModContext.menu.station==='bar'){ extra+=activeModContext.milkPrice; if(document.getElementById('addon-shot').checked) extra+=6000; if(document.getElementById('addon-caramel').checked) extra+=4000; } const total=(activeModContext.menu.price+extra)*activeModContext.qty; document.getElementById('mod-total-price').textContent=formatRp(total); }
    function confirmAddModifiedItem(){
      const m=activeModContext.menu; let modPrice=0, mods=[];
      if(m.station==='bar'){ mods.push(activeModContext.sugar,activeModContext.milk); modPrice+=activeModContext.milkPrice; if(document.getElementById('addon-shot').checked){mods.push('+Extra Shot'); modPrice+=6000;} if(document.getElementById('addon-caramel').checked){mods.push('+Caramel Drizzle'); modPrice+=4000;} }
      else { mods.push(activeModContext.spice); if(document.getElementById('addon-warmup').checked) mods.push('Warm Up'); }
      const customNote=document.getElementById('mod-custom-note').value.trim();
      currentOrder.items.push({ uid:Date.now()+Math.random(), menuId:m.id, name:m.name, station:m.station, basePrice:m.price, modPrice, qty:activeModContext.qty, modifiers:mods, note:customNote });
      closeModal('modifier-modal'); renderCart(); showToast('Ditambahkan: '+activeModContext.qty+'x '+m.name);
    }
    function calculateBillBreakdown(itemsList=currentOrder.items){
      const subtotal = itemsList.reduce((acc,it)=>acc+((it.basePrice+it.modPrice)*it.qty),0);
      let extraCharge=0, extraLabel='';
      if(itemsList.length>0){ if(currentOrder.type==='takeaway'){ extraCharge=2000; extraLabel='Biaya Kemasan Takeaway'; } else if(currentOrder.type==='delivery'){ const rate=currentOrder.deliveryPlatform.includes('15%')?0.15:0.20; extraCharge=Math.round(subtotal*rate); extraLabel='Markup '+currentOrder.deliveryPlatform.split(' ')[0]; } }
      let discount=0; if(currentOrder.discountPercent>0) discount+=Math.round(subtotal*(currentOrder.discountPercent/100)); if(currentOrder.discountFixed>0) discount+=currentOrder.discountFixed; discount=Math.min(discount,subtotal);
      const taxable=Math.max(0,subtotal+extraCharge-discount);
      const serviceAndTax=currentOrder.includeTax?Math.round(taxable*0.16):0;
      const grandTotal=taxable+serviceAndTax;
      return {subtotal,extraCharge,extraLabel,discount,serviceAndTax,grandTotal};
    }
    function renderCart(){
      const container=document.getElementById('cart-items-container');
      if(currentOrder.items.length===0){
        container.innerHTML='<div class="h-full flex flex-col items-center justify-center text-center text-stone-400 py-8"><div class="w-12 h-12 rounded-2xl bg-cream flex items-center justify-center text-xl mb-2">?</div><p class="text-xs font-semibold text-stone-500">Keranjang Pesanan Kosong</p><p class="text-[11px] mt-0.5">Pilih menu di sebelah kiri atau klik meja terisi.</p></div>';
      } else {
        container.innerHTML=currentOrder.items.map((item,idx)=>{
          const lineTotal=(item.basePrice+item.modPrice)*item.qty;
          return '<div class="p-2.5 rounded-2xl bg-cream/70 border border-stoneborder flex items-start justify-between gap-2"><div class="min-w-0 flex-1"><div class="flex items-center gap-1.5"><span class="font-bold text-xs text-espresso truncate">'+item.name+'</span></div><div class="text-[11px] text-stone-500 mt-0.5">'+item.modifiers.join(' ? ')+'</div>'+ (item.note?'<div class="text-[11px] text-terracottadark font-medium mt-0.5">?? "'+item.note+'"</div>':'') +'<div class="font-mono font-bold text-xs text-espresso mt-1">'+formatRp(lineTotal)+'</div></div><div class="flex items-center gap-1 bg-white border border-stoneborder rounded-xl p-0.5 shrink-0"><button onclick="updateCartItemQty('+idx+',-1)" class="w-6 h-6 rounded-lg hover:bg-parchment font-bold text-xs">-</button><span class="w-5 text-center font-mono text-xs font-bold">'+item.qty+'</span><button onclick="updateCartItemQty('+idx+',1)" class="w-6 h-6 rounded-lg hover:bg-parchment font-bold text-xs">+</button></div></div>';
        }).join('');
      }
      const b=calculateBillBreakdown();
      document.getElementById('bill-subtotal').textContent=formatRp(b.subtotal);
      const extraRow=document.getElementById('bill-extra-row'); if(b.extraCharge>0){extraRow.classList.remove('hidden');document.getElementById('bill-extra-label').textContent=b.extraLabel;document.getElementById('bill-extra-val').textContent=formatRp(b.extraCharge);} else extraRow.classList.add('hidden');
      const discRow=document.getElementById('bill-discount-row'); if(b.discount>0){discRow.classList.remove('hidden');document.getElementById('bill-discount-label').textContent=currentOrder.discountLabel||'Diskon Promo';document.getElementById('bill-discount-val').textContent='-'+formatRp(b.discount);} else discRow.classList.add('hidden');
      document.getElementById('bill-tax-label').textContent=currentOrder.includeTax?'Service (5%) & PB1 (11%)':'Pajak & Service (Nonaktif)';
      document.getElementById('bill-tax-val').textContent=formatRp(b.serviceAndTax);
      document.getElementById('bill-grand-total').textContent=formatRp(b.grandTotal);
    }
    function updateCartItemQty(index,delta){ currentOrder.items[index].qty+=delta; if(currentOrder.items[index].qty<=0) currentOrder.items.splice(index,1); renderCart(); }
    function attemptClearCart(){ if(currentOrder.items.length===0) return; if(!(currentUser && currentUser.role==='owner')){ showToast('Akses ditolak: Void pesanan hanya untuk Owner.'); return; } currentOrder.items=[]; currentOrder.discountPercent=0; currentOrder.discountFixed=0; currentOrder.discountLabel=''; renderCart(); showToast('Pesanan di-void oleh Manajer.'); }

    function saveOrderToTable(){
      if(currentOrder.items.length===0){ showToast('Tambahkan minimal 1 menu terlebih dahulu.'); return; }
      const nowStr = new Date().toTimeString().slice(0,5);
      let sourceLabel = 'Takeaway';
      if(currentOrder.type==='dine-in'){ const tbl=tables.find(t=>t.id===currentOrder.tableId); if(tbl){ tbl.status='occupied'; tbl.guestName=tbl.guestName||'Tamu Walk-in'; tbl.since=tbl.since||nowStr; tbl.items=JSON.parse(JSON.stringify(currentOrder.items)); sourceLabel='Dine-In ? '+tbl.name; } }
      else if(currentOrder.type==='delivery'){ sourceLabel=currentOrder.deliveryPlatform.split(' ')[0]; }
      dispatchItemsToKds(sourceLabel, currentOrder.items); renderFloorPlan(); showToast('Pesanan disimpan & tiket dikirim ke Bar/Dapur ('+sourceLabel+')');
    }
    function dispatchItemsToKds(sourceLabel, itemsList){
      const orderNum='ORD-'+Math.floor(1044+Math.random()*900); const nowStr=new Date().toTimeString().slice(0,5);
      const kdsItems=itemsList.map(it=>({name:it.qty+'x '+it.name, station:it.station, mods:it.modifiers.join(', ')+(it.note?' ? Note: '+it.note:''), done:false}));
      kdsTickets.unshift({id:orderNum, source:sourceLabel, time:nowStr, elapsedSec:0, status:'new', items:kdsItems});
      const barCount=kdsItems.filter(i=>i.station==='bar').length, kitCount=kdsItems.filter(i=>i.station==='kitchen').length;
      if(barCount>0) addPrinterLog('['+nowStr+'] PRINT -> BAR01 ('+orderNum+'): '+barCount+' minuman ('+sourceLabel+')');
      if(kitCount>0) addPrinterLog('['+nowStr+'] PRINT -> KITCHEN02 ('+orderNum+'): '+kitCount+' makanan ('+sourceLabel+')');
      renderKdsBoard();
    }
    function openPaymentModal(){
      if(currentOrder.items.length===0){ showToast('Keranjang masih kosong.'); return; }
      const b=calculateBillBreakdown(); document.getElementById('pay-modal-total').textContent=formatRp(b.grandTotal);
      document.getElementById('cash-received-input').value=b.grandTotal; selectPayMethod('Tunai'); calculateCashChange();
      document.getElementById('payment-modal').classList.remove('hidden');
    }
    function selectPayMethod(method){
      selectedPayMethod=method;
      document.querySelectorAll('.pm-btn').forEach(btn=>{ btn.className = btn.id==='pm-'+method ? 'pm-btn p-2.5 rounded-xl border-2 border-terracotta bg-amberlight/50 font-bold text-center' : 'pm-btn p-2.5 rounded-xl border border-stoneborder font-bold text-center hover:bg-cream'; });
      if(method==='Tunai'){ document.getElementById('pay-cash-section').classList.remove('hidden'); document.getElementById('pay-qris-section').classList.add('hidden'); }
      else { document.getElementById('pay-cash-section').classList.add('hidden'); document.getElementById('pay-qris-section').classList.remove('hidden'); }
    }
    function setQuickCash(val){ const b=calculateBillBreakdown(); document.getElementById('cash-received-input').value = val==='exact'?b.grandTotal:val; calculateCashChange(); }
    function calculateCashChange(){
      const b=calculateBillBreakdown(); const paid=Number(document.getElementById('cash-received-input').value)||0; const change=paid-b.grandTotal; const el=document.getElementById('cash-change-display');
      if(change<0){ el.textContent='Kurang '+formatRp(Math.abs(change)); el.className='font-mono font-extrabold text-base text-red-600'; }
      else { el.textContent=formatRp(change); el.className='font-mono font-extrabold text-base text-sage'; }
    }
    function finalizeTransaction(){
      const b=calculateBillBreakdown(); const paid=selectedPayMethod==='Tunai'?(Number(document.getElementById('cash-received-input').value)||0):b.grandTotal;
      if(selectedPayMethod==='Tunai' && paid<b.grandTotal){ showToast('Nominal uang tunai kurang dari total tagihan.'); return; }
      let txCogs=0;
      currentOrder.items.forEach(item=>{
        const menu=menuCatalog.find(m=>m.id===item.menuId);
        if(menu&&menu.recipe){ menu.recipe.forEach(r=>{ const ing=ingredients.find(i=>i.id===r.ingId); if(ing){ const usedQty=r.qty*item.qty; ing.stock=Math.max(0,ing.stock-usedQty); txCogs+=usedQty*ing.costPerUnit; } }); }
        if(item.modifiers.includes('Oat Milk')){ const oat=ingredients.find(i=>i.id==='ING-03'); if(oat){ oat.stock=Math.max(0,oat.stock-(120*item.qty)); txCogs+=120*item.qty*oat.costPerUnit; } }
      });
      const nowStr=new Date().toTimeString().slice(0,5);
      const sourceLabel=currentOrder.type==='dine-in'?'Dine-In ('+currentOrder.tableId+')':currentOrder.type==='takeaway'?'Takeaway':currentOrder.deliveryPlatform.split(' ')[0];
      dispatchItemsToKds(sourceLabel, currentOrder.items);
      if(currentOrder.type==='dine-in'){ const tbl=tables.find(t=>t.id===currentOrder.tableId); if(tbl){ tbl.status='available'; tbl.guestName=''; tbl.since=''; tbl.items=[]; } }
      let memberFooter='';
      if(currentOrder.memberId){ const mem=members.find(m=>m.id===currentOrder.memberId); if(mem){ const earnedPts=Math.floor(b.grandTotal/1000); mem.points+=earnedPts; mem.stamps=Math.min(10,mem.stamps+1); memberFooter='Member: '+mem.name+' (+'+earnedPts+' Poin | Stamp: '+mem.stamps+'/10)'; } }
      const invId='INV-'+Math.floor(100+Math.random()*899);
      const txRecord={id:invId,time:nowStr,shift:getCurrentShiftName(),dayOffset:0,type:sourceLabel,method:selectedPayMethod,total:b.grandTotal,cogs:txCogs,itemsSummary:currentOrder.items.map(i=>i.qty+'x '+i.name).join(', ')};
      completedTransactions.unshift(txRecord);
      if(!isOnline){ offlineSyncQueue.push(txRecord); updateSyncBadge(); }
      const change=paid-b.grandTotal;
      document.getElementById('receipt-printable').innerHTML = '<div class="text-center border-b border-dashed border-stone-400 pb-3 mb-3"><div class="font-extrabold text-sm tracking-wider">STARBAS COFFEE ROASTERY</div><div class="text-[10px] text-stone-500">Jl. Raya Kopi No. 88, Lampung Selatan</div><div class="text-[10px] text-stone-500">Telp: (0721) 889-120 ? NPWP: 09.412.881.2</div></div>'+
        '<div class="flex justify-between text-[10px] mb-1"><span>No. Struk: '+invId+'</span><span>'+nowStr+' WIB</span></div>'+
        '<div class="flex justify-between text-[10px] border-b border-dashed border-stone-400 pb-2 mb-2"><span>Tipe: '+sourceLabel+'</span><span>Metode: '+selectedPayMethod+'</span></div>'+
        '<div class="space-y-1.5 border-b border-dashed border-stone-400 pb-2.5 mb-2.5">'+currentOrder.items.map(it=>'<div><div class="flex justify-between font-bold"><span>'+it.qty+'x '+it.name+'</span><span>'+formatRp((it.basePrice+it.modPrice)*it.qty)+'</span></div><div class="text-[10px] text-stone-500 pl-3">'+it.modifiers.join(', ')+'</div></div>').join('')+'</div>'+
        '<div class="space-y-1 text-[10px] border-b border-dashed border-stone-400 pb-2.5 mb-2.5"><div class="flex justify-between"><span>Subtotal</span><span>'+formatRp(b.subtotal)+'</span></div>'+ (b.extraCharge>0?'<div class="flex justify-between"><span>'+b.extraLabel+'</span><span>'+formatRp(b.extraCharge)+'</span></div>':'') + (b.discount>0?'<div class="flex justify-between"><span>Diskon</span><span>-'+formatRp(b.discount)+'</span></div>':'') +'<div class="flex justify-between"><span>Service & PB1 (16%)</span><span>'+formatRp(b.serviceAndTax)+'</span></div><div class="flex justify-between font-extrabold text-xs pt-1"><span>TOTAL BAYAR</span><span>'+formatRp(b.grandTotal)+'</span></div><div class="flex justify-between"><span>Diterima ('+selectedPayMethod+')</span><span>'+formatRp(paid)+'</span></div><div class="flex justify-between"><span>Kembalian</span><span>'+formatRp(change)+'</span></div></div>'+
        (memberFooter?'<div class="text-center text-[10px] font-bold bg-stone-100 p-1.5 rounded mb-2">'+memberFooter+'</div>':'')+
        '<div class="text-center text-[10px] text-stone-500"><div>WiFi: Starbas_Guest / Pass: kopienak</div><div class="mt-1 font-bold">Terima Kasih Telah Menyeduh Bersama Kami!</div></div>';
      currentOrder.items=[]; currentOrder.discountPercent=0; currentOrder.discountFixed=0; currentOrder.discountLabel='';
      closeModal('payment-modal'); document.getElementById('receipt-modal').classList.remove('hidden');
      renderCart(); renderFloorPlan(); renderInventoryTable(); updateLowStockAlerts(); renderReports();
    }

    function openSplitBillModal(){
      if(currentOrder.items.length===0){ showToast('Tidak ada item dalam tagihan untuk dipisah.'); return; }
      updateEqualSplitPreview();
      document.getElementById('split-items-checklist').innerHTML = currentOrder.items.map((it,idx)=>'<label class="flex items-center justify-between p-2 rounded-xl border border-stoneborder bg-cream/50 cursor-pointer"><div class="flex items-center gap-2"><input type="checkbox" class="split-item-cb accent-terracotta" value="'+idx+'" /><span class="font-semibold">'+it.qty+'x '+it.name+'</span></div><span class="font-mono font-bold">'+formatRp((it.basePrice+it.modPrice)*it.qty)+'</span></label>').join('');
      document.getElementById('split-bill-modal').classList.remove('hidden');
    }
    function updateEqualSplitPreview(){ const pax=Math.max(2,Number(document.getElementById('split-pax-input').value)||2); const b=calculateBillBreakdown(); document.getElementById('split-pax-result').textContent=formatRp(b.grandTotal/pax)+' / org'; }
    function payOneEqualSplit(){ const pax=Math.max(2,Number(document.getElementById('split-pax-input').value)||2); const b=calculateBillBreakdown(); const portion=Math.round(b.grandTotal/pax); completedTransactions.unshift({id:'INV-SPL-'+Math.floor(10+Math.random()*89),time:new Date().toTimeString().slice(0,5),shift:getCurrentShiftName(),dayOffset:0,type:'Split Bill (1/'+pax+')',method:'QRIS',total:portion,cogs:Math.round(portion*0.3),itemsSummary:'Pembayaran Split Bill Rata'}); closeModal('split-bill-modal'); renderReports(); showToast('1 bagian Split Bill ('+formatRp(portion)+') berhasil dibayar!'); }
    function executeItemSplit(){ const checked=Array.from(document.querySelectorAll('.split-item-cb:checked')).map(cb=>Number(cb.value)); if(checked.length===0||checked.length===currentOrder.items.length){ showToast('Pilih sebagian item untuk dipisahkan ke tagihan terpisah.'); return; } const splitItems=checked.map(idx=>currentOrder.items[idx]); const splitBill=calculateBillBreakdown(splitItems); currentOrder.items=currentOrder.items.filter((_,idx)=>!checked.includes(idx)); completedTransactions.unshift({id:'INV-SPL-'+Math.floor(10+Math.random()*89),time:new Date().toTimeString().slice(0,5),shift:getCurrentShiftName(),dayOffset:0,type:'Split Bill Item',method:'Tunai',total:splitBill.grandTotal,cogs:Math.round(splitBill.subtotal*0.32),itemsSummary:splitItems.map(i=>i.qty+'x '+i.name).join(', ')}); closeModal('split-bill-modal'); renderCart(); renderReports(); showToast('Item terpilih lunas ('+formatRp(splitBill.grandTotal)+'). Sisa item tetap di meja.'); }
    function openMergeBillModal(){ const activeTables=tables.filter(t=>t.items.length>0); if(activeTables.length<2){ showToast('Minimal harus ada 2 meja terisi untuk menggabungkan tagihan.'); return; } const options=activeTables.map(t=>'<option value="'+t.id+'">'+t.name+' ('+t.guestName+' ? '+t.items.length+' item)</option>').join(''); document.getElementById('merge-target-table').innerHTML=options; document.getElementById('merge-source-table').innerHTML=options; document.getElementById('merge-source-table').selectedIndex=1; document.getElementById('merge-bill-modal').classList.remove('hidden'); }
    function executeMergeTables(){ const targetId=document.getElementById('merge-target-table').value, sourceId=document.getElementById('merge-source-table').value; if(targetId===sourceId){ showToast('Pilih dua meja yang berbeda.'); return; } const target=tables.find(t=>t.id===targetId), source=tables.find(t=>t.id===sourceId); target.items=[...target.items,...source.items]; target.guestName=target.guestName+' + '+source.name; source.items=[]; source.status='available'; source.guestName=''; source.since=''; closeModal('merge-bill-modal'); loadTableIntoPos(targetId); renderFloorPlan(); showToast('Tagihan '+source.name+' berhasil digabung ke '+target.name+'!'); }
    function applyBundlePromo(){ currentOrder.discountLabel='Bundle Kopi + Pastry (-Rp 8.000)'; currentOrder.discountFixed=8000; currentOrder.discountPercent=0; renderCart(); showToast('Promo Bundle Kopi + Croissant diterapkan!'); }
    function openPromoModal(){ document.getElementById('promo-modal').classList.remove('hidden'); }
    function setDiscount(label,pct){ currentOrder.discountLabel=label; currentOrder.discountPercent=pct; currentOrder.discountFixed=0; closeModal('promo-modal'); renderCart(); showToast('Promo '+label+' aktif!'); }
    function applyManualDiscount(){ const pct=Number(document.getElementById('manual-discount-input').value)||0; if(pct>20 && !(currentUser && currentUser.role==='owner')){ showToast('Akses ditolak: diskon di atas 20% hanya untuk Owner.'); return; } setDiscount('Diskon Manual ('+pct+'%)', pct); }
    function toggleTaxCharge(checked){ currentOrder.includeTax=checked; renderCart(); }
    function openMemberModal(){ document.getElementById('member-list-container').innerHTML=members.map(m=>'<div onclick="selectMember(\''+m.id+'\')" class="p-3 rounded-2xl border border-stoneborder hover:border-sage bg-cream/60 cursor-pointer flex items-center justify-between"><div><div class="font-bold text-espresso text-sm">'+m.name+' <span class="text-[10px] px-2 py-0.5 rounded-full bg-amberlight text-amber-900 ml-1">'+m.tier+'</span></div><div class="text-[11px] text-stone-500 mt-0.5">'+m.phone+' ? Stamp Kopi: '+m.stamps+'/10</div></div><div class="text-right"><div class="font-mono font-bold text-sage text-sm">'+m.points+' Pts</div><span class="text-[10px] underline text-terracottadark">Pilih Member</span></div></div>').join(''); document.getElementById('member-modal').classList.remove('hidden'); }
    function selectMember(memId){ currentOrder.memberId=memId; const mem=members.find(m=>m.id===memId); document.getElementById('selected-member-info').innerHTML='<span class="font-bold text-espresso">'+mem.name+'</span><span class="ml-1.5 font-mono text-[11px] text-sage font-bold">('+mem.points+' Pts ? '+mem.stamps+'/10 Stamp)</span>'; closeModal('member-modal'); showToast('Member '+mem.name+' terhubung ke pesanan.'); }

    function renderFloorPlan(){
      const zones=['Indoor AC','Espresso Bar Counter','Outdoor Terrace']; const container=document.getElementById('floor-plan-container');
      const occupiedCount=tables.filter(t=>t.status!=='available').length; document.getElementById('nav-table-badge').textContent=occupiedCount;
      container.innerHTML=zones.map(zone=>{ const zoneTables=tables.filter(t=>t.zone===zone); return '<div class="bg-white rounded-3xl border border-stoneborder p-4 md:p-5"><div class="flex items-center justify-between mb-3.5"><h2 class="font-extrabold text-sm uppercase tracking-wider text-roasted">'+zone+'</h2><span class="text-xs text-stone-400">'+zoneTables.length+' Meja</span></div><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">'+zoneTables.map(t=>{
        const total=t.items.reduce((s,i)=>s+((i.basePrice+i.modPrice)*i.qty),0); let borderClass='border-sage/40 bg-sagelight/30', badge='<span class="px-2 py-0.5 rounded-full bg-sage text-white text-[10px] font-bold">Kosong</span>';
        if(t.status==='occupied'){ borderClass='border-terracotta bg-amberlight/40'; badge='<span class="px-2 py-0.5 rounded-full bg-terracotta text-white text-[10px] font-bold">Terisi</span>'; }
        else if(t.status==='billing'){ borderClass='border-amberwarm bg-amber-100/60'; badge='<span class="px-2 py-0.5 rounded-full bg-amberwarm text-espresso text-[10px] font-bold">Menunggu Bayar</span>'; }
        else if(t.status==='reserved'){ borderClass='border-stone-400 bg-parchment'; badge='<span class="px-2 py-0.5 rounded-full bg-stone-600 text-white text-[10px] font-bold">Reservasi</span>'; }
        return '<div onclick="loadTableIntoPos(\''+t.id+'\')" class="rounded-2xl border-2 '+borderClass+' p-4 cursor-pointer hover:shadow-md transition flex flex-col justify-between min-h-[135px]"><div class="flex items-center justify-between"><span class="font-extrabold text-base text-espresso">'+t.name+'</span>'+badge+'</div><div class="my-2 text-xs">'+(t.status==='available'?'<span class="text-stone-500">Kapasitas '+t.seats+' Kursi ? Siap Terima Tamu</span>':'<div class="font-bold text-espresso truncate">'+t.guestName+'</div><div class="text-[11px] text-stone-500">Sejak '+t.since+' WIB ? '+t.items.length+' Menu</div>')+'</div><div class="pt-2 border-t border-stoneborder/80 flex items-center justify-between text-xs"><span class="font-mono font-bold text-espresso">'+(total>0?formatRp(total):'-')+'</span><span class="font-bold text-terracottadark">Buka POS &rarr;</span></div></div>';
      }).join('')+'</div></div>'; }).join('');
    }
    function loadTableIntoPos(tableId){ const tbl=tables.find(t=>t.id===tableId); if(!tbl) return; currentOrder.type='dine-in'; currentOrder.tableId=tableId; currentOrder.items=JSON.parse(JSON.stringify(tbl.items)); setOrderType('dine-in'); switchTab('pos'); showToast('Membuka '+tbl.name+' di Terminal Kasir'); }

    function setKdsFilter(filter){ kdsStationFilter=filter; document.querySelectorAll('.kds-filter-btn').forEach(b=>{ b.className='kds-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-stoneborder text-espresso'; }); document.getElementById('kds-filter-'+filter).className='kds-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-espresso text-cream'; const colBar=document.getElementById('kds-col-bar'), colKit=document.getElementById('kds-col-kitchen'); if(filter==='bar'){colBar.classList.remove('hidden');colKit.classList.add('hidden');} else if(filter==='kitchen'){colBar.classList.add('hidden');colKit.classList.remove('hidden');} else {colBar.classList.remove('hidden');colKit.classList.remove('hidden');} }
    function renderKdsBoard(){ const barList=document.getElementById('bar-tickets-list'), kitList=document.getElementById('kitchen-tickets-list'); let barHtml='', kitHtml='', barCount=0, kitCount=0; kdsTickets.forEach((ticket,tIdx)=>{ const mins=Math.floor(ticket.elapsedSec/60), secs=String(ticket.elapsedSec%60).padStart(2,'0'), isLate=mins>=8; const barItems=ticket.items.filter(i=>i.station==='bar'), kitItems=ticket.items.filter(i=>i.station==='kitchen'); if(barItems.length>0){barCount++; barHtml+=buildTicketCard(ticket,tIdx,barItems,mins+':'+secs,isLate);} if(kitItems.length>0){kitCount++; kitHtml+=buildTicketCard(ticket,tIdx,kitItems,mins+':'+secs,isLate);} }); barList.innerHTML=barHtml||'<div class="text-center text-xs text-stone-400 py-10">Semua pesanan minuman selesai ?</div>'; kitList.innerHTML=kitHtml||'<div class="text-center text-xs text-stone-400 py-10">Semua pesanan dapur selesai ??</div>'; document.getElementById('bar-ticket-count').textContent=barCount; document.getElementById('kitchen-ticket-count').textContent=kitCount; document.getElementById('nav-kds-badge').textContent=kdsTickets.length; }
    function buildTicketCard(ticket,tIdx,stationItems,timerStr,isLate){ 
      var itemsHtml = stationItems.map(function(it){
        var safeName = esc(it.name);
        return '<div onclick="toggleKdsItemDone('+tIdx+',\''+safeName.replace(/'/g,"&#39;")+'\')" class="flex items-start gap-2 cursor-pointer text-xs '+(it.done?'line-through text-stone-400':'text-espresso')+'">' +
          '<input type="checkbox" '+(it.done?'checked':'')+' class="mt-0.5 accent-sage" />' +
          '<div><div class="font-bold">'+safeName+'</div><div class="text-[11px] text-stone-500">'+esc(it.mods)+'</div></div></div>';
      }).join('');
      return '<div class="bg-white rounded-2xl border '+(isLate?'border-red-400':'border-stoneborder')+' p-3.5 shadow-xs">' +
        '<div class="flex items-center justify-between pb-2 mb-2 border-b border-stoneborder">' +
          '<div><span class="font-mono font-extrabold text-xs text-espresso">'+esc(ticket.id)+'</span><div class="text-[11px] font-bold text-terracottadark">'+esc(ticket.source)+'</div></div>' +
          '<span class="px-2 py-1 rounded-lg font-mono text-xs font-bold '+(isLate?'bg-red-100 text-red-700':'bg-amberlight text-amber-900')+'">'+esc(timerStr)+'</span>' +
        '</div>' +
        '<div class="space-y-2 mb-3">'+itemsHtml+'</div>' +
        '<button onclick="completeKdsTicket('+tIdx+')" class="w-full py-2 rounded-xl bg-sage hover:bg-[#31634B] text-white font-bold text-xs transition">Tandai Siap Diantar</button></div>';
    }
    function toggleKdsItemDone(tIdx,itemName){ var decoded=String(itemName).replace(/&#39;/g,"'"); const item=kdsTickets[tIdx].items.find(i=>i.name===decoded || esc(i.name)===itemName); if(item) item.done=!item.done; renderKdsBoard(); }
    function completeKdsTicket(tIdx){ const removed=kdsTickets.splice(tIdx,1)[0]; addPrinterLog('[DONE] Tiket '+removed.id+' ('+removed.source+') siap disajikan.'); renderKdsBoard(); showToast('Pesanan '+removed.id+' selesai & siap diantar!'); }
    function addPrinterLog(msg){ const log=document.getElementById('printer-spool-log'); log.innerHTML='<div class="p-2 rounded-lg bg-roasted/70 border border-[#5B4230]">'+msg+'</div>'+log.innerHTML; }

    function setInvSubTab(sub){ ['stock','recipes','po'].forEach(sv=>{ document.getElementById('inv-view-'+sv).classList.add('hidden'); document.getElementById('inv-tab-'+sv).className='inv-sub-btn px-3 py-1.5 rounded-lg text-xs font-bold text-stone-600'; }); document.getElementById('inv-view-'+sub).classList.remove('hidden'); document.getElementById('inv-tab-'+sub).className='inv-sub-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-espresso shadow-sm'; }
    function renderInventoryTable(){
      const lowItems = ingredients.filter(i => i.stock <= i.minStock);
      const totalValue = ingredients.reduce((sum,i)=>sum + (i.stock * i.costPerUnit), 0);
      document.getElementById('inv-kpi-total').textContent = ingredients.length;
      document.getElementById('inv-kpi-low').textContent = lowItems.length;
      document.getElementById('inv-kpi-value').textContent = formatRp(totalValue);
      document.getElementById('inventory-cards').innerHTML = ingredients.map(ing => {
        const isLow = ing.stock <= ing.minStock;
        const pct = Math.max(4, Math.min(100, Math.round((ing.stock / Math.max(ing.minStock * 2, 1)) * 100)));
        return '<div class="bg-white rounded-2xl border '+(isLow?'border-red-200':'border-stoneborder')+' p-4 flex flex-col gap-3 shadow-sm">' +
          '<div class="flex items-start justify-between gap-3">' +
            '<div class="min-w-0"><div class="flex items-center gap-2 flex-wrap"><span class="font-mono text-[10px] px-2 py-0.5 rounded-md bg-parchment text-stone-500">'+ing.id+'</span><span class="text-[10px] px-2 py-0.5 rounded-md '+(isLow?'bg-red-100 text-red-700':'bg-sagelight text-sage')+' font-bold">'+(isLow?'Stok Menipis':'Aman')+'</span></div>' +
            '<h3 class="font-bold text-sm text-espresso mt-1.5 leading-snug">'+esc(ing.name)+'</h3><div class="text-[11px] text-stone-500">'+esc(ing.category)+'</div></div>' +
            '<div class="w-10 h-10 rounded-xl '+(isLow?'bg-red-50 text-red-600':'bg-cream text-espresso')+' flex items-center justify-center shrink-0"><svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg></div>' +
          '</div>' +
          '<div><div class="flex justify-between text-[11px] mb-1"><span class="text-stone-500">Stok tersedia</span><span class="font-mono font-bold '+(isLow?'text-red-600':'text-espresso')+'">'+Number(ing.stock).toLocaleString('id-ID')+' '+esc(ing.unit)+'</span></div>' +
          '<div class="h-2 rounded-full bg-parchment overflow-hidden"><div class="h-full '+(isLow?'bg-red-500':'bg-sage')+'" style="width:'+pct+'%"></div></div>' +
          '<div class="flex justify-between text-[11px] text-stone-400 mt-1"><span>Min: '+Number(ing.minStock).toLocaleString('id-ID')+' '+esc(ing.unit)+'</span><span>'+formatRp(ing.costPerUnit)+'/'+esc(ing.unit)+'</span></div></div>' +
          '<div class="flex gap-2 pt-1"><button onclick="quickRestock(\''+ing.id+'\')" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-espresso text-cream text-xs font-bold hover:bg-roasted transition"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>+ Restock</button><button onclick="openAddStockModal(\''+ing.id+'\')" class="px-3 py-2 rounded-xl border border-stoneborder bg-cream text-xs font-bold text-espresso hover:bg-parchment transition">Detail</button></div>' +
        '</div>';
      }).join('');
      document.getElementById('po-ingredient').innerHTML = ingredients.map(i=>'<option value="'+i.id+'">'+i.name+' (Sisa: '+i.stock+' '+i.unit+')</option>').join('');
      const addSel = document.getElementById('add-stock-ingredient');
      if (addSel) addSel.innerHTML = ingredients.map(i=>'<option value="'+i.id+'">'+i.name+' ? '+i.stock+' '+i.unit+'</option>').join('');
    }
    function updateLowStockAlerts(){ const lowItems=ingredients.filter(i=>i.stock<=i.minStock); const banner=document.getElementById('low-stock-banner'); const navBadge=document.getElementById('nav-inv-badge'); if(lowItems.length>0){ banner.classList.remove('hidden'); navBadge.classList.remove('hidden'); document.getElementById('low-stock-banner-text').textContent=lowItems.length+' bahan baku menipis: '+lowItems.map(i=>i.name+' ('+i.stock+i.unit+')').join(', '); } else { banner.classList.add('hidden'); navBadge.classList.add('hidden'); } }
    function quickRestock(ingId){ openAddStockModal(ingId, 'existing'); }
    function renderRecipesGrid(){ document.getElementById('inv-view-recipes').innerHTML = menuCatalog.map(m=>{ let totalRecipeCost=0; const rows=m.recipe.map(r=>{ const ing=ingredients.find(i=>i.id===r.ingId); const cost=ing?ing.costPerUnit*r.qty:0; totalRecipeCost+=cost; return '<div class="flex justify-between text-stone-600"><span>? '+esc(ing?ing.name:r.ingId)+'</span><span class="font-mono font-semibold">'+r.qty+' '+(ing?ing.unit:'')+'</span></div>'; }).join(''); const margin=Math.round(((m.price-totalRecipeCost)/m.price)*100); return '<div class="bg-white rounded-2xl border border-stoneborder p-4 flex flex-col justify-between"><div><div class="flex justify-between items-start mb-2"><h3 class="font-bold text-sm text-espresso">'+m.name+'</h3><span class="px-2 py-0.5 rounded-md bg-sagelight text-sage font-mono font-bold text-[10px]">Margin '+margin+'%</span></div><div class="space-y-1 text-xs border-t border-stoneborder pt-2">'+rows+'</div></div><div class="mt-3 pt-2 border-t border-dashed border-stoneborder flex justify-between text-xs"><span class="text-stone-500">Modal Resep (HPP): <strong class="font-mono text-espresso">'+formatRp(totalRecipeCost)+'</strong></span><span class="text-stone-500">Jual: <strong class="font-mono text-terracottadark">'+formatRp(m.price)+'</strong></span></div></div>'; }).join(''); }
    function createPurchaseOrder(){ if(currentUser && currentUser.role==='cashier'){ showToast('Akses Kasir: pembuatan PO dibatasi. Hubungi Owner.'); return; } const supplier=document.getElementById('po-supplier').value, ingId=document.getElementById('po-ingredient').value, qty=Number(document.getElementById('po-qty').value)||0, cost=Number(document.getElementById('po-cost').value)||0; const ing=ingredients.find(i=>i.id===ingId); if(!ing||qty<=0) return; ing.stock+=qty; purchaseOrders.unshift({id:'PO-2026-'+Math.floor(90+Math.random()*900), date:'04 Des 2026', supplier, item:ing.name+' (+'+qty+' '+ing.unit+')', total:cost, status:'Diterima & Masuk Stok'}); renderInventoryTable(); renderPoHistory(); updateLowStockAlerts(); showToast('PO diterbitkan! Stok '+ing.name+' bertambah +'+qty+' '+ing.unit+'.'); }
    function renderPoHistory(){ document.getElementById('po-history-list').innerHTML = purchaseOrders.map(po=>'<div class="p-3 rounded-xl border border-stoneborder bg-cream/50 flex items-center justify-between"><div><div class="font-bold text-espresso">'+esc(po.id)+' ? '+esc(po.supplier)+'</div><div class="text-stone-500 mt-0.5">'+esc(po.item)+' ? '+esc(po.date)+'</div></div><div class="text-right"><div class="font-mono font-bold text-espresso">'+formatRp(po.total)+'</div><span class="text-[10px] px-2 py-0.5 rounded-full bg-sagelight text-sage font-bold">'+esc(po.status)+'</span></div></div>').join('');

    function setAddStockMode(mode){
      addStockMode = mode;
      document.getElementById('add-stock-existing-fields').classList.toggle('hidden', mode !== 'existing');
      document.getElementById('add-stock-new-fields').classList.toggle('hidden', mode !== 'new');
      document.getElementById('add-stock-mode-existing').className = 'px-3 py-2 rounded-lg ' + (mode==='existing'?'bg-white font-bold text-espresso shadow-sm':'font-semibold text-stone-600');
      document.getElementById('add-stock-mode-new').className = 'px-3 py-2 rounded-lg ' + (mode==='new'?'bg-white font-bold text-espresso shadow-sm':'font-semibold text-stone-600');
    }
    function openAddStockModal(ingId, mode='existing'){
      setAddStockMode(mode);
      const addSel = document.getElementById('add-stock-ingredient');
      addSel.innerHTML = ingredients.map(i=>'<option value="'+i.id+'">'+i.name+' ? '+i.stock+' '+i.unit+'</option>').join('');
      if (ingId) addSel.value = ingId;
      document.getElementById('add-stock-qty').value = 1000;
      document.getElementById('add-stock-cost').value = 0;
      document.getElementById('add-stock-note').value = '';
      document.getElementById('add-stock-modal').classList.remove('hidden');
    }
    function submitAddStock(){
      const note = (document.getElementById('add-stock-note').value || '').trim();
      if (addStockMode === 'existing') {
        const ingId = document.getElementById('add-stock-ingredient').value;
        const qty = Number(document.getElementById('add-stock-qty').value) || 0;
        const cost = Number(document.getElementById('add-stock-cost').value) || 0;
        const ing = ingredients.find(i=>i.id===ingId);
        if (!ing || qty <= 0) { showToast('Masukkan jumlah restock yang valid.'); return; }
        ing.stock += qty;
        purchaseOrders.unshift({ id:'PO-2026-'+Math.floor(100+Math.random()*900), date:'04 Des 2026', supplier: note || 'Restock Manual', item: ing.name+' (+'+qty+' '+ing.unit+')', total: cost, status:'Diterima & Masuk Stok' });
        showToast('Stok '+ing.name+' bertambah +'+qty+' '+ing.unit+'.');
      } else {
        const name = (document.getElementById('new-ing-name').value || '').trim();
        const category = (document.getElementById('new-ing-category').value || '').trim() || 'Umum';
        const stock = Number(document.getElementById('new-ing-stock').value) || 0;
        const minStock = Number(document.getElementById('new-ing-min').value) || 0;
        const unit = (document.getElementById('new-ing-unit').value || 'unit').trim();
        const costPerUnit = Number(document.getElementById('new-ing-cost').value) || 0;
        if (!name) { showToast('Nama bahan baku wajib diisi.'); return; }
        const newId = 'ING-' + String(ingredients.length + 1).padStart(2,'0');
        ingredients.push({ id:newId, name, category, stock, minStock, unit, costPerUnit });
        if (stock > 0) purchaseOrders.unshift({ id:'PO-2026-'+Math.floor(100+Math.random()*900), date:'04 Des 2026', supplier: note || 'Bahan Baku Baru', item: name+' (stok awal '+stock+' '+unit+')', total: stock*costPerUnit, status:'Diterima & Masuk Stok' });
        showToast('Bahan baku baru "'+name+'" ditambahkan.');
      }
      closeModal('add-stock-modal');
      renderInventoryTable(); renderRecipesGrid(); renderPoHistory(); updateLowStockAlerts();
    }

    function getCurrentShiftName() {
      const h = new Date().getHours();
      return h >= 16 ? 'Shift 2' : 'Shift 1';
    }
    function updateHeaderShiftLabel() {
      const label = getCurrentShiftName() === 'Shift 1' ? 'Shift 1 (08:00 - 16:00)' : 'Shift 2 (16:00 - 22:00)';
      const el = document.getElementById('header-shift-label'); if (el) el.textContent = label;
      const s = document.getElementById('shift-active-label'); if (s) s.textContent = getCurrentShiftName();
    }
    function setShiftFilter(f) {
      shiftFilter = f;
      ['all','Shift 1','Shift 2'].forEach(key => {
        const id = key==='all' ? 'shift-filter-all' : key==='Shift 1' ? 'shift-filter-1' : 'shift-filter-2';
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.className = 'shift-filter-btn px-2.5 py-1 rounded-md ' + (shiftFilter===key ? 'bg-white font-bold text-espresso shadow-sm' : 'font-semibold text-stone-600');
      });
      renderShiftLogs();
    }
    function renderShiftLogs() {
      updateHeaderShiftLabel();
      const body = document.getElementById('shift-log-body');
      if (!body) return;
      const rows = shiftLogs.filter(l => shiftFilter==='all' || l.shift===shiftFilter);
      body.innerHTML = rows.map(l => {
        let dur = '-';
        if (l.clockIn && l.clockOut) {
          const [ih,im]=l.clockIn.split(':').map(Number); const [oh,om]=l.clockOut.split(':').map(Number);
          let mins = (oh*60+om) - (ih*60+im); if (mins < 0) mins += 24*60;
          dur = Math.floor(mins/60)+'j '+(mins%60)+'m';
        }
        const status = l.clockOut ? '<span class="px-2 py-0.5 rounded-full bg-sagelight text-sage font-bold text-[10px]">Selesai</span>' : '<span class="px-2 py-0.5 rounded-full bg-amberlight text-amber-900 font-bold text-[10px]">Aktif</span>';
        return '<tr><td class="py-2.5 px-2 font-mono text-stone-500">'+esc(l.date)+'</td><td class="py-2.5 px-2 font-semibold text-espresso">'+esc(l.employee)+' '+status+'</td><td class="py-2.5 px-2">'+esc(l.shift)+'</td><td class="py-2.5 px-2 font-mono">'+esc(l.clockIn||'-')+'</td><td class="py-2.5 px-2 font-mono">'+esc(l.clockOut||'-')+'</td><td class="py-2.5 px-2 font-mono">'+esc(dur)+'</td><td class="py-2.5 px-2 text-stone-500">'+esc(l.note||'-')+'</td></tr>';
      }).join('') || '<tr><td colspan="7" class="py-8 text-center text-stone-400">Belum ada data shift.</td></tr>';
    }
    function clockInShift() {
      const employee = (document.getElementById('shift-employee-name').value || '').trim();
      const shift = document.getElementById('shift-type').value;
      const clockIn = document.getElementById('shift-clock-in').value || new Date().toTimeString().slice(0,5);
      const note = (document.getElementById('shift-note').value || '').trim();
      if (!employee) { showToast('Nama karyawan wajib diisi.'); return; }
      const openLog = shiftLogs.find(l => l.employee.toLowerCase()===employee.toLowerCase() && l.shift===shift && !l.clockOut && l.date==='2026-12-04');
      if (openLog) { showToast(employee+' sudah clock-in di '+shift+' dan belum clock-out.'); return; }
      shiftLogs.unshift({ id:'SH-'+String(shiftLogs.length+1).padStart(3,'0'), date:'2026-12-04', employee, shift, clockIn, clockOut:null, note });
      renderShiftLogs(); showToast('Jam masuk dicatat: '+employee+' ('+shift+' '+clockIn+')');
    }
    function clockOutShift() {
      const employee = (document.getElementById('shift-employee-name').value || '').trim();
      const shift = document.getElementById('shift-type').value;
      const clockOut = document.getElementById('shift-clock-out').value || new Date().toTimeString().slice(0,5);
      const note = (document.getElementById('shift-note').value || '').trim();
      if (!employee) { showToast('Nama karyawan wajib diisi.'); return; }
      const log = shiftLogs.find(l => l.employee.toLowerCase()===employee.toLowerCase() && l.shift===shift && !l.clockOut);
      if (!log) { showToast('Tidak ditemukan clock-in aktif untuk '+employee+' di '+shift+'.'); return; }
      log.clockOut = clockOut; if (note) log.note = log.note ? (log.note+' | '+note) : note;
      renderShiftLogs(); showToast('Jam keluar dicatat: '+employee+' ('+shift+' '+clockOut+')');
    }

    function setReportPeriod(period){
      reportPeriod = period;
      ['shift1','shift2','daily','weekly','monthly','yearly'].forEach(p=>{
        const btn=document.getElementById('rep-period-'+p);
        if(!btn) return;
        btn.className='rep-period-btn px-3 py-1.5 rounded-lg text-xs font-bold '+(reportPeriod===p?'bg-white text-espresso shadow-sm':'text-stone-600');
      });
      renderReports();
    }
    function getFilteredTransactions(){
      return completedTransactions.filter(tx=>{
        if(reportPeriod==='shift1') return tx.dayOffset===0 && tx.shift==='Shift 1';
        if(reportPeriod==='shift2') return tx.dayOffset===0 && tx.shift==='Shift 2';
        if(reportPeriod==='daily') return tx.dayOffset===0;
        if(reportPeriod==='weekly') return tx.dayOffset>=-6 && tx.dayOffset<=0;
        if(reportPeriod==='monthly') return tx.dayOffset>=-29 && tx.dayOffset<=0;
        if(reportPeriod==='yearly') return tx.dayOffset>=-364 && tx.dayOffset<=0;
        return true;
      });
    }
    function renderReports(){
      const ownerOnly = document.getElementById('reports-owner-only');
      const restricted = document.getElementById('reports-restricted');
      const isOwner = currentUser && currentUser.role === 'owner';
      if (ownerOnly) ownerOnly.classList.toggle('hidden', !isOwner);
      if (ownerOnly) ownerOnly.classList.toggle('flex', false);
      if (restricted) { restricted.classList.toggle('hidden', isOwner); restricted.classList.toggle('flex', !isOwner); }
      if (!isOwner) return;

      const filtered = getFilteredTransactions();
      const grossSales = filtered.reduce((s,t)=>s+t.total,0);
      const totalCogs = filtered.reduce((s,t)=>s+t.cogs,0);
      const grossProfit = grossSales-totalCogs;
      const marginPct = grossSales>0?Math.round((grossProfit/grossSales)*100):0;
      const aov = filtered.length>0?Math.round(grossSales/filtered.length):0;
      document.getElementById('kpi-gross-sales').textContent=formatRp(grossSales);
      document.getElementById('kpi-tx-count').textContent=filtered.length+' Transaksi';
      document.getElementById('kpi-cogs').textContent=formatRp(totalCogs);
      document.getElementById('kpi-gross-profit').textContent=formatRp(grossProfit);
      document.getElementById('kpi-margin').textContent='Margin: '+marginPct+'%';
      document.getElementById('kpi-aov').textContent=formatRp(aov);
      const labels = {shift1:'Shift 1 (08:00-16:00)',shift2:'Shift 2 (16:00-22:00)',daily:'Harian',weekly:'Mingguan',monthly:'Bulanan',yearly:'Tahunan'};
      const ranges = {shift1:'Hari ini ? Shift 1',shift2:'Hari ini ? Shift 2',daily:'Hari ini',weekly:'7 hari terakhir',monthly:'30 hari terakhir',yearly:'12 bulan terakhir'};
      document.getElementById('report-filter-label').textContent=labels[reportPeriod];
      document.getElementById('report-period-range').textContent=ranges[reportPeriod];
      document.getElementById('report-chart-badge').textContent=labels[reportPeriod];
      document.getElementById('kpi-period-note').textContent=ranges[reportPeriod];

      let chartData = [];
      if (reportPeriod==='shift1' || reportPeriod==='shift2' || reportPeriod==='daily') {
        const buckets = ['08-10','10-12','12-14','14-16','16-18','18-20','20-22'];
        chartData = buckets.map(b=>{
          const [a,bh]=b.split('-').map(Number);
          const val = filtered.filter(t=>{ const h=Number(t.time.split(':')[0]); return h>=a && h<bh; }).reduce((s,t)=>s+t.total,0);
          return {label:b, value:val};
        });
      } else if (reportPeriod==='weekly') {
        const days=['-6','-5','-4','-3','-2','-1','0'];
        chartData = days.map(d=>({label:d==='0'?'Hari Ini':d+'h', value: completedTransactions.filter(t=>t.dayOffset===Number(d)).reduce((s,t)=>s+t.total,0)}));
      } else if (reportPeriod==='monthly') {
        chartData = [0,1,2,3].map(w=>{
          const from=-((w+1)*7-1), to=-(w*7);
          return {label:'M'+(4-w), value: completedTransactions.filter(t=>t.dayOffset>=from && t.dayOffset<=to).reduce((s,t)=>s+t.total,0)};
        });
      } else {
        chartData = [11,8,5,2,0].map(m=>({label:m===0?'Bulan Ini':m+'bln', value: completedTransactions.filter(t=>t.dayOffset<=-m*30+15 && t.dayOffset>-m*30-15).reduce((s,t)=>s+t.total,0)}));
      }
      const maxVal = Math.max(1,...chartData.map(c=>c.value));
      document.getElementById('report-chart').innerHTML = chartData.map(c=>'<div class="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"><div class="w-full rounded-t-xl '+(c.value===maxVal && maxVal>1?'bg-terracotta':'bg-espresso/80')+'" style="height:'+Math.max(6,Math.round((c.value/maxVal)*100))+'%"></div><span class="font-mono text-[10px] text-stone-500">'+c.label+'</span></div>').join('');

      const shift1 = completedTransactions.filter(t=>t.dayOffset===0 && t.shift==='Shift 1').reduce((s,t)=>s+t.total,0);
      const shift2 = completedTransactions.filter(t=>t.dayOffset===0 && t.shift==='Shift 2').reduce((s,t)=>s+t.total,0);
      const shiftMax = Math.max(1, shift1, shift2);
      document.getElementById('shift-compare-list').innerHTML = [
        {name:'Shift 1 (08:00-16:00)', val:shift1, color:'bg-sage'},
        {name:'Shift 2 (16:00-22:00)', val:shift2, color:'bg-terracotta'}
      ].map(r=>'<div><div class="flex justify-between mb-1"><span class="font-semibold text-espresso">'+r.name+'</span><span class="font-mono font-bold">'+formatRp(r.val)+'</span></div><div class="h-2.5 rounded-full bg-parchment overflow-hidden"><div class="h-full '+r.color+'" style="width:'+Math.round((r.val/shiftMax)*100)+'%"></div></div></div>').join('');

      document.getElementById('transactions-history-list').innerHTML = filtered.slice().sort((a,b)=>b.dayOffset-a.dayOffset || b.time.localeCompare(a.time)).map(tx=>{
        const dayLabel = tx.dayOffset===0?'Hari ini':(Math.abs(tx.dayOffset)+' hari lalu');
        return '<div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-stoneborder hover:bg-cream/50"><div><span class="font-mono font-bold text-espresso">'+esc(tx.id)+'</span><span class="text-stone-400 mx-1.5">?</span><span class="font-semibold">'+esc(tx.time)+'</span><span class="ml-2 px-2 py-0.5 rounded-md bg-parchment text-espresso font-medium">'+esc(tx.type)+'</span><span class="ml-2 text-[10px] px-2 py-0.5 rounded-md '+(tx.shift==='Shift 1'?'bg-sagelight text-sage':'bg-amberlight text-amber-900')+' font-bold">'+esc(tx.shift)+'</span><div class="text-[11px] text-stone-500 mt-0.5">'+esc(dayLabel)+' ? '+esc(tx.itemsSummary)+'</div></div><div class="text-right"><div class="font-mono font-extrabold text-espresso">'+formatRp(tx.total)+'</div><div class="text-[10px] text-sage font-bold">'+esc(tx.method)+'</div></div></div>';
      }).join('') || '<div class="text-center text-stone-400 py-8">Tidak ada transaksi pada filter ini.</div>';
    }

    function openQrCustomerModal(){ document.getElementById('qr-sim-table').innerHTML=tables.map(t=>'<option value="'+t.id+'">'+t.name+' ('+t.zone+')</option>').join(''); document.getElementById('qr-sim-menu-list').innerHTML=menuCatalog.slice(0,5).map(m=>{ const qty=qrSimQuantities[m.id]||0; return '<div class="p-3 rounded-2xl bg-white border border-stoneborder flex items-center justify-between gap-2"><div><div class="font-bold text-espresso">'+m.name+'</div><div class="font-mono text-[11px] text-terracottadark font-semibold">'+formatRp(m.price)+'</div></div><div class="flex items-center gap-1.5 bg-cream rounded-xl p-1 border border-stoneborder"><button onclick="changeQrSimQty(\''+m.id+'\',-1)" class="w-6 h-6 rounded-lg bg-white font-bold">-</button><span id="qr-qty-'+m.id+'" class="w-5 text-center font-mono font-bold">'+qty+'</span><button onclick="changeQrSimQty(\''+m.id+'\',1)" class="w-6 h-6 rounded-lg bg-white font-bold">+</button></div></div>'; }).join(''); document.getElementById('qr-customer-modal').classList.remove('hidden'); }
    function changeQrSimQty(menuId,delta){ qrSimQuantities[menuId]=Math.max(0,(qrSimQuantities[menuId]||0)+delta); document.getElementById('qr-qty-'+menuId).textContent=qrSimQuantities[menuId]; }
    function submitQrCustomerOrder(){ const tableId=document.getElementById('qr-sim-table').value; const tbl=tables.find(t=>t.id===tableId); const orderedItems=[]; Object.entries(qrSimQuantities).forEach(([menuId,qty])=>{ if(qty>0){ const m=menuCatalog.find(x=>x.id===menuId); orderedItems.push({uid:Date.now()+Math.random(),menuId:m.id,name:m.name,station:m.station,basePrice:m.price,modPrice:0,qty,modifiers:['QR Self-Order',m.station==='bar'?'Normal Sugar':'Warm Up'],note:'Order via Scan QR Meja'}); } }); if(orderedItems.length===0){ showToast('Pilih minimal 1 menu pada simulasi HP pelanggan.'); return; } placeQrOrderToTable(tbl, orderedItems, 'QR Menu'); closeModal('qr-customer-modal'); showToast('Pesanan QR dari '+tbl.name+' masuk ke POS & KDS Bar/Dapur!'); }

    function placeQrOrderToTable(tbl, orderedItems, sourcePrefix) {
      if (!tbl || orderedItems.length===0) return;
      tbl.status = 'occupied';
      tbl.guestName = tbl.guestName || 'Tamu QR Self-Order';
      tbl.since = tbl.since || new Date().toTimeString().slice(0,5);
      tbl.items = [...tbl.items, ...orderedItems];
      dispatchItemsToKds(sourcePrefix + ' ? ' + tbl.name, orderedItems);
      renderFloorPlan(); renderKdsBoard();
      // if cashier/owner currently viewing this table in POS, refresh
      if (currentOrder.type==='dine-in' && currentOrder.tableId===tbl.id) {
        currentOrder.items = JSON.parse(JSON.stringify(tbl.items));
        renderCart(); renderOrderContextBar();
      }
    }

    let selectedVisitorTableId = null;
    let visitorCategory = 'All';
    function visitorSwal(icon, title, text) {
      if (window.Swal) return Swal.fire({ icon, title, text, confirmButtonColor:'#C45C3E' });
      alert(title + '\n\n' + text); return Promise.resolve();
    }
    function getVisitorTableStatus(t) {
      if (!t) return { available:false, label:'Tidak tersedia' };
      if (t.status === 'available') return { available:true, label:'Tersedia' };
      if (t.status === 'occupied') return { available:false, label:'Penuh / Terisi' };
      if (t.status === 'billing') return { available:false, label:'Menunggu Pembayaran' };
      if (t.status === 'reserved') return { available:false, label:'Direservasi' };
      return { available:false, label:'Tidak tersedia' };
    }
    function selectVisitorTable(tableId) {
      const tbl = tables.find(t=>t.id===tableId);
      const st = getVisitorTableStatus(tbl);
      if (!tbl) return;
      if (!st.available) {
        visitorSwal('warning', 'Meja tidak dapat dipilih', tbl.name + ' sedang ' + st.label.toLowerCase() + '. Silakan pilih meja lain yang tersedia.');
        return;
      }
      selectedVisitorTableId = tbl.id;
      renderVisitorMenu();
    }
    function clearVisitorCart() {
      Object.keys(qrSimQuantities).forEach(k=>qrSimQuantities[k]=0);
      renderVisitorMenu();
    }
    function setVisitorCategory(cat) { visitorCategory = cat; renderVisitorMenu(); }
    function renderVisitorMenu() {
      const grid = document.getElementById('visitor-table-grid');
      const list = document.getElementById('visitor-menu-list');
      const catWrap = document.getElementById('visitor-category-tabs');
      if (!grid || !list) return;
      if (window.__initialVisitorTable && tables.some(t=>t.id===window.__initialVisitorTable)) {
        const init = tables.find(t=>t.id===window.__initialVisitorTable);
        if (init && getVisitorTableStatus(init).available) selectedVisitorTableId = init.id;
        window.__initialVisitorTable = null;
      }
      if (selectedVisitorTableId && !tables.some(t=>t.id===selectedVisitorTableId && getVisitorTableStatus(t).available)) selectedVisitorTableId = null;

      grid.innerHTML = tables.map(t => {
        const st = getVisitorTableStatus(t);
        const selected = selectedVisitorTableId === t.id;
        const base = st.available ? 'bg-white hover:border-sage hover:shadow-sm cursor-pointer' : 'bg-red-50/40 border-red-200 cursor-not-allowed opacity-90';
        const sel = selected ? 'border-terracotta ring-2 ring-terracotta/20 bg-terracotta/5' : 'border-stoneborder';
        return '<button type="button" onclick="selectVisitorTable(\''+esc(t.id)+'\')" class="text-left rounded-2xl border p-3 transition '+base+' '+sel+'">' +
          '<div class="flex items-start justify-between gap-2"><div><div class="font-extrabold text-espresso">'+esc(t.name)+'</div><div class="text-[11px] text-stone-500">'+esc(t.zone)+'</div></div>' +
          '<span class="text-[10px] px-2 py-0.5 rounded-full font-bold '+(st.available?'bg-sagelight text-sage':'bg-red-100 text-red-700')+'">'+esc(st.label)+'</span></div>' +
          '<div class="mt-2 text-[11px] text-stone-500">'+(t.status==='occupied'?esc(t.guestName||'Tamu')+' ? '+esc(t.items?.length||0)+' item':'Kapasitas '+Number(t.capacity||0)+' orang')+'</div></button>';
      }).join('');

      const selectedTbl = tables.find(t=>t.id===selectedVisitorTableId);
      const selectedLabel = document.getElementById('visitor-selected-table-label');
      const selectedNote = document.getElementById('visitor-selected-table-note');
      if (selectedLabel) selectedLabel.textContent = selectedTbl ? selectedTbl.name + ' ? ' + selectedTbl.zone : 'Belum memilih meja';
      if (selectedNote) selectedNote.textContent = selectedTbl ? 'Meja siap menerima pesanan. Pesanan akan dikirim ke kasir, bar, dan dapur.' : 'Pilih meja yang tersedia untuk mulai memesan.';

      const categories = ['All', ...new Set(menuCatalog.map(m=>m.category))];
      if (catWrap) catWrap.innerHTML = categories.map(cat => {
        const active = visitorCategory === cat;
        return '<button onclick="setVisitorCategory(\''+esc(cat)+'\')" class="px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition '+(active?'bg-espresso text-cream border-espresso':'bg-cream text-stone-600 border-stoneborder hover:bg-parchment')+'">'+(cat==='All'?'Semua Menu':esc(cat))+'</button>';
      }).join('');

      const q = safeText(document.getElementById('visitor-menu-search')?.value || '', 60).toLowerCase();
      const filtered = menuCatalog.filter(m => (visitorCategory==='All' || m.category===visitorCategory) && (!q || (m.name+' '+m.desc+' '+m.category).toLowerCase().includes(q)));
      list.innerHTML = filtered.map(m => {
        const qty = qrSimQuantities[m.id] || 0;
        const img = safeImg(m.img);
        return '<div class="bg-white rounded-2xl border border-stoneborder overflow-hidden shadow-sm hover:shadow-md transition">' +
          '<div class="h-44 overflow-hidden bg-parchment relative">'+(img?'<img src="'+esc(img)+'" alt="'+esc(m.name)+'" class="w-full h-full object-cover" loading="lazy">':'') +
            '<div class="absolute top-3 left-3 flex gap-2"><span class="px-2.5 py-1 rounded-lg bg-black/35 backdrop-blur-sm text-[10px] font-semibold text-white">'+esc(m.category)+'</span><span class="px-2.5 py-1 rounded-lg bg-white/90 text-[10px] font-bold text-espresso">'+(m.station==='bar'?'Minuman/Bar':'Makanan/Dapur')+'</span></div>' +
          '</div>' +
          '<div class="p-4"><div class="flex items-start justify-between gap-3"><div><h3 class="font-bold text-base text-espresso leading-snug">'+esc(m.name)+'</h3><p class="text-xs text-stone-500 mt-1 leading-relaxed line-clamp-2">'+esc(m.desc)+'</p></div></div>' +
          '<div class="mt-4 flex items-center justify-between gap-3"><div><div class="text-[11px] text-stone-400">Harga</div><div class="font-mono font-extrabold text-espresso">'+formatRp(m.price)+'</div></div>' +
          '<div class="flex items-center gap-1.5 bg-cream rounded-xl p-1 border border-stoneborder"><button onclick="changeVisitorQty(\''+esc(m.id)+'\',-1)" class="w-8 h-8 rounded-lg bg-white font-bold text-espresso hover:bg-parchment">-</button><span id="visitor-qty-'+esc(m.id)+'" class="w-7 text-center font-mono font-bold text-sm">'+qty+'</span><button onclick="changeVisitorQty(\''+esc(m.id)+'\',1)" class="w-8 h-8 rounded-lg bg-espresso text-cream font-bold hover:bg-roasted">+</button></div></div></div></div>';
      }).join('') || '<div class="col-span-full py-14 text-center text-stone-400 border border-dashed border-stoneborder rounded-2xl">Menu tidak ditemukan.</div>';
      updateVisitorTotal();
    }
    function changeVisitorQty(menuId, delta) {
      qrSimQuantities[menuId] = Math.max(0, (qrSimQuantities[menuId] || 0) + delta);
      const el = document.getElementById('visitor-qty-'+menuId);
      if (el) el.textContent = qrSimQuantities[menuId];
      const sim = document.getElementById('qr-qty-'+menuId);
      if (sim) sim.textContent = qrSimQuantities[menuId];
      updateVisitorTotal();
    }
    function updateVisitorTotal() {
      let total = 0, count = 0;
      Object.entries(qrSimQuantities).forEach(([id,qty])=>{ const m=menuCatalog.find(x=>x.id===id); if(m){ total += m.price*qty; count += qty; } });
      const el = document.getElementById('visitor-total'); if (el) el.textContent = formatRp(total);
      const c = document.getElementById('visitor-item-count'); if (c) c.textContent = count + ' item';
      const warn = document.getElementById('visitor-table-warning');
      const btn = document.getElementById('visitor-submit-btn');
      const tableOk = !!selectedVisitorTableId && getVisitorTableStatus(tables.find(t=>t.id===selectedVisitorTableId)).available;
      if (warn) warn.classList.toggle('hidden', tableOk || count===0);
      if (btn) btn.disabled = count===0;
    }
    function submitVisitorOrder() {
      const tbl = tables.find(t=>t.id===selectedVisitorTableId);
      const st = getVisitorTableStatus(tbl);
      if (!tbl || !st.available) {
        visitorSwal('warning', 'Meja belum dipilih / tidak tersedia', 'Silakan pilih meja yang tersedia sebelum mengirim pesanan.');
        renderVisitorMenu();
        return;
      }
      const orderedItems = [];
      Object.entries(qrSimQuantities).forEach(([menuId,qty])=>{
        if (qty>0) {
          const m = menuCatalog.find(x=>x.id===menuId);
          orderedItems.push({uid:Date.now()+Math.random(), menuId:m.id, name:m.name, station:m.station, basePrice:m.price, modPrice:0, qty, modifiers:['QR Self-Order'], note:'Pesanan dari Web Menu Pengunjung'});
        }
      });
      if (orderedItems.length===0) { visitorSwal('info', 'Keranjang masih kosong', 'Pilih minimal satu menu makanan atau minuman.'); return; }
      placeQrOrderToTable(tbl, orderedItems, 'QR Self-Order');
      Object.keys(qrSimQuantities).forEach(k=>qrSimQuantities[k]=0);
      renderVisitorMenu();
      const total = orderedItems.reduce((s,i)=>s+i.basePrice*i.qty,0);
      if (window.Swal) {
        Swal.fire({
          icon:'success',
          title:'Pesanan berhasil dikirim!',
          html:'Pesanan untuk <b>'+esc(tbl.name)+'</b> sudah masuk ke kasir dan KDS.<br><br><span style="color:#6B5B4E">Tim kami akan mengantar pesanan dan tagihan ke meja Anda. Pembayaran dapat dilakukan <b>Tunai</b> atau <b>QRIS</b> di meja.</span><br><br><b>Total: '+formatRp(total)+'</b>',
          confirmButtonText:'Baik, terima kasih',
          confirmButtonColor:'#C45C3E'
        });
      } else {
        showToast('Pesanan terkirim! Kasir akan membawa pesanan dan tagihan ke meja.');
      }
    }

    function closeModal(id){ document.getElementById(id).classList.add('hidden'); }
    function showToast(message){ const container=document.getElementById('toast-container'); const el=document.createElement('div'); el.className='bg-espresso text-cream px-4 py-3 rounded-2xl shadow-xl border border-roasted text-xs font-semibold flex items-center gap-2.5'; const dot=document.createElement('span'); dot.className='w-2 h-2 rounded-full bg-terracotta shrink-0'; const text=document.createElement('span'); text.textContent=String(message??''); el.append(dot,text); container.appendChild(el); setTimeout(()=>{ el.style.opacity='0'; el.style.transition='opacity 0.3s ease'; setTimeout(()=>el.remove(),300); }, 3200); }

    window.addEventListener('DOMContentLoaded', initApp);
  