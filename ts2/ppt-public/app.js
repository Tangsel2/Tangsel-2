"use strict";

const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
let adminUser = null;

function messageOf(error) {
  return error && error.message ? error.message : String(error);
}

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { accept: "application/json", ...(options.headers || {}) }
  });
  if (!(response.headers.get("content-type") || "").includes("application/json")) {
    throw new Error("Backend presentasi belum tersedia.");
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Backend returned HTTP ${response.status}.`);
  return body;
}

function showLoadError(error) {
  $("uploadForm").hidden = true;
  const message = "Presentasi belum dapat dimuat: " + messageOf(error);
  $("adminStatus").textContent = message;
  $("pptGallery").innerHTML = `<div class="empty-state error">${escapeHtml(message)}</div>`;
}

function renderPresentations(presentations) {
  if (!presentations.length) {
    $("pptGallery").innerHTML = '<div class="empty-state">Belum ada presentasi yang dipublikasikan.</div>';
    return;
  }

  $("pptGallery").innerHTML = presentations.map(item => {
    const fileUrl = item.file_url;
    const viewerUrl = new URL("https://view.officeapps.live.com/op/embed.aspx");
    viewerUrl.searchParams.set("src", new URL(fileUrl, window.location.origin).toString());
    const createdAt = new Date(item.created_at);
    const dateLabel = Number.isNaN(createdAt.getTime()) ? "" : createdAt.toLocaleDateString("id-ID");
    return `<article class="ppt-card">
      <div class="card-heading"><span class="ppt-icon">▣</span><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.file_name)}${dateLabel ? ` · ${dateLabel}` : ""}</p></div></div>
      <details class="preview"><summary>▶ Lihat presentasi</summary><iframe title="Pratinjau ${escapeHtml(item.title)}" src="${escapeHtml(viewerUrl.toString())}" loading="lazy" allowfullscreen></iframe></details>
      <div class="card-actions"><a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener">Unduh file PPT</a><a href="${escapeHtml(viewerUrl.toString())}" target="_blank" rel="noopener">Buka pratinjau</a>${adminUser ? `<button class="delete-button" type="button" data-delete-ppt="${escapeHtml(item.id)}" aria-label="Hapus ${escapeHtml(item.title)}">Hapus</button>` : ""}</div>
    </article>`;
  }).join("");
}

async function deletePresentation(presentationId, button) {
  const message = $("uploadMessage");
  if (!adminUser) {
    message.textContent = "Sesi Admin diperlukan untuk menghapus presentasi.";
    message.className = "upload-message error";
    return;
  }
  if (!window.confirm("Hapus presentasi ini? File dan tautan publiknya akan dihapus permanen.")) return;

  button.disabled = true;
  button.textContent = "Menghapus...";
  try {
    await apiRequest(`/api/admin/ppt/${encodeURIComponent(presentationId)}`, { method: "DELETE" });
    await loadPresentations();
    message.textContent = "Presentasi berhasil dihapus.";
    message.className = "upload-message";
  } catch (error) {
    console.error("Gagal menghapus presentasi:", error);
    message.textContent = "Gagal menghapus presentasi: " + messageOf(error);
    message.className = "upload-message error";
  } finally {
    button.disabled = false;
    button.textContent = "Hapus";
  }
}

async function loadPresentations() {
  const presentations = await readCatalog();
  presentations.sort((a, b) => b.created_at.localeCompare(a.created_at));
  renderPresentations(presentations);
}

async function readCatalog() {
  const presentations = await apiRequest("/api/ppt", { cache: "no-store" });
  if (!Array.isArray(presentations) || presentations.some(item =>
    !item || typeof item.id !== "string" || typeof item.title !== "string" ||
    typeof item.file_name !== "string" || typeof item.file_url !== "string" ||
    !item.file_url.startsWith("/api/ppt/") || typeof item.created_at !== "string")) {
    throw new Error("Format katalog PPT tidak valid. Hubungi Admin website.");
  }
  return presentations;
}

async function initialize() {
  $("uploadForm").hidden = true;
  $("adminStatus").textContent = "Fitur presentasi belum tersedia karena backend belum dikonfigurasi.";
  $("pptGallery").innerHTML = '<div class="empty-state">Daftar presentasi belum tersedia.</div>';
}

async function uploadPresentation(event) {
  event.preventDefault();
  const file = $("pptFile").files[0];
  const title = $("pptTitle").value.trim();
  const message = $("uploadMessage");
  if (!adminUser) {
    message.textContent = "Sesi Admin diperlukan untuk mengunggah presentasi.";
    message.className = "upload-message error";
    return;
  }
  if (!title) {
    message.textContent = "Masukkan judul presentasi.";
    message.className = "upload-message error";
    return;
  }
  if (!file) return;
  if (!/\.pptx?$/i.test(file.name)) {
    message.textContent = "Pilih file dengan format .ppt atau .pptx.";
    message.className = "upload-message error";
    return;
  }

  const button = $("uploadButton");
  button.disabled = true;
  message.textContent = "Mengunggah presentasi...";
  message.className = "upload-message";

  try {
    const form = new FormData();
    form.append("title", title);
    form.append("file", file);
    await apiRequest("/api/admin/ppt", { method: "POST", body: form });

    $("uploadForm").reset();
    $("fileName").textContent = "Format .ppt atau .pptx";
    await loadPresentations();
    message.textContent = "Presentasi berhasil diunggah dan dipublikasikan.";
    message.className = "upload-message";
  } catch (error) {
    console.error("Gagal mengunggah presentasi:", error);
    message.textContent = "Gagal mengunggah presentasi: " + messageOf(error);
    message.className = "upload-message error";
  } finally {
    button.disabled = false;
  }
}

$("uploadForm").addEventListener("submit", uploadPresentation);
$("pptFile").addEventListener("change", event => {
  $("fileName").textContent = event.target.files[0]?.name || "Format .ppt atau .pptx";
  $("uploadMessage").textContent = "";
  $("uploadMessage").className = "upload-message";
});
$("pptGallery").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-ppt]");
  if (button) deletePresentation(button.dataset.deletePpt, button);
});

initialize();
