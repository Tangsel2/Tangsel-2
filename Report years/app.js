"use strict";

const D = window.TANGSEL_DATA;
const $ = id => document.getElementById(id);
const nf = value => Math.round(Number(value || 0)).toLocaleString("en-US");
const rp = value => Number(value || 0) < 0 ? "-Rp " + nf(Math.abs(Number(value))) : "Rp " + nf(value);
const compact = value => "Rp " + (Number(value || 0) / 1e9).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "B";
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);
const colors = ["#1688ff", "#16dfa0", "#ff9c36", "#9561f5", "#ff6b37", "#6f8fff", "#f35bc4", "#b78c70", "#19d6b4", "#b8bd68", "#ffb52e", "#4199ff", "#7956ed", "#d85fc4"];
const gridColor = "rgba(96,145,195,.16)";
const charts = {};
let currentBrandTab = "deviceBrands";

Chart.defaults.color = "#b9cce5";
Chart.defaults.font.family = "Inter,Arial,sans-serif";

function getTotals() {
  if (D.summary) return D.summary;
  const fields = ["acv25Qty", "acv25Value", "est26Qty", "est26Value", "acv26Qty", "acv26Value", "target27Qty", "target27Value"];
  return D.stores.reduce((total, store) => {
    fields.forEach(field => { total[field] += Number(store[field] || 0); });
    return total;
  }, Object.fromEntries(fields.map(field => [field, 0])));
}

function achievement(current, previous) {
  return previous ? current / previous * 100 : null;
}

function growth(current, previous) {
  return previous ? (current - previous) / previous * 100 : null;
}

function aspValues(item) {
  const asp25 = Number.isFinite(Number(item.asp25)) && item.asp25 !== null && item.asp25 !== ""
    ? Number(item.asp25)
    : (Number(item.acv25Qty) ? Number(item.acv25Value || 0) / Number(item.acv25Qty) : 0);
  const asp26 = Number.isFinite(Number(item.asp26)) && item.asp26 !== null && item.asp26 !== ""
    ? Number(item.asp26)
    : (Number(item.acv26Qty) ? Number(item.acv26Value || 0) / Number(item.acv26Qty) : 0);
  return { asp25, asp26, gap: asp26 - asp25, gapPercent: growth(asp26, asp25) };
}

function percentLabel(value, showSign = false) {
  if (!Number.isFinite(value)) return "—";
  const sign = showSign && value > 0 ? "+" : "";
  return sign + value.toLocaleString("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + "%";
}

function deltaClass(value) {
  return value > 0 ? "change-positive" : value < 0 ? "change-negative" : "change-neutral";
}

function makeChart(id, type, data, options) {
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart($(id), {
    type,
    data,
    options: { responsive: true, maintainAspectRatio: false, ...options }
  });
  return charts[id];
}

function renderDashboard() {
  const totals = getTotals();
  $("kpiQty25").textContent = nf(totals.acv25Qty);
  $("kpiQtyEstimate26").textContent = nf(totals.est26Qty);
  $("kpiQtyActual26").textContent = nf(totals.acv26Qty);
  $("kpiValue25").textContent = compact(totals.acv25Value);
  $("kpiValueEstimate26").textContent = compact(totals.est26Value);
  $("kpiValueActual26").textContent = compact(totals.acv26Value);
  $("brandDonutValue").textContent = (totals.acv26Value / 1e9).toLocaleString("en-US", { maximumFractionDigits: 2 });

  makeChart("trendChart", "bar", {
    labels: ["ACV 2025", "Est ACV 2026", "Actual ACV 2026"],
    datasets: [{
      label: "Value (Rp billion)",
      data: [totals.acv25Value / 1e9, totals.est26Value / 1e9, totals.acv26Value / 1e9],
      backgroundColor: ["#1688ff", "#ffae24", "#16dfa0"],
      borderRadius: 6,
      maxBarThickness: 64
    }]
  }, {
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: gridColor }, ticks: { callback: value => value + "B" } }
    }
  });

  makeChart("categoryChart", "bar", {
    labels: D.categories.map(category => category.name),
    datasets: [
      { label: "ACV 2025", data: D.categories.map(category => category.acv25Value / 1e9), backgroundColor: "#1688ff", borderRadius: 4 },
      { label: "Est ACV 2026", data: D.categories.map(category => category.est26Value / 1e9), backgroundColor: "#ffae24", borderRadius: 4 },
      { label: "Actual ACV 2026", data: D.categories.map(category => category.acv26Value / 1e9), backgroundColor: "#16dfa0", borderRadius: 4 },
      { label: "Target 2027", data: D.categories.map(category => category.target27Value / 1e9), backgroundColor: "#9561f5", borderRadius: 4 }
    ]
  }, {
    indexAxis: "y",
    plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8 } } },
    scales: {
      x: { beginAtZero: true, grid: { color: gridColor }, ticks: { callback: value => value + "B" } },
      y: { grid: { display: false } }
    }
  });

  makeChart("brandDonut", "doughnut", {
    labels: D.deviceBrands.map(brand => brand.name),
    datasets: [{
      data: D.deviceBrands.map(brand => brand.acv26Value),
      backgroundColor: colors,
      borderWidth: 0,
      hoverOffset: 4
    }]
  }, {
    cutout: "67%",
    plugins: { legend: { display: false } }
  });

  const rankedBrands = [...D.deviceBrands].sort((a, b) => b.acv26Value - a.acv26Value);
  $("brandLegend").innerHTML = rankedBrands.slice(0, 8).map((brand, index) => {
    const share = totals.acv26Value ? brand.acv26Value / totals.acv26Value * 100 : 0;
    return `<div class="legend-row"><i class="swatch" style="background:${colors[index % colors.length]}"></i><span class="legend-name">${esc(brand.name)}</span><b>${percentLabel(share)}</b></div>`;
  }).join("");
  const maxBrandValue = rankedBrands[0]?.acv26Value || 0;
  $("brandRanking").innerHTML = rankedBrands.slice(0, 5).map((brand, index) => {
    const share = totals.acv26Value ? brand.acv26Value / totals.acv26Value * 100 : 0;
    const width = maxBrandValue ? brand.acv26Value / maxBrandValue * 100 : 0;
    return `<div class="rank-row"><div class="rank-number">${index + 1}</div><div class="rank-main"><div class="rank-name">${esc(brand.name)}</div><div class="rank-track"><div class="rank-fill" style="width:${width}%"></div></div></div><div class="rank-percent">${percentLabel(share)}</div></div>`;
  }).join("");

  $("dashboardSummary").innerHTML = [
    { label: "Qty (units)", previous: totals.acv25Qty, estimate: totals.est26Qty, actual: totals.acv26Qty, target: totals.target27Qty, format: nf },
    { label: "Value", previous: totals.acv25Value, estimate: totals.est26Value, actual: totals.acv26Value, target: totals.target27Value, format: rp }
  ].map(metric => {
    const difference = metric.estimate - metric.previous;
    return `<tr><td>${metric.label}</td><td>${metric.format(metric.previous)}</td><td>${metric.format(metric.estimate)}</td><td>${metric.format(metric.actual)}</td><td>${metric.format(metric.target)}</td><td class="${deltaClass(difference)}">${metric.format(difference)}</td><td>${percentLabel(achievement(metric.estimate, metric.previous))}</td><td class="${deltaClass(difference)}">${percentLabel(growth(metric.estimate, metric.previous), true)}</td></tr>`;
  }).join("");
  $("dashboardAspSummary").innerHTML = aspSummaryRow("Overall ASP", totals);

  const strongestCategory = [...D.categories].sort((a, b) => b.acv26Value - a.acv26Value)[0];
  const strongestBrand = rankedBrands[0];
  $("insightList").innerHTML = [
    `Est ACV 2026 reached <b>${percentLabel(achievement(totals.est26Qty, totals.acv25Qty))}</b> of ACV 2025 quantity.`,
    `Est ACV 2026 reached <b>${percentLabel(achievement(totals.est26Value, totals.acv25Value))}</b> of ACV 2025 value.`,
    `Category with the highest actual ACV 2026 value: <b>${esc(strongestCategory?.name || "—")}</b>.`,
    `Brand with the highest ACV 2026 value: <b>${esc(strongestBrand?.name || "—")}</b>.`
  ].map(item => `<li><span>✓</span><div>${item}</div></li>`).join("");
}

function comparisonTableRow(item, options = {}) {
  const qtyDelta = item.est26Qty - item.acv25Qty;
  const valueDelta = item.est26Value - item.acv25Value;
  const asp = aspValues(item);
  const rowClass = options.total ? ' class="total-row"' : "";
  const storeAttribute = options.store ? ` data-store="${esc(item.name)}"` : "";
  return `<tr${rowClass}${storeAttribute}>
    <td>${esc(item.name)}</td>
    <td>${nf(item.acv25Qty)}</td><td>${nf(item.est26Qty)}</td><td>${nf(item.acv26Qty)}</td><td>${nf(item.target27Qty)}</td>
    <td class="${deltaClass(qtyDelta)}">${nf(qtyDelta)}</td>
    <td>${percentLabel(achievement(item.est26Qty, item.acv25Qty))}</td>
    <td class="${deltaClass(qtyDelta)}">${percentLabel(growth(item.est26Qty, item.acv25Qty), true)}</td>
    <td>${rp(item.acv25Value)}</td><td>${rp(item.est26Value)}</td><td>${rp(item.acv26Value)}</td><td>${rp(item.target27Value)}</td>
    <td class="${deltaClass(valueDelta)}">${rp(valueDelta)}</td>
    <td>${percentLabel(achievement(item.est26Value, item.acv25Value))}</td>
    <td class="${deltaClass(valueDelta)}">${percentLabel(growth(item.est26Value, item.acv25Value), true)}</td>
    <td>${rp(asp.asp25)}</td><td>${rp(asp.asp26)}</td>
    <td class="${deltaClass(asp.gap)}">${rp(asp.gap)}</td>
    <td class="${deltaClass(asp.gap)}">${percentLabel(asp.gapPercent, true)}</td>
  </tr>`;
}

function aspSummaryRow(name, item) {
  const asp = aspValues(item);
  return `<tr><td>${esc(name)}</td><td>${rp(asp.asp25)}</td><td>${rp(asp.asp26)}</td><td class="${deltaClass(asp.gap)}">${rp(asp.gap)}</td><td class="${deltaClass(asp.gap)}">${percentLabel(asp.gapPercent, true)}</td></tr>`;
}

function summaryRow(name = "Grand Total") {
  return comparisonTableRow({ name, ...getTotals() }, { total: true });
}

function renderStores(filter = "") {
  const stores = D.stores.filter(store => store.name.toLowerCase().includes(filter.toLowerCase()));
  $("storeTable").innerHTML = summaryRow() + stores.map(store => comparisonTableRow(store, { store: true })).join("");
  document.querySelectorAll("#storeTable tr[data-store]").forEach(row => {
    row.addEventListener("click", () => {
      const store = D.stores.find(item => item.name === row.dataset.store);
      if (store) showStore(store);
    });
  });
}

function showStore(store) {
  const qtyDifference = store.est26Qty - store.acv25Qty;
  const valueDifference = store.est26Value - store.acv25Value;
  $("storeDetail").innerHTML = `<div class="detail-head"><div><h3>${esc(store.name)}</h3><p>Est ACV 2026 vs ACV 2025 · Actual ACV 2026 and Target 2027 shown separately</p></div><span class="data-status">Store Details</span></div>
    <div class="detail-stats">
      <div class="detail-stat"><small>QTY ACV 2025</small><b>${nf(store.acv25Qty)} units</b><small>EST QTY ACV 2026</small><b>${nf(store.est26Qty)} units</b><small>ACTUAL QTY ACV 2026</small><b>${nf(store.acv26Qty)} units</b><small>TARGET QTY 2027</small><b>${nf(store.target27Qty)} units</b><small>EST ACHIEVEMENT · GROWTH</small><b>${percentLabel(achievement(store.est26Qty, store.acv25Qty))} · <span class="${deltaClass(qtyDifference)}">${percentLabel(growth(store.est26Qty, store.acv25Qty), true)}</span></b></div>
      <div class="detail-stat"><small>VALUE ACV 2025</small><b>${rp(store.acv25Value)}</b><small>EST VALUE ACV 2026</small><b>${rp(store.est26Value)}</b><small>ACTUAL VALUE ACV 2026</small><b>${rp(store.acv26Value)}</b><small>TARGET VALUE 2027</small><b>${rp(store.target27Value)}</b><small>EST ACHIEVEMENT · GROWTH</small><b>${percentLabel(achievement(store.est26Value, store.acv25Value))} · <span class="${deltaClass(valueDifference)}">${percentLabel(growth(store.est26Value, store.acv25Value), true)}</span></b></div>
    </div>`;
}

function renderCategory() {
  $("categoryTable").innerHTML = summaryRow() + D.categories.map(category => comparisonTableRow(category)).join("");
  makeChart("categoryCompareChart", "bar", {
    labels: D.categories.map(category => category.name),
    datasets: [
      { label: "ACV 2025 · Rp billion", data: D.categories.map(category => category.acv25Value / 1e9), backgroundColor: "#1688ff" },
      { label: "Est ACV 2026 · Rp billion", data: D.categories.map(category => category.est26Value / 1e9), backgroundColor: "#ffae24" },
      { label: "Actual ACV 2026 · Rp billion", data: D.categories.map(category => category.acv26Value / 1e9), backgroundColor: "#16dfa0" },
      { label: "Target 2027 · Rp billion", data: D.categories.map(category => category.target27Value / 1e9), backgroundColor: "#9561f5" }
    ]
  }, {
    plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8 } } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: gridColor }, ticks: { callback: value => value + "B" } }
    }
  });
}

function renderBrand(tab = currentBrandTab) {
  currentBrandTab = tab;
  const data = D[tab] || [];
  const titles = { deviceBrands: "Device Brands", channels: "Sales Channels", segments: "Product Segments" };
  $("brandTableTitle").textContent = `${titles[tab] || "Brands"} · ACV 2025 vs ACV 2026`;
  $("brandTable").innerHTML = data.map(item => comparisonTableRow(item)).join("");
  document.querySelectorAll(".subtab").forEach(button => button.classList.toggle("active", button.dataset.brandtab === tab));

  const top = [...data].sort((a, b) => b.acv26Value - a.acv26Value).slice(0, 10);
  makeChart("brandCompareChart", "bar", {
    labels: top.map(item => item.name),
    datasets: [
      { label: "ACV 2025 · Rp billion", data: top.map(item => item.acv25Value / 1e9), backgroundColor: "#1688ff" },
      { label: "Est ACV 2026 · Rp billion", data: top.map(item => item.est26Value / 1e9), backgroundColor: "#ffae24" },
      { label: "Actual ACV 2026 · Rp billion", data: top.map(item => item.acv26Value / 1e9), backgroundColor: "#16dfa0" },
      { label: "Target 2027 · Rp billion", data: top.map(item => item.target27Value / 1e9), backgroundColor: "#9561f5" }
    ]
  }, {
    indexAxis: "y",
    plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8 } } },
    scales: {
      x: { beginAtZero: true, grid: { color: gridColor }, ticks: { callback: value => value + "B" } },
      y: { grid: { display: false } }
    }
  });
}

function renderReport() {
  const totals = getTotals();
  $("reportKpis").innerHTML = [
    ["ACV 2025 · Qty", nf(totals.acv25Qty)],
    ["Est ACV 2026 · Qty", nf(totals.est26Qty)],
    ["Actual ACV 2026 · Qty", nf(totals.acv26Qty)],
    ["ACV 2025 · Value", compact(totals.acv25Value)],
    ["Est ACV 2026 · Value", compact(totals.est26Value)],
    ["Actual ACV 2026 · Value", compact(totals.acv26Value)]
  ].map(([label, value]) => `<div class="report-kpi"><small>${label}</small><b>${value}</b></div>`).join("");

  $("reportSummary").innerHTML = [
    { label: "Qty (units)", previous: totals.acv25Qty, estimate: totals.est26Qty, actual: totals.acv26Qty, target: totals.target27Qty, format: nf },
    { label: "Value", previous: totals.acv25Value, estimate: totals.est26Value, actual: totals.acv26Value, target: totals.target27Value, format: rp }
  ].map(metric => {
    const difference = metric.estimate - metric.previous;
    return `<tr><td>${metric.label}</td><td>${metric.format(metric.previous)}</td><td>${metric.format(metric.estimate)}</td><td>${metric.format(metric.actual)}</td><td>${metric.format(metric.target)}</td><td class="${deltaClass(difference)}">${metric.format(difference)}</td><td>${percentLabel(achievement(metric.estimate, metric.previous))}</td><td class="${deltaClass(difference)}">${percentLabel(growth(metric.estimate, metric.previous), true)}</td></tr>`;
  }).join("");
  $("reportAspSummary").innerHTML = aspSummaryRow("Overall ASP", totals);

  $("reportCategories").innerHTML = D.categories.map(item => comparisonTableRow(item)).join("");
  $("reportBrands").innerHTML = D.deviceBrands.map(item => comparisonTableRow(item)).join("");
  $("reportChannels").innerHTML = D.channels.map(item => comparisonTableRow(item)).join("");
  $("reportSegments").innerHTML = D.segments.map(item => comparisonTableRow(item)).join("");
  $("reportStores").innerHTML = D.stores.map(item => comparisonTableRow(item)).join("");
}

const titles = {
  dashboard: "Sales Dashboard",
  store: "Store Performance",
  category: "Category Performance",
  brand: "Brand Performance",
  report: "ACV Comparison Report",
  upload: "Upload Excel Data"
};

function go(view) {
  document.querySelectorAll(".view").forEach(section => section.classList.toggle("active", section.id === `view-${view}`));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  $("pageTitle").textContent = titles[view] || titles.dashboard;
  if (view === "store") renderStores($("storeSearch").value);
  if (view === "category") renderCategory();
  if (view === "brand") renderBrand(currentBrandTab);
  if (view === "report") renderReport();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function norm(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function toNumber(value) {
  if (value === null || value === undefined || value === "" || value === "-") return 0;
  const parsed = Number(String(value).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function metricsFromRow(row) {
  return {
    acv25Qty: toNumber(row[1]),
    acv25Value: toNumber(row[2]),
    est26Qty: toNumber(row[5]),
    est26Value: toNumber(row[6]),
    acv26Qty: toNumber(row[3]),
    acv26Value: toNumber(row[4]),
    target27Qty: toNumber(row[7]),
    target27Value: toNumber(row[8]),
    asp25: row[9] === null || row[9] === undefined || row[9] === "" ? null : toNumber(row[9]),
    asp26: row[10] === null || row[10] === undefined || row[10] === "" ? null : toNumber(row[10])
  };
}

function parseYearsSheet(workbook) {
  const sheetName = workbook.SheetNames.find(name => norm(name) === "years");
  if (!sheetName) throw new Error('The workbook does not contain a "Years" sheet.');
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: null, raw: true });
  const data = { stores: [], categories: [], deviceBrands: [], channels: [], segments: [], summary: null };
  let section = null;
  let brandSection = 0;

  for (const row of rows) {
    const label = String(row[0] ?? "").trim();
    const key = label.toLowerCase();
    if (key === "store name") { section = "stores"; continue; }
    if (key === "category") { section = "categories"; continue; }
    if (key === "brand") {
      section = ["deviceBrands", "channels", "segments"][brandSection++];
      continue;
    }
    if (key === "grand total") {
      if (section === "stores") {
        data.summary = metricsFromRow(row);
      }
      continue;
    }
    if (!section || !label || /^\d+(?:\.\d+)?$/.test(label)) continue;
    data[section].push({ name: label, ...metricsFromRow(row) });
  }

  if (!data.summary || Object.values(data).some(value => Array.isArray(value) && value.length === 0)) {
    throw new Error('The "Years" sheet is missing complete ACV data for Store, Category, Brand, Channel, and Segment.');
  }
  return data;
}

function exportRecord(item) {
  const qtyDifference = item.est26Qty - item.acv25Qty;
  const valueDifference = item.est26Value - item.acv25Value;
  const asp = aspValues(item);
  return {
    Name: item.name || "Grand Total",
    "ACV 2025 Qty": item.acv25Qty,
    "Est ACV 2026 Qty": item.est26Qty,
    "Actual ACV 2026 Qty": item.acv26Qty,
    "Target 2027 Qty": item.target27Qty,
    "Est Qty Change": qtyDifference,
    "Est Qty Achievement (%)": item.acv25Qty ? item.est26Qty / item.acv25Qty * 100 : null,
    "Est Qty Growth (%)": item.acv25Qty ? qtyDifference / item.acv25Qty * 100 : null,
    "ACV 2025 Value": item.acv25Value,
    "Est ACV 2026 Value": item.est26Value,
    "Actual ACV 2026 Value": item.acv26Value,
    "Target 2027 Value": item.target27Value,
    "Est Value Change": valueDifference,
    "Est Value Achievement (%)": item.acv25Value ? item.est26Value / item.acv25Value * 100 : null,
    "Est Value Growth (%)": item.acv25Value ? valueDifference / item.acv25Value * 100 : null,
    "ASP 2025": asp.asp25,
    "ASP 2026": asp.asp26,
    "ASP Gap (Rp)": asp.gap,
    "ASP Gap (%)": asp.gapPercent
  };
}

function downloadCurrentMenu() {
  const view = document.querySelector(".view.active")?.id.replace("view-", "") || "dashboard";
  const workbook = XLSX.utils.book_new();
  const addSheet = (name, rows) => XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows.map(exportRecord)), name);
  const totals = { name: "Grand Total", ...getTotals() };

  if (view === "dashboard") {
    addSheet("Summary", [totals]);
    addSheet("Categories", [totals, ...D.categories]);
    addSheet("Top 5 Brands", [...D.deviceBrands].sort((a, b) => b.acv26Value - a.acv26Value).slice(0, 5));
  } else if (view === "store") {
    addSheet("Stores", [totals, ...D.stores]);
  } else if (view === "category") {
    addSheet("Categories", [totals, ...D.categories]);
  } else if (view === "brand") {
    const sheets = { deviceBrands: "Device Brands", channels: "Channels", segments: "Segments" };
    addSheet(sheets[currentBrandTab] || "Brands", D[currentBrandTab] || []);
  } else {
    addSheet("Summary", [totals]);
    addSheet("Stores", D.stores);
    addSheet("Categories", D.categories);
    addSheet("Device Brands", D.deviceBrands);
    addSheet("Channels", D.channels);
    addSheet("Segments", D.segments);
  }

  XLSX.writeFile(workbook, `tangsel-2-${view}-acv-report.xlsx`);
}

function renderAll() {
  renderDashboard();
  renderStores();
  renderCategory();
  renderBrand();
  renderReport();
}

document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => go(button.dataset.view)));
document.querySelectorAll(".subtab").forEach(button => button.addEventListener("click", () => renderBrand(button.dataset.brandtab)));
$("storeSearch").addEventListener("input", event => renderStores(event.target.value));
$("topUpload").addEventListener("click", () => go("upload"));
$("downloadCurrent").addEventListener("click", downloadCurrentMenu);
$("printReport").addEventListener("click", () => window.print());
$("excelFile").addEventListener("change", event => {
  $("fileName").textContent = event.target.files[0]?.name || "No file selected";
  $("importBtn").disabled = !event.target.files.length;
  $("uploadMessage").textContent = "";
  $("uploadMessage").className = "upload-message";
});

$("importBtn").addEventListener("click", async () => {
  const file = $("excelFile").files[0];
  if (!file) return;
  try {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
    Object.assign(D, parseYearsSheet(workbook));
    renderAll();
    $("dataStatus").textContent = `Data source · ${file.name} · sheet Years`;
    $("uploadMessage").textContent = "Data Years berhasil diimpor. Perbandingan ASP 2025 vs ASP 2026 beserta gap (Rp) dan gap (%) telah diperbarui.";
    $("uploadMessage").className = "upload-message";
    go("dashboard");
  } catch (error) {
    console.error("Failed to read the Years sheet:", error);
    $("uploadMessage").textContent = error.message || String(error);
    $("uploadMessage").className = "upload-message error";
  }
});

renderAll();
