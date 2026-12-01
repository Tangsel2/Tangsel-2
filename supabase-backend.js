(function () {
  "use strict";

  const CONFIG = window.TS2_SUPABASE_CONFIG || {};
  const BUCKET = "dashboard-files";
  const STATE_ROW_ID = 1;
  let supabaseClient = null;
  let masterFilePath = null;
  let paymentFilePath = null;
  let saveTimer = null;
  let publicRefreshTimer = null;
  let lastSharedUpdatedAt = null;
  let publicRefreshError = "";

  function showStatus(message, isError) {
    let node = document.getElementById("supabase-status");
    if (!node) {
      node = document.createElement("div");
      node.id = "supabase-status";
      node.setAttribute("role", "status");
      node.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:99999;max-width:min(440px,calc(100vw - 32px));padding:12px 16px;border-radius:10px;background:#172033;color:#fff;font:600 13px/1.45 system-ui,sans-serif;box-shadow:0 6px 24px #0003";
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.style.background = isError ? "#8f2632" : "#172033";
    node.hidden = false;
    clearTimeout(node.hideTimer);
    if (!isError) node.hideTimer = setTimeout(() => { node.hidden = true; }, 5000);
  }

  function configured() {
    return typeof CONFIG.url === "string" &&
      CONFIG.url.startsWith("https://") &&
      typeof CONFIG.anonKey === "string" &&
      CONFIG.anonKey.length > 20 &&
      !CONFIG.anonKey.includes("YOUR_SUPABASE");
  }

  function requireClient() {
    if (!supabaseClient) throw new Error("Supabase belum dikonfigurasi. Isi URL project dan publishable/anon key di supabase-config.js.");
    return supabaseClient;
  }

  async function isAdmin(userId) {
    const client = requireClient();
    const { data, error } = await client
      .from("dashboard_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return Boolean(data);
  }

  function snapshotPayload() {
    return {
      version: 1,
      activeMonthKey: state.activeMonthKey,
      theme: state.theme,
      targets: state.targets,
      promos: state.promos,
      promoSpeed: state.promoSpeed,
      promoImages: state.promoImages,
      displaySettings: state.displaySettings
    };
  }

  async function persistSnapshot() {
    const client = requireClient();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session && sessionData.session.user;
    if (!user || !(await isAdmin(user.id))) {
      throw new Error("Sesi Admin tidak valid. Masuk kembali menggunakan akun Admin Supabase.");
    }

    const { error } = await client.from("dashboard_state").upsert({
      id: STATE_ROW_ID,
      master_file_path: masterFilePath,
      payment_file_path: paymentFilePath,
      payload: snapshotPayload(),
      updated_at: new Date().toISOString(),
      updated_by: user.id
    }, { onConflict: "id" });
    if (error) throw error;
    showStatus("Perubahan dashboard tersimpan ke Supabase.", false);
  }

  window.ts2ScheduleDashboardSave = function () {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      persistSnapshot().catch((error) => {
        console.error("Gagal menyimpan dashboard ke Supabase:", error);
        showStatus("Gagal menyimpan ke Supabase: " + error.message, true);
      });
    }, 500);
  };

  window.ts2SupabaseSignIn = async function (email, password) {
    const client = requireClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: "Email atau password salah, atau akun Supabase belum aktif." };
    try {
      if (!(await isAdmin(data.user.id))) {
        await client.auth.signOut();
        return { ok: false, message: "Akun ini belum diberi hak Admin." };
      }
      return { ok: true };
    } catch (checkError) {
      console.error("Gagal memeriksa hak Admin Supabase:", checkError);
      await client.auth.signOut();
      return { ok: false, message: "Hak Admin belum dapat diverifikasi. Periksa setup Supabase." };
    }
  };

  window.ts2SupabaseSignOut = async function () {
    const client = requireClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;
  };

  async function downloadWorkbook(path) {
    const { data, error } = await requireClient().storage.from(BUCKET).download(path);
    if (error) throw error;
    const bytes = new Uint8Array(await data.arrayBuffer());
    return XLSX.read(fixZip64Local(bytes), { type: "array" });
  }

  function applyMasterWorkbook(wb, fileName) {
    try {
      payTryWb(wb, fileName, true);
    } catch (error) {
      console.warn("Sheet payment di workbook master tidak dimuat:", error);
    }
    const parsed = parseWorkbook(wb, fileName);
    state.rawFull = parsed;
    state.selectedArea = "";
    state.selectedChains = [];
    state.raw = parsed;
    state.activeMonthKey = parsed.defaultMonthKey;
    const range = initialDateRangeForMonth(parsed, parsed.defaultMonthKey);
    state.dateFrom = range.from;
    state.dateTo = range.to;
    state.periodMode = "month";
    state.targets = (parsed.targetsByMonth && parsed.defaultMonthKey && parsed.targetsByMonth[parsed.defaultMonthKey]) || parsed.targets;
    state.storeFilter = "";
    state.selectedStore = "";
    state.salesStoreFilter = "";
    state.locked = !state.adminAuthenticated;
    state.editing = false;
  }

  function applySavedPayload(payload) {
    if (!payload || typeof payload !== "object") return;
    if (payload.theme === "dark" || payload.theme === "soft" || payload.theme === "reference") state.theme = payload.theme;
    if (payload.activeMonthKey && state.rawFull &&
        state.rawFull.monthKeysList.some((item) => item.key === payload.activeMonthKey)) {
      state.activeMonthKey = payload.activeMonthKey;
      const range = initialDateRangeForMonth(state.rawFull, payload.activeMonthKey);
      state.dateFrom = range.from;
      state.dateTo = range.to;
    }
    if (payload.targets && typeof payload.targets === "object") state.targets = payload.targets;
    if (Array.isArray(payload.promos)) state.promos = payload.promos;
    if (Number.isFinite(Number(payload.promoSpeed))) state.promoSpeed = Number(payload.promoSpeed);
    if (Array.isArray(payload.promoImages)) state.promoImages = payload.promoImages;
    if (payload.displaySettings && typeof payload.displaySettings === "object") {
      state.displaySettings = Object.assign({}, state.displaySettings, payload.displaySettings);
    }
    applyThemeToBody();
  }

  async function loadSharedState() {
    const client = requireClient();
    const { data, error } = await client
      .from("dashboard_state")
      .select("master_file_path,payment_file_path,payload,updated_at")
      .eq("id", STATE_ROW_ID)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      lastSharedUpdatedAt = null;
      return;
    }

    lastSharedUpdatedAt = data.updated_at || null;
    masterFilePath = data.master_file_path;
    paymentFilePath = data.payment_file_path;
    if (masterFilePath) {
      const workbook = await downloadWorkbook(masterFilePath);
      applyMasterWorkbook(workbook, masterFilePath);
    }
    if (paymentFilePath && !payS.fromMaster) {
      const workbook = await downloadWorkbook(paymentFilePath);
      if (!payTryWb(workbook, paymentFilePath)) {
        throw new Error("File payment tersimpan, tetapi kolom payment yang diperlukan tidak ditemukan.");
      }
    }
    const hasSharedTheme = data.payload &&
      (data.payload.theme === "dark" || data.payload.theme === "soft" || data.payload.theme === "reference");
    applySavedPayload(data.payload);
    render();
    startPromoBannerRotation();
    if (state.adminAuthenticated && !hasSharedTheme) {
      window.ts2ScheduleDashboardSave();
    }
  }

  async function refreshPublicState() {
    if (state.adminAuthenticated || document.visibilityState === "hidden") return;
    const client = requireClient();
    const { data: version, error: versionError } = await client
      .from("dashboard_state")
      .select("updated_at")
      .eq("id", STATE_ROW_ID)
      .maybeSingle();
    if (versionError) throw versionError;
    if (!version || version.updated_at === lastSharedUpdatedAt) return;

    const { data, error } = await client
      .from("dashboard_state")
      .select("payload,updated_at")
      .eq("id", STATE_ROW_ID)
      .maybeSingle();
    if (error) throw error;
    if (!data || data.updated_at === lastSharedUpdatedAt) return;

    applySavedPayload(data.payload);
    lastSharedUpdatedAt = data.updated_at || null;
    render();
    startPromoBannerRotation();
    startPromoRotation();
    showStatus("Promo diperbarui otomatis.", false);
  }

  function startPublicStateRefresh() {
    if (publicRefreshTimer) return;
    publicRefreshTimer = window.setInterval(async () => {
      try {
        await refreshPublicState();
        if (publicRefreshError) {
          publicRefreshError = "";
          showStatus("Pembaruan promo kembali tersambung.", false);
        }
      } catch (error) {
        const message = error.message || String(error);
        if (message !== publicRefreshError) {
          publicRefreshError = message;
          console.error("Gagal memperbarui promo dari Supabase:", error);
          showStatus("Gagal memperbarui promo dari Supabase: " + message, true);
        }
      }
    }, 5000);
  }

  window.ts2UploadMasterFile = async function (file) {
    const client = requireClient();
    const user = (await client.auth.getSession()).data.session?.user;
    if (!user || !(await isAdmin(user.id))) throw new Error("Login Admin Supabase diperlukan untuk mengunggah master data.");

    const path = "master/master.xlsx";
    const { error } = await client.storage.from(BUCKET).upload(path, file, {
      upsert: true,
      contentType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    if (error) throw error;
    masterFilePath = path;
    const stalePaymentPath = payS.fromMaster ? paymentFilePath : null;
    if (payS.fromMaster) paymentFilePath = null;
    await persistSnapshot();
    if (stalePaymentPath) {
      const { error: removeError } = await client.storage.from(BUCKET).remove([stalePaymentPath]);
      if (removeError) {
        console.error("Gagal menghapus file payment lama:", removeError);
        showStatus("Master data tersimpan, tetapi file payment lama gagal dihapus: " + removeError.message, true);
      }
    }
  };

  window.ts2UploadPaymentFile = async function (file) {
    const client = requireClient();
    const user = (await client.auth.getSession()).data.session?.user;
    if (!user || !(await isAdmin(user.id))) throw new Error("Login Admin Supabase diperlukan untuk mengunggah payment.");

    const path = "payment/payment.xlsx";
    const { error } = await client.storage.from(BUCKET).upload(path, file, {
      upsert: true,
      contentType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    if (error) throw error;
    paymentFilePath = path;
    await persistSnapshot();
  };

  window.ts2ClearMasterFile = async function () {
    try {
      const client = requireClient();
      if (masterFilePath) {
        const { error } = await client.storage.from(BUCKET).remove([masterFilePath]);
        if (error) throw error;
      }
      masterFilePath = null;
      await persistSnapshot();
    } catch (error) {
      console.error("Gagal menghapus master data dari Supabase:", error);
      showStatus("Gagal menghapus master data di Supabase: " + error.message, true);
    }
  };

  async function initialize() {
    if (!configured()) {
      showStatus("Supabase belum dikonfigurasi. Dashboard online belum tersambung ke penyimpanan bersama.", true);
      return;
    }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      showStatus("Library Supabase gagal dimuat. Periksa koneksi internet atau CDN.", true);
      return;
    }

    supabaseClient = window.supabase.createClient(CONFIG.url, CONFIG.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;
      if (data.session && !(await isAdmin(data.session.user.id))) {
        const { error: signOutError } = await supabaseClient.auth.signOut();
        if (signOutError) throw signOutError;
      } else if (data.session) {
        state.adminAuthenticated = true;
        state.locked = false;
      }
      await loadSharedState();
      startPublicStateRefresh();
      showStatus("Dashboard tersambung ke Supabase. Data dashboard dapat dibaca publik.", false);
    } catch (error) {
      console.error("Gagal memuat data Supabase:", error);
      showStatus("Gagal memuat data Supabase: " + error.message, true);
    }
  }

  window.addEventListener("load", initialize, { once: true });
})();
