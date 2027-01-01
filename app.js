(() => {
  "use strict";

  const currency = new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0
  });
  const number = new Intl.NumberFormat("id-ID");
  const today = new Date();
  const monthString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const dayString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const sampleDays = 30;
  const baseDailySales = [2.4, 1.8, 2.0, 1.5, 1.7, 2.8, 3.9, 3.4, 1.3, 1.8, 1.6, 1.9, 2.7, 3.2, 3.8, 1.9, 2.1, 1.6, 1.3, 1.7, 2.2, 3.5, 1.8, 1.4, 1.7, 1.5, 2.2, 3.6, 3.1, 3.7];
  const areas = ["Jakarta Selatan", "Jakarta Pusat", "Jakarta Barat", "Jakarta Timur"];
  const stores = [
    { name: "Erafone Senayan", area: areas[0] }, { name: "Erafone Pondok Indah", area: areas[0] },
    { name: "Erafone Grand Indonesia", area: areas[1] }, { name: "Erafone Thamrin City", area: areas[1] },
    { name: "Erafone Central Park", area: areas[2] }, { name: "Erafone Puri Indah", area: areas[2] },
    { name: "Erafone Kota Kasablanka", area: areas[3] }, { name: "Erafone Cibubur", area: areas[3] }
  ];
  const categories = [
    { name: "Handphone", share: .63, targetShare: .62 },
    { name: "Accessories", share: .12, targetShare: .13 },
    { name: "Repair Contract", share: .08, targetShare: .08 },
    { name: "Operator", share: .10, targetShare: .10 },
    { name: "CE & Laptop", share: .07, targetShare: .07 }
  ];
  const brands = [
    { name: "Samsung", share: .27, achievement: .91 },
    { name: "Vivo", share: .19, achievement: .95 },
    { name: "Xiaomi", share: .17, achievement: 1.08 },
    { name: "Oppo", share: .14, achievement: .88 },
    { name: "Apple", share: .12, achievement: 1.02 },
    { name: "Infinix", share: .07, achievement: .84 },
    { name: "Tecno", share: .04, achievement: .92 }
  ];
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const initialPromos = [
    { id: "promo-month-end", name: "Promo Akhir Bulan", brand: "Semua brand", start: `${monthString}-01`, end: `${monthString}-${String(daysInMonth).padStart(2, "0")}`, description: "Cashback dan bonus transaksi pilihan." },
    { id: "promo-device", name: "Bonus Aksesori Smartphone", brand: "Samsung", start: `${monthString}-10`, end: `${monthString}-${String(daysInMonth).padStart(2, "0")}`, description: "Bonus aksesori untuk pembelian produk tertentu." }
  ];
  const $ = (id) => document.getElementById(id);
  const elements = {
    dateFrom: $("date-from"), dateTo: $("date-to"), month: $("month-filter"), area: $("area-filter"),
    store: $("store-filter"), channel: $("channel-filter"), chart: $("chart")
  };
  let promos = loadPromos();

  function loadPromos() {
    try {
      const saved = localStorage.getItem("report-ts2-promos-v1");
      if (saved === null) return initialPromos;
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed) || parsed.some((item) =>
        !item || typeof item.id !== "string" || typeof item.name !== "string" ||
        typeof item.brand !== "string" || typeof item.start !== "string" ||
        typeof item.end !== "string" || typeof item.description !== "string")) {
        throw new Error("Format data promo tidak dikenali.");
      }
      return parsed;
    } catch (error) {
      console.error("Gagal membaca data promo:", error);
      return initialPromos;
    }
  }

  function savePromos() {
    try {
      localStorage.setItem("report-ts2-promos-v1", JSON.stringify(promos));
      return true;
    } catch (error) {
      console.error("Gagal menyimpan data promo:", error);
      $("promo-error").textContent = "Promo gagal disimpan di browser. Periksa ruang penyimpanan browser.";
      return false;
    }
  }

  function setDefaultDates() {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    elements.month.value = monthString;
    elements.dateFrom.value = dayString(first);
    elements.dateTo.value = dayString(now);
  }

  function selectedStores() {
    const area = elements.area.value;
    const available = stores.filter((store) => area === "Semua Area" || store.area === area);
    const current = elements.store.value;
    elements.store.replaceChildren(new Option("Semua Toko", "Semua Toko"));
    available.forEach((store) => elements.store.add(new Option(store.name, store.name)));
    if (available.some((store) => store.name === current)) elements.store.value = current;
    else elements.store.value = "Semua Toko";
  }

  function currentRange() {
    const start = elements.dateFrom.value;
    const end = elements.dateTo.value;
    if (!start || !end || start > end) {
      $("subtitle").textContent = "Rentang tanggal tidak valid. Pilih tanggal awal dan akhir yang benar.";
      return null;
    }
    return { start, end };
  }

  function hashText(text) {
    let value = 0;
    for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) | 0;
    return Math.abs(value);
  }

  function getMetrics() {
    const range = currentRange();
    if (!range) return null;
    const startDate = new Date(`${range.start}T00:00:00`);
    const endDate = new Date(`${range.end}T00:00:00`);
    const duration = Math.max(1, Math.round((endDate - startDate) / 86400000) + 1);
    const key = `${elements.area.value}|${elements.store.value}|${elements.channel.value}`;
    let factor = elements.area.value === "Semua Area" ? 1 : .28;
    if (elements.store.value !== "Semua Toko") factor = .125;
    if (elements.channel.value !== "Semua Channel") factor *= .56;
    const daily = [];
    for (let offset = 0; offset < duration; offset++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + offset);
      const dayInSample = date.getDate();
      const value = baseDailySales[(dayInSample - 1) % sampleDays] * 1_000_000;
      const variation = .94 + (hashText(`${key}|${dayInSample}`) % 13) / 100;
      daily.push({ date, value: Math.round(value * variation * factor), transactions: Math.round(value / 2_100 * variation * factor) });
    }
    const revenue = daily.reduce((total, item) => total + item.value, 0);
    const transactions = daily.reduce((total, item) => total + item.transactions, 0);
    const quantity = Math.round(transactions * (1.14 + (hashText(key) % 20) / 100));
    const target = Math.round(duration * 2_600_000 * factor);
    return { range, duration, daily, revenue, transactions, quantity, target };
  }

  function renderChart(daily) {
    elements.chart.replaceChildren();
    elements.chart.style.setProperty("--days", String(daily.length));
    const max = Math.max(...daily.map((item) => item.value), 1);
    daily.forEach((item, index) => {
      const column = document.createElement("div");
      column.className = "chart-column";
      const bar = document.createElement("div");
      bar.className = "chart-bar";
      bar.style.height = `${Math.max(3, (item.value / max) * 82)}%`;
      bar.tabIndex = 0;
      const day = item.date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
      bar.title = `${day}: ${currency.format(item.value)} · ${number.format(item.transactions)} transaksi`;
      bar.setAttribute("aria-label", bar.title);
      column.append(bar);
      if (daily.length <= 14 || index === 0 || index === daily.length - 1 || index % Math.ceil(daily.length / 10) === 0) {
        const label = document.createElement("span");
        label.className = "chart-label";
        label.textContent = String(item.date.getDate()).padStart(2, "0");
        column.append(label);
      }
      elements.chart.append(column);
    });
    const maxTransactions = Math.max(...daily.map((item) => item.transactions), 1);
    const points = daily.map((item, index) => {
      const x = daily.length === 1 ? 500 : index / (daily.length - 1) * 1000;
      const y = 90 - item.transactions / maxTransactions * 75;
      return `${x},${y}`;
    }).join(" ");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "chart-line");
    svg.setAttribute("viewBox", "0 0 1000 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    polyline.setAttribute("points", points);
    svg.append(polyline);
    daily.forEach((item, index) => {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", String(daily.length === 1 ? 500 : index / (daily.length - 1) * 1000));
      circle.setAttribute("cy", String(90 - item.transactions / maxTransactions * 75));
      circle.setAttribute("r", "3");
      svg.append(circle);
    });
    elements.chart.append(svg);
    const peak = daily.reduce((best, item) => item.value > best.value ? item : best, daily[0]);
    $("chart-summary").innerHTML = `<span>Penjualan tertinggi <strong>${peak.date.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</strong></span><span>Total ${currency.format(daily.reduce((sum, item) => sum + item.value, 0))}</span>`;
  }

  function renderCategories(metrics) {
    const list = $("category-list");
    list.replaceChildren();
    categories.forEach((category) => {
      const amount = Math.round(metrics.revenue * category.share);
      const progress = (category.share / category.targetShare) * 100;
      const row = document.createElement("div");
      row.className = "category-row";
      row.innerHTML = `<div class="category-top"><strong>${category.name}</strong><span>${currency.format(amount)} · ${progress.toFixed(1).replace(".", ",")}%</span></div><div class="category-track"><span style="width:${Math.min(progress, 100)}%"></span></div>`;
      list.append(row);
    });
  }

  function renderBrands(metrics) {
    const body = $("brand-table");
    body.replaceChildren();
    brands.forEach((brand) => {
      const sales = Math.round(metrics.revenue * brand.share);
      const target = Math.round(sales / brand.achievement);
      const row = document.createElement("tr");
      row.innerHTML = `<td><div class="brand-cell"><span class="brand-mark">${brand.name.slice(0, 2).toUpperCase()}</span>${brand.name}</div></td><td><strong>${currency.format(sales)}</strong></td><td>${currency.format(target)}</td><td class="achievement-cell"><div class="achievement-label"><span>${(brand.achievement * 100).toFixed(1).replace(".", ",")}%</span></div><div class="mini-track"><span style="width:${Math.min(brand.achievement * 100, 100)}%"></span></div></td><td>${(brand.share * 100).toFixed(0)}%</td>`;
      body.append(row);
    });
  }

  function renderDashboard() {
    const metrics = getMetrics();
    if (!metrics) return;
    const { revenue, target, transactions, quantity, duration, range, daily } = metrics;
    const achievement = target ? revenue / target * 100 : 0;
    $("subtitle").textContent = `${number.format(transactions)} transaksi · ${new Date(`${range.start}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })} – ${new Date(`${range.end}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`;
    $("total-sales").textContent = currency.format(revenue);
    $("achievement").textContent = `${achievement.toFixed(1).replace(".", ",")}%`;
    $("target-progress").style.width = `${Math.min(achievement, 100)}%`;
    $("target-value").textContent = currency.format(target);
    $("transaction-count").textContent = number.format(transactions);
    $("transactions-average").textContent = number.format(Math.round(transactions / duration));
    $("quantity-count").textContent = number.format(quantity);
    $("average-order").textContent = currency.format(transactions ? revenue / transactions : 0);
    $("sales-change").textContent = `▲ ${(3.2 + hashText(`${range.start}${range.end}`) % 68 / 10).toFixed(1).replace(".", ",")}%`;
    renderChart(daily);
    renderCategories(metrics);
    renderBrands(metrics);
  }

  function promoStatus(promo) {
    const now = dayString(new Date());
    if (promo.start > promo.end) return { text: "Periode tidak valid", className: "ended" };
    if (now < promo.start) return { text: "Akan datang", className: "upcoming" };
    if (now > promo.end) return { text: "Berakhir", className: "ended" };
    return { text: "Berjalan", className: "" };
  }

  function displayDate(value) {
    if (!value) return "—";
    return new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  function renderPromos() {
    const list = $("promo-list");
    list.replaceChildren();
    const sorted = [...promos].sort((a, b) => a.start.localeCompare(b.start));
    $("promo-empty").hidden = sorted.length > 0;
    sorted.forEach((promo) => {
      const status = promoStatus(promo);
      const card = document.createElement("article");
      card.className = "promo-card";
      card.innerHTML = `<div class="promo-title-row"><div><h3 class="promo-title"></h3><p class="promo-description"></p></div><span class="status-pill ${status.className}">${status.text}</span></div><div class="promo-meta"><span>Brand / kategori</span><strong class="promo-brand"></strong></div><div class="promo-meta"><span>Periode</span><strong>${displayDate(promo.start)} – ${displayDate(promo.end)}</strong></div><div class="promo-actions"><button class="text-button edit-promo" type="button">Edit periode</button><button class="text-button danger delete-promo" type="button">Hapus</button></div>`;
      card.querySelector(".promo-title").textContent = promo.name;
      card.querySelector(".promo-description").textContent = promo.description || "Tanpa deskripsi";
      card.querySelector(".promo-brand").textContent = promo.brand;
      card.querySelector(".edit-promo").addEventListener("click", () => openPromoForm(promo));
      card.querySelector(".delete-promo").addEventListener("click", () => {
        if (!window.confirm(`Hapus promo "${promo.name}"?`)) return;
        promos = promos.filter((item) => item.id !== promo.id);
        if (savePromos()) renderPromos();
      });
      list.append(card);
    });
  }

  function openPromoForm(promo = null) {
    const form = $("promo-form");
    form.hidden = false;
    $("promo-error").textContent = "";
    $("promo-id").value = promo?.id || "";
    $("promo-name").value = promo?.name || "";
    $("promo-brand").value = promo?.brand || "";
    $("promo-start").value = promo?.start || dayString(new Date());
    $("promo-end").value = promo?.end || dayString(new Date());
    $("promo-description").value = promo?.description || "";
    $("add-promo-button").hidden = true;
    $("promo-name").focus();
  }

  function closePromoForm() {
    $("promo-form").reset();
    $("promo-form").hidden = true;
    $("add-promo-button").hidden = false;
    $("promo-error").textContent = "";
  }

  function exportCsv() {
    const metrics = getMetrics();
    if (!metrics) return;
    const lines = [
      ["Tanggal", "Penjualan", "Transaksi"],
      ...metrics.daily.map((item) => [dayString(item.date), item.value, item.transactions])
    ];
    const csv = "\uFEFF" + lines.map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-penjualan-${metrics.range.start}-${metrics.range.end}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  elements.area.addEventListener("change", () => { selectedStores(); renderDashboard(); });
  [elements.store, elements.channel, elements.dateFrom, elements.dateTo].forEach((control) => control.addEventListener("change", renderDashboard));
  elements.month.addEventListener("change", () => {
    if (!elements.month.value) return;
    const [year, month] = elements.month.value.split("-").map(Number);
    const first = new Date(year, month - 1, 1);
    const last = new Date(year, month, 0);
    const now = new Date();
    elements.dateFrom.value = dayString(first);
    elements.dateTo.value = dayString(year === now.getFullYear() && month === now.getMonth() + 1 && now < last ? now : last);
    renderDashboard();
  });
  $("reset-filter").addEventListener("click", () => {
    elements.area.value = "Semua Area";
    elements.channel.value = "Semua Channel";
    selectedStores();
    setDefaultDates();
    renderDashboard();
  });
  $("export-button").addEventListener("click", exportCsv);
  $("add-promo-button").addEventListener("click", () => openPromoForm());
  $("cancel-promo").addEventListener("click", closePromoForm);
  $("promo-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const id = $("promo-id").value;
    const promo = {
      id: id || `promo-${Date.now()}`,
      name: $("promo-name").value.trim(),
      brand: $("promo-brand").value.trim(),
      start: $("promo-start").value,
      end: $("promo-end").value,
      description: $("promo-description").value.trim()
    };
    if (!promo.name || !promo.brand || !promo.start || !promo.end) {
      $("promo-error").textContent = "Lengkapi nama promo, brand/kategori, dan periode.";
      return;
    }
    if (promo.start > promo.end) {
      $("promo-error").textContent = "Tanggal berakhir harus sama dengan atau sesudah tanggal mulai.";
      return;
    }
    promos = id ? promos.map((item) => item.id === id ? promo : item) : [...promos, promo];
    if (savePromos()) {
      closePromoForm();
      renderPromos();
    }
  });

  setDefaultDates();
  selectedStores();
  renderDashboard();
  renderPromos();
  $("updated-at").textContent = `Diperbarui ${new Date().toLocaleString("id-ID")}`;
})();
