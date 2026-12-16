"use strict";

const BUCKET = "dashboard-files";
const CATALOG_PATH = "public-ppt/catalog.json";
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
let supabaseClient = null;
let adminUser = null;

function messageOf(error) {
  return error && error.message ? error.message : String(error);
}

function showLoadError(error) {
  $("uploadForm").hidden = true;
  const message = error.code === "PGRST205"
    ? "Katalog PPT belum disiapkan. Jalankan supabase-setup.sql di SQL Editor Supabase."
    : "Presentasi belum dapat dimuat: " + messageOf(error);
  $("adminStatus").textContent = message;
  $("pptGallery").innerHTML = `<div class="empty-state error">${escapeHtml(message)}</div>`;
}

function renderPresentations(presentations) {
  if (!presentations.length) {
    $("pptGallery").innerHTML = '<div class="empty-state">Belum ada presentasi yang dipublikasikan.</div>';
    return;
  }

  $("pptGallery").innerHTML = presentations.map(item => {
    const fileUrl = supabaseClient.storage.from(BUCKET).getPublicUrl(item.storage_path).data.publicUrl;
    const viewerUrl = new URL("https://view.officeapps.live.com/op/embed.aspx");
    viewerUrl.searchParams.set("src", fileUrl);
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
  if (!supabaseClient || !adminUser) {
    message.textContent = "Sesi Admin diperlukan untuk menghapus presentasi.";
    message.className = "upload-message error";
    return;
  }
  if (!window.confirm("Hapus presentasi ini? File dan tautan publiknya akan dihapus permanen.")) return;

  button.disabled = true;
  button.textContent = "Menghapus...";
  try {
    const presentations = await readCatalog();
    const presentation = presentations.find(item => item.id === presentationId);
    if (!presentation) {
      await loadPresentations();
      throw new Error("Presentasi tidak ditemukan di katalog.");
    }

    await writeCatalog(presentations.filter(item => item.id !== presentationId));
    const { error: deleteError } = await supabaseClient.storage.from(BUCKET).remove([presentation.storage_path]);
    if (deleteError) {
      try {
        await writeCatalog(presentations);
      } catch (restoreError) {
        throw new Error(`File gagal dihapus: ${messageOf(deleteError)}. Katalog gagal dipulihkan: ${messageOf(restoreError)}`);
      }
      throw deleteError;
    }

    try {
      await loadPresentations();
    } catch (loadError) {
      console.error("Presentasi terhapus, tetapi daftar gagal diperbarui:", loadError);
      message.textContent = "Presentasi sudah dihapus, tetapi daftar gagal diperbarui: " + messageOf(loadError);
      message.className = "upload-message error";
      return;
    }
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
  const { data, error } = await supabaseClient.storage.from(BUCKET).download(CATALOG_PATH);
  if (error) {
    const statusCode = Number(error.statusCode || error.status);
    if (statusCode === 404 || /object not found/i.test(error.message || "")) return [];
    throw error;
  }

  let presentations;
  try {
    presentations = JSON.parse(await data.text());
  } catch {
    throw new Error("Katalog PPT tidak dapat dibaca. Hubungi Admin website.");
  }
  if (!Array.isArray(presentations) || presentations.some(item =>
    !item || typeof item.id !== "string" || typeof item.title !== "string" ||
    typeof item.file_name !== "string" || typeof item.storage_path !== "string" ||
    !item.storage_path.startsWith("public-ppt/") || typeof item.created_at !== "string")) {
    throw new Error("Format katalog PPT tidak valid. Hubungi Admin website.");
  }
  return presentations;
}

async function writeCatalog(presentations) {
  const catalogFile = new Blob([JSON.stringify(presentations)], { type: "application/json" });
  const { error } = await supabaseClient.storage.from(BUCKET).upload(CATALOG_PATH, catalogFile, {
    upsert: true,
    cacheControl: "0",
    contentType: "application/json"
  });
  if (error) throw error;
}

async function initialize() {
  const config = window.TS2_SUPABASE_CONFIG;
  if (!config || !window.supabase || typeof window.supabase.createClient !== "function") {
    showLoadError(new Error("Supabase belum dikonfigurasi untuk menu PPT Publik."));
    return;
  }

  try {
    supabaseClient = window.supabase.createClient(config.url, config.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;

    if (user) {
      const { data: admin, error: adminError } = await supabaseClient
        .from("dashboard_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (adminError) throw adminError;
      if (admin) adminUser = user;
    }

    if (adminUser) {
      $("uploadForm").hidden = false;
      $("adminStatus").textContent = "Admin aktif. File yang diunggah akan ditampilkan untuk publik.";
    } else {
      $("adminStatus").innerHTML = 'Unggah hanya tersedia untuk Admin. <a href="../">Masuk di Dashboard</a>, lalu buka kembali menu ini.';
    }
    await loadPresentations();
  } catch (error) {
    console.error("Gagal memuat menu PPT Publik:", error);
    showLoadError(error);
  }
}

async function uploadPresentation(event) {
  event.preventDefault();
  const file = $("pptFile").files[0];
  const title = $("pptTitle").value.trim();
  const message = $("uploadMessage");
  if (!supabaseClient || !adminUser) {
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
  if (!window.crypto || typeof window.crypto.randomUUID !== "function") {
    message.textContent = "Browser tidak mendukung ID unggahan yang aman. Gunakan browser terbaru melalui HTTPS.";
    message.className = "upload-message error";
    return;
  }

  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "presentation.pptx";
  const storagePath = `public-ppt/${window.crypto.randomUUID()}-${safeFileName}`;
  const contentType = /\.pptx$/i.test(file.name)
    ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    : "application/vnd.ms-powerpoint";
  const presentation = {
    id: window.crypto.randomUUID(),
    title,
    file_name: file.name,
    storage_path: storagePath,
    created_at: new Date().toISOString()
  };
  const button = $("uploadButton");
  button.disabled = true;
  message.textContent = "Mengunggah presentasi...";
  message.className = "upload-message";

  try {
    const presentations = await readCatalog();
    const { error: uploadError } = await supabaseClient.storage.from(BUCKET).upload(storagePath, file, {
      upsert: false,
      cacheControl: "3600",
      contentType
    });
    if (uploadError) throw uploadError;

    try {
      await writeCatalog([...presentations, presentation]);
    } catch (catalogError) {
      const { error: cleanupError } = await supabaseClient.storage.from(BUCKET).remove([storagePath]);
      if (cleanupError) {
        throw new Error(`Katalog gagal disimpan: ${messageOf(catalogError)}. File sementara gagal dihapus: ${cleanupError.message}`);
      }
      throw catalogError;
    }

    $("uploadForm").reset();
    $("fileName").textContent = "Format .ppt atau .pptx";
    try {
      await loadPresentations();
    } catch (loadError) {
      console.error("Presentasi terunggah, tetapi daftar gagal diperbarui:", loadError);
      message.textContent = "File berhasil dipublikasikan, tetapi daftar gagal diperbarui: " + messageOf(loadError);
      message.className = "upload-message error";
      return;
    }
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
