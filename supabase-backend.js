(function () {
  "use strict";

  const CONFIG = window.TS2_SUPABASE_CONFIG || {};
  const BUCKET = "dashboard-files";
  const STATE_ROW_ID = 1;
  let supabaseClient = null;
  let masterFilePath = null;
  let paymentFilePath = null;
  let masterFileVersion = null;
  let paymentFileVersion = null;
  let saveTimer = null;
  let publicRefreshTimer = null;
  let lastSharedUpdatedAt = null;
  let publicRefreshError = "";

  function fixZip64Local(u8) {
    try {
      var n = u8.length, dv = new DataView(u8.buffer, u8.byteOffset, n), e = -1, i;
      for (i = n - 22; i >= Math.max(0, n - 65557); i--) {
        if (dv.getUint32(i, true) === 0x06054b50) {
          e = i;
          break;
        }
      }
      if (e < 0)
        return u8;
      var cnt = dv.getUint16(e + 10, true)
        , off = dv.getUint32(e + 16, true);
      if (off === 0xFFFFFFFF || cnt === 0xFFFF)
        return u8;
      var p = off
        , fixed = 0;
      for (var k = 0; k < cnt && p + 46 <= n && dv.getUint32(p, true) === 0x02014b50; k++) {
        var csz = dv.getUint32(p + 20, true)
          , usz = dv.getUint32(p + 24, true);
        var nl = dv.getUint16(p + 28, true)
          , el = dv.getUint16(p + 30, true)
          , cl = dv.getUint16(p + 32, true);
        var lho = dv.getUint32(p + 42, true);
        if (csz === 0xFFFFFFFF || usz === 0xFFFFFFFF || lho === 0xFFFFFFFF) {
          var q = p + 46 + nl
            , qe = q + el;
          while (q + 4 <= qe) {
            var id = dv.getUint16(q, true)
              , sz = dv.getUint16(q + 2, true)
              , r = q + 4;
            if (id === 0x0001) {
              if (usz === 0xFFFFFFFF) {
                usz = dv.getUint32(r, true) + dv.getUint32(r + 4, true) * 4294967296;
                r += 8;
              }
              if (csz === 0xFFFFFFFF) {
                csz = dv.getUint32(r, true) + dv.getUint32(r + 4, true) * 4294967296;
                r += 8;
              }
              if (lho === 0xFFFFFFFF) {
                lho = dv.getUint32(r, true) + dv.getUint32(r + 4, true) * 4294967296;
              }
              break;
            }
            q += 4 + sz;
          }
        }
        if (lho + 30 <= n && dv.getUint32(lho, true) === 0x04034b50 && csz < 0xFFFFFFFF && usz < 0xFFFFFFFF) {
          if (dv.getUint32(lho + 18, true) === 0xFFFFFFFF || dv.getUint32(lho + 22, true) === 0xFFFFFFFF) {
            dv.setUint32(lho + 18, csz, true);
            dv.setUint32(lho + 22, usz, true);
            fixed++;
          }
        }
        p += 46 + nl + el + cl;
      }
    } catch (err) {}
    return u8;
  }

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
      activeMonthKey: window.state.activeMonthKey,
      masterFileVersion,
      paymentFileVersion,
      theme: window.state.theme,
      targets: window.state.targets,
      promos: window.state.promos,
      promoSpeed: window.state.promoSpeed,
      promoImages: window.state.promoImages,
      displaySettings: window.state.displaySettings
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

  async function downloadWorkbook(path, version) {
    const { data } = requireClient().storage.from(BUCKET).getPublicUrl(path);
    const url = new URL(data.publicUrl);
    url.searchParams.set("v", version || String(Date.now()));
    const response = await fetch(url.toString(), { cache: "force-cache" });
    if (!response.ok) {
      throw new Error("Gagal mengunduh file dari Supabase (HTTP " + response.status + ").");
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return XLSX.read(fixZip64Local(bytes), {
      type: "array",
      dense: true,
      cellFormula: false,
      cellStyles: false,
      cellNF: false,
      cellText: false,
      bookVBA: false
    });
  }

  function applyMasterWorkbook(wb, fileName) {
    try {
      window.payTryWb(wb, fileName, true);
    } catch (error) {
      console.warn("Sheet payment di workbook master tidak dimuat:", error);
    }
    const parsed = window.parseWorkbook(wb, fileName);
    window.state.rawFull = parsed;
    window.state.selectedArea = "";
    window.state.selectedChains = [];
    window.state.raw = parsed;
    window.state.activeMonthKey = parsed.defaultMonthKey;
    const range = window.initialDateRangeForMonth(parsed, parsed.defaultMonthKey);
    window.state.dateFrom = range.from;
    window.state.dateTo = range.to;
    window.state.periodMode = "month";
    window.state.targets = (parsed.targetsByMonth && parsed.defaultMonthKey && parsed.targetsByMonth[parsed.defaultMonthKey]) || parsed.targets;
    window.state.storeFilter = "";
    window.state.selectedStore = "";
    window.state.salesStoreFilter = "";
    window.state.locked = !window.state.adminAuthenticated;
    window.state.editing = false;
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

    masterFilePath = data.master_file_path;
    paymentFilePath = data.payment_file_path;
    masterFileVersion = (data.payload && data.payload.masterFileVersion) || data.updated_at || null;
    paymentFileVersion = (data.payload && data.payload.paymentFileVersion) || data.updated_at || null;
    if (masterFilePath) {
      const workbook = await downloadWorkbook(masterFilePath, masterFileVersion);
      applyMasterWorkbook(workbook, masterFilePath);
    }
    if (paymentFilePath && !payS.fromMaster) {
      const workbook = await downloadWorkbook(paymentFilePath, paymentFileVersion);
      if (!window.payTryWb(workbook, paymentFilePath)) {
        throw new Error("File payment tersimpan, tetapi kolom payment yang diperlukan tidak ditemukan.");
      }
    }
    const hasSharedTheme = data.payload &&
      (data.payload.theme === "dark" || data.payload.theme === "soft" || data.payload.theme === "reference");
    applySavedPayload(data.payload);
    window.render();
    lastSharedUpdatedAt = data.updated_at || null;
    window.startPromoBannerRotation();
    if (window.state.adminAuthenticated && !hasSharedTheme) {
      window.ts2ScheduleDashboardSave();
    }
  }

  async function refreshPublicState() {
    if (state.adminAuthenticated || document.visibilityState === "hidden") return;
    const client = requireClient();
    const { data, error } = await client
      .from("dashboard_state")
      .select("master_file_path,payment_file_path,payload,updated_at")
      .eq("id", STATE_ROW_ID)
      .maybeSingle();
    if (error) throw error;
    if (!data || data.updated_at === lastSharedUpdatedAt) return;

    const payload = data.payload || {};
    const nextMasterFileVersion = payload.masterFileVersion || data.updated_at || null;
    const masterFileChanged = data.master_file_path !== masterFilePath ||
      nextMasterFileVersion !== masterFileVersion;
    if (masterFileChanged) {
      if (data.master_file_path) {
        const workbook = await downloadWorkbook(data.master_file_path, nextMasterFileVersion);
        applyMasterWorkbook(workbook, data.master_file_path);
      } else if (masterFilePath) {
        window.state.raw = window.BAKED_RAW;
        window.state.rawFull = window.BAKED_RAW;
        window.state.selectedArea = "";
        window.state.selectedChains = [];
        window.state.activeMonthKey = window.BAKED_ACTIVE_MONTH;
        window.state.dateFrom = window.BAKED_RANGE.from;
        window.state.dateTo = window.BAKED_RANGE.to;
        window.state.storeFilter = "";
        window.state.selectedStore = "";
        window.state.salesStoreFilter = "";
      }
      masterFilePath = data.master_file_path;
      masterFileVersion = nextMasterFileVersion;
    }

    const nextPaymentFileVersion = payload.paymentFileVersion || data.updated_at || null;
    const paymentFileChanged = data.payment_file_path !== paymentFilePath ||
      nextPaymentFileVersion !== paymentFileVersion;
    if (paymentFileChanged) {
      if (data.payment_file_path && !payS.fromMaster) {
        const workbook = await downloadWorkbook(data.payment_file_path, nextPaymentFileVersion);
        if (!payTryWb(workbook, data.payment_file_path)) {
          throw new Error("File payment tersimpan, tetapi kolom payment yang diperlukan tidak ditemukan.");
        }
      }
      paymentFilePath = data.payment_file_path;
      paymentFileVersion = nextPaymentFileVersion;
    }

    applySavedPayload(payload);
    lastSharedUpdatedAt = data.updated_at || null;
    window.render();
    window.startPromoBannerRotation();
    window.startPromoRotation();
    showStatus("Data dashboard diperbarui otomatis.", false);
  }

  function startPublicStateRefresh() {
    if (publicRefreshTimer) return;
    publicRefreshTimer = window.setInterval(async () => {
      try {
        await refreshPublicState();
        if (publicRefreshError) {
          publicRefreshError = "";
          showStatus("Pembaruan dashboard kembali tersambung.", false);
        }
      } catch (error) {
        const message = error.message || String(error);
        if (message !== publicRefreshError) {
          publicRefreshError = message;
          console.error("Gagal memperbarui dashboard dari Supabase:", error);
          showStatus("Gagal memperbarui dashboard dari Supabase: " + message, true);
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
      cacheControl: "0",
      contentType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    if (error) throw error;
    masterFilePath = path;
    masterFileVersion = new Date().toISOString();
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
      cacheControl: "0",
      contentType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    if (error) throw error;
    paymentFilePath = path;
    paymentFileVersion = new Date().toISOString();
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
      masterFileVersion = new Date().toISOString();
      await persistSnapshot();
    } catch (error) {
      console.error("Gagal menghapus master data dari Supabase:", error);
      showStatus("Gagal menghapus master data di Supabase: " + error.message, true);
    }
  };

  async function initialize() {
    try {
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

      if (typeof window.ts2FinishInitialLoading === "function") {
        window.ts2FinishInitialLoading();
      }
      showStatus("Menghubungkan ke Supabase. Data dashboard shared sedang dimuat...", false);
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
    } finally {
      if (typeof window.ts2FinishInitialLoading === "function") {
        window.ts2FinishInitialLoading();
      }
    }
  }

  window.addEventListener("load", initialize, { once: true });
})();
