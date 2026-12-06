"use strict";

const BUCKET = "dashboard-files";
const CATALOG_PATH = "public-ppt/catalog.json";
const $ = id => document.getElementById(id);
const UI_LANGUAGE_STORAGE_KEY = "tangsel-dashboard-language";
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
const PPT_TRANSLATIONS_ID = {
  "Back to Dashboard": "Kembali ke Dashboard",
  "PRESENTATIONS SEPARATE FROM REPORT YEARS": "PRESENTASI TERPISAH DARI REPORT YEARS",
  "Public PPT": "PPT Publik",
  "Published presentations are available for all visitors to view and download.": "Presentasi yang dipublikasikan dapat dilihat dan diunduh oleh semua pengunjung.",
  "Upload Presentation": "Unggah Presentasi",
  "Checking Admin access...": "Memeriksa akses Admin...",
  "Presentation title": "Judul presentasi",
  "Example: 2026 Performance Presentation": "Contoh: Presentasi Kinerja 2026",
  "Choose a PowerPoint file": "Pilih file PowerPoint",
  ".ppt or .pptx format": "Format .ppt atau .pptx",
  "Upload & Publish": "Unggah & Publikasikan",
  "Presentation List": "Daftar Presentasi",
  "PowerPoint previews open in Microsoft Office Online.": "Pratinjau PowerPoint dibuka melalui Microsoft Office Online.",
  "Loading presentations...": "Memuat presentasi...",
  "Tangsel 2 · Public Presentations": "Tangsel 2 · Presentasi Publik",
  "PPT catalog isn't set up. Check Supabase setup.": "Katalog PPT belum disiapkan. Periksa setup Supabase.",
  "No presentations have been published yet.": "Belum ada presentasi yang dipublikasikan.",
  "View presentation": "Lihat presentasi",
  "Download PPT file": "Unduh file PPT",
  "Open preview": "Buka pratinjau",
  "Delete": "Hapus",
  "An Admin session is required to delete presentations.": "Sesi Admin diperlukan untuk menghapus presentasi.",
  "Delete this presentation? The file and its public link will be permanently deleted.": "Hapus presentasi ini? File dan tautan publiknya akan dihapus permanen.",
  "Deleting...": "Menghapus...",
  "Presentation not found in the catalog.": "Presentasi tidak ditemukan di katalog.",
  "Presentation was deleted, but the list could not be refreshed: ": "Presentasi sudah dihapus, tetapi daftar gagal diperbarui: ",
  "Presentation deleted.": "Presentasi berhasil dihapus.",
  "Failed to delete presentation: ": "Gagal menghapus presentasi: ",
  "The PPT catalog could not be read. Contact the website Admin.": "Katalog PPT tidak dapat dibaca. Hubungi Admin website.",
  "Invalid PPT catalog format. Contact the website Admin.": "Format katalog PPT tidak valid. Hubungi Admin website.",
  "Supabase is not configured for the Public PPT page.": "Supabase belum dikonfigurasi untuk menu PPT Publik.",
  "Admin access is active. Uploaded files will be visible to the public.": "Admin aktif. File yang diunggah akan ditampilkan untuk publik.",
  "Uploads are available to Admins only. <a href=\"../\">Sign in on the Dashboard</a>, then reopen this page.": "Unggah hanya tersedia untuk Admin. <a href=\"../\">Masuk di Dashboard</a>, lalu buka kembali menu ini.",
  "Uploads are available to Admins only.": "Unggah hanya tersedia untuk Admin.",
  "Sign in on the Dashboard": "Masuk di Dashboard",
  ", then reopen this page.": ", lalu buka kembali menu ini.",
  "An Admin session is required to upload presentations.": "Sesi Admin diperlukan untuk mengunggah presentasi.",
  "Enter a presentation title.": "Masukkan judul presentasi.",
  "Choose a .ppt or .pptx file.": "Pilih file dengan format .ppt atau .pptx.",
  "This browser does not support secure upload IDs. Use an up-to-date browser over HTTPS.": "Browser tidak mendukung ID unggahan yang aman. Gunakan browser terbaru melalui HTTPS.",
  "Uploading presentation...": "Mengunggah presentasi...",
  "PPT catalog save failed: ": "Katalog gagal disimpan: ",
  ". Temporary file cleanup failed: ": ". File sementara gagal dihapus: ",
  "Presentation uploaded, but the list could not be refreshed: ": "Presentasi terunggah, tetapi daftar gagal diperbarui: ",
  "Presentation was published, but the list could not be refreshed: ": "File berhasil dipublikasikan, tetapi daftar gagal diperbarui: ",
  "Presentation was deleted, but the list could not be refreshed: ": "Presentasi sudah dihapus, tetapi daftar gagal diperbarui: ",
  "File deletion failed: ": "File gagal dihapus: ",
  ". Catalog restoration failed: ": ". Katalog gagal dipulihkan: ",
  "Presentation uploaded and published successfully.": "Presentasi berhasil diunggah dan dipublikasikan.",
  "Failed to upload presentation: ": "Gagal mengunggah presentasi: ",
  "Presentation could not be loaded: ": "Presentasi belum dapat dimuat: "
};
const pptTextOriginals = new WeakMap();
const pptAttributeOriginals = new WeakMap();
let uiLanguage = "en";
try {
  uiLanguage = localStorage.getItem(UI_LANGUAGE_STORAGE_KEY) === "id" ? "id" : "en";
} catch (error) {
  console.warn("Could not read the language preference:", error);
}
let supabaseClient = null;
let adminUser = null;

function translatePptText(value) {
  if (uiLanguage !== "id" || !value) return value;
  const trimmed = value.trim();
  const translated = PPT_TRANSLATIONS_ID[trimmed];
  if (translated) {
    const start = value.indexOf(trimmed);
    return value.slice(0, start) + translated + value.slice(start + trimmed.length);
  }
  return value
    .replace("Presentation could not be loaded: ", PPT_TRANSLATIONS_ID["Presentation could not be loaded: "])
    .replace("Failed to delete presentation: ", PPT_TRANSLATIONS_ID["Failed to delete presentation: "])
    .replace("Failed to upload presentation: ", PPT_TRANSLATIONS_ID["Failed to upload presentation: "])
    .replace("PPT catalog save failed: ", PPT_TRANSLATIONS_ID["PPT catalog save failed: "])
    .replace(". Temporary file cleanup failed: ", PPT_TRANSLATIONS_ID[". Temporary file cleanup failed: "])
    .replace("Presentation uploaded, but the list could not be refreshed: ", PPT_TRANSLATIONS_ID["Presentation uploaded, but the list could not be refreshed: "])
    .replace("Presentation was published, but the list could not be refreshed: ", PPT_TRANSLATIONS_ID["Presentation was published, but the list could not be refreshed: "])
    .replace("Presentation was deleted, but the list could not be refreshed: ", PPT_TRANSLATIONS_ID["Presentation was deleted, but the list could not be refreshed: "])
    .replace("File deletion failed: ", PPT_TRANSLATIONS_ID["File deletion failed: "])
    .replace(". Catalog restoration failed: ", PPT_TRANSLATIONS_ID[". Catalog restoration failed: "]);
}

function applyPptTranslations(root = document.body) {
  const scope = root?.nodeType === Node.ELEMENT_NODE ? root : root?.parentElement;
  if (!scope || scope.closest("script,style")) return;
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement?.closest("script,style,textarea,input,[contenteditable='true']")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    }
  });
  let node;
  while ((node = walker.nextNode())) {
    const current = node.nodeValue || "";
    let textState = pptTextOriginals.get(node);
    if (!textState || current !== textState.last) {
      textState = { original: current, last: current };
    }
    const translated = translatePptText(textState.original);
    textState.last = translated;
    pptTextOriginals.set(node, textState);
    if (current !== translated) node.nodeValue = translated;
  }

  const elements = [];
  if (scope.matches("[title],[aria-label],[placeholder]")) elements.push(scope);
  elements.push(...scope.querySelectorAll("[title],[aria-label],[placeholder]"));
  elements.forEach(element => {
    ["title", "aria-label", "placeholder"].forEach(name => {
      if (!element.hasAttribute(name)) return;
      const current = element.getAttribute(name);
      let originals = pptAttributeOriginals.get(element);
      if (!originals) {
        originals = new Map();
        pptAttributeOriginals.set(element, originals);
      }
      let attributeState = originals.get(name);
      if (!attributeState || current !== attributeState.last) {
        attributeState = { original: current, last: current };
      }
      const translated = translatePptText(attributeState.original);
      attributeState.last = translated;
      originals.set(name, attributeState);
      if (current !== translated) element.setAttribute(name, translated);
    });
  });
}

function setUiLanguage(language) {
  uiLanguage = language === "id" ? "id" : "en";
  document.documentElement.lang = uiLanguage;
  $("uiLanguage").value = uiLanguage;
  try {
    localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, uiLanguage);
  } catch (error) {
    console.warn("Could not save the language preference:", error);
  }
  applyPptTranslations();
}

function messageOf(error) {
  return error && error.message ? error.message : String(error);
}

function showLoadError(error) {
  $("uploadForm").hidden = true;
  const message = error.code === "PGRST205"
    ? "PPT catalog isn't set up. Check Supabase setup."
    : "Presentation could not be loaded: " + messageOf(error);
  $("adminStatus").textContent = message;
  $("pptGallery").innerHTML = `<div class="empty-state error">${escapeHtml(message)}</div>`;
}

function renderPresentations(presentations) {
  if (!presentations.length) {
    $("pptGallery").innerHTML = '<div class="empty-state">No presentations have been published yet.</div>';
    return;
  }

  $("pptGallery").innerHTML = presentations.map(item => {
    const fileUrl = supabaseClient.storage.from(BUCKET).getPublicUrl(item.storage_path).data.publicUrl;
    const viewerUrl = new URL("https://view.officeapps.live.com/op/embed.aspx");
    viewerUrl.searchParams.set("src", fileUrl);
    const createdAt = new Date(item.created_at);
    const dateLabel = Number.isNaN(createdAt.getTime()) ? "" : createdAt.toLocaleDateString(uiLanguage === "en" ? "en-US" : "id-ID");
    return `<article class="ppt-card">
      <div class="card-heading"><span class="ppt-icon">▣</span><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.file_name)}${dateLabel ? ` · ${dateLabel}` : ""}</p></div></div>
      <details class="preview"><summary>▶ View presentation</summary><iframe title="Preview ${escapeHtml(item.title)}" src="${escapeHtml(viewerUrl.toString())}" loading="lazy" allowfullscreen></iframe></details>
      <div class="card-actions"><a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener">Download PPT file</a><a href="${escapeHtml(viewerUrl.toString())}" target="_blank" rel="noopener">Open preview</a>${adminUser ? `<button class="delete-button" type="button" data-delete-ppt="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.title)}">Delete</button>` : ""}</div>
    </article>`;
  }).join("");
}

async function deletePresentation(presentationId, button) {
  const message = $("uploadMessage");
  if (!supabaseClient || !adminUser) {
    message.textContent = "An Admin session is required to delete presentations.";
    message.className = "upload-message error";
    return;
  }
  if (!window.confirm(translatePptText("Delete this presentation? The file and its public link will be permanently deleted."))) return;

  button.disabled = true;
  button.textContent = "Deleting...";
  try {
    const presentations = await readCatalog();
    const presentation = presentations.find(item => item.id === presentationId);
    if (!presentation) {
      await loadPresentations();
      throw new Error("Presentation not found in the catalog.");
    }

    await writeCatalog(presentations.filter(item => item.id !== presentationId));
    const { error: deleteError } = await supabaseClient.storage.from(BUCKET).remove([presentation.storage_path]);
    if (deleteError) {
      try {
        await writeCatalog(presentations);
      } catch (restoreError) {
        throw new Error(`File deletion failed: ${messageOf(deleteError)}. Catalog restoration failed: ${messageOf(restoreError)}`);
      }
      throw deleteError;
    }

    try {
      await loadPresentations();
    } catch (loadError) {
      console.error("Presentation was deleted, but the list could not be refreshed:", loadError);
      message.textContent = "Presentation was deleted, but the list could not be refreshed: " + messageOf(loadError);
      message.className = "upload-message error";
      return;
    }
    message.textContent = "Presentation deleted.";
    message.className = "upload-message";
  } catch (error) {
    console.error("Failed to delete presentation:", error);
    message.textContent = "Failed to delete presentation: " + messageOf(error);
    message.className = "upload-message error";
  } finally {
    button.disabled = false;
    button.textContent = "Delete";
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
    throw new Error("The PPT catalog could not be read. Contact the website Admin.");
  }
  if (!Array.isArray(presentations) || presentations.some(item =>
    !item || typeof item.id !== "string" || typeof item.title !== "string" ||
    typeof item.file_name !== "string" || typeof item.storage_path !== "string" ||
    !item.storage_path.startsWith("public-ppt/") || typeof item.created_at !== "string")) {
    throw new Error("Invalid PPT catalog format. Contact the website Admin.");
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
    showLoadError(new Error("Supabase is not configured for the Public PPT page."));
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
      $("adminStatus").textContent = "Admin access is active. Uploaded files will be visible to the public.";
    } else {
      $("adminStatus").innerHTML = 'Uploads are available to Admins only. <a href="../">Sign in on the Dashboard</a>, then reopen this page.';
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
    message.textContent = "An Admin session is required to upload presentations.";
    message.className = "upload-message error";
    return;
  }
  if (!title) {
    message.textContent = "Enter a presentation title.";
    message.className = "upload-message error";
    return;
  }
  if (!file) return;
  if (!/\.pptx?$/i.test(file.name)) {
    message.textContent = "Choose a .ppt or .pptx file.";
    message.className = "upload-message error";
    return;
  }
  if (!window.crypto || typeof window.crypto.randomUUID !== "function") {
    message.textContent = "This browser does not support secure upload IDs. Use an up-to-date browser over HTTPS.";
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
  message.textContent = "Uploading presentation...";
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
        throw new Error(`PPT catalog save failed: ${messageOf(catalogError)}. Temporary file cleanup failed: ${cleanupError.message}`);
      }
      throw catalogError;
    }

    $("uploadForm").reset();
    $("fileName").textContent = ".ppt or .pptx format";
    try {
      await loadPresentations();
      message.textContent = "Presentation uploaded and published successfully.";
      message.className = "upload-message";
    } catch (loadError) {
      console.error("Presentation was published, but the list could not be refreshed:", loadError);
      message.textContent = "Presentation was published, but the list could not be refreshed: " + messageOf(loadError);
      message.className = "upload-message error";
    }
  } catch (error) {
    console.error("Failed to upload presentation:", error);
    message.textContent = "Failed to upload presentation: " + messageOf(error);
    message.className = "upload-message error";
  } finally {
    button.disabled = false;
  }
}

$("uploadForm").addEventListener("submit", uploadPresentation);
$("pptFile").addEventListener("change", event => {
  $("fileName").textContent = event.target.files[0]?.name || ".ppt or .pptx format";
  $("uploadMessage").textContent = "";
  $("uploadMessage").className = "upload-message";
});
$("pptGallery").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-ppt]");
  if (button) deletePresentation(button.dataset.deletePpt, button);
});

document.documentElement.lang = uiLanguage;
$("uiLanguage").value = uiLanguage;
$("uiLanguage").addEventListener("change", event => setUiLanguage(event.target.value));
applyPptTranslations();
new MutationObserver(records => records.forEach(record => {
  if (record.type === "characterData") applyPptTranslations(record.target);
  record.addedNodes.forEach(node => applyPptTranslations(node));
})).observe(document.body, { childList: true, subtree: true, characterData: true });

initialize();
