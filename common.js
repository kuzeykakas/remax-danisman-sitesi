/* Tüm sayfalarda ortak: dil, tema, menü, belirme efektleri, çerez tercihi, harita, alt bilgi. */
(function () {
  const C = window.SITE_CONFIG, T = window.I18N;
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, "");
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const listeners = [];

  const S = window.Site = {
    C, BASE, $, $$, reduce, store, lang: "tr",
    t: (k) => (T[S.lang] && T[S.lang][k]) || T.tr[k] || k,
    has: (k) => !!((T[S.lang] && T[S.lang][k]) || T.tr[k]),
    pick: (v) => (v && typeof v === "object" ? v[S.lang] || v.tr || "" : v || ""),
    nf: () => new Intl.NumberFormat(S.lang === "tr" ? "tr-TR" : "en-US"),
    esc: (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
    ic: (n, cls) => '<svg class="ic ' + (cls || "") + '" aria-hidden="true"><use href="' + BASE + "icons.svg#i-" + n + '"/></svg>',
    wa: (msg) => "https://wa.me/" + C.PHONE.replace("+", "") + "?text=" + encodeURIComponent(msg),
    onLang: (fn) => listeners.push(fn),
    json: async (file) => { const r = await fetch(BASE + file + "?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw new Error(r.status); return r.json(); },
    // Sayfa açık kaldığı sürece veriyi belirli aralıklarla tazeler (sekme arka plandaysa beklemez)
    poll: (fn, minutes) => setInterval(() => { if (!document.hidden) fn(); }, minutes * 60000),
    // RE/MAX'ten gelen Türkçe kategori/işlem adlarını seçili dile çevirir; sözlükte yoksa olduğu gibi bırakır
    term: (prefix, v) => (S.lang === "tr" ? v : S.has(prefix + v) ? S.t(prefix + v) : v)
  };

  /* ---------- dil ---------- */
  function initialLang() {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "tr" || q === "en") return q;
    const s = store.get("lang");
    if (s === "tr" || s === "en") return s;
    return (navigator.language || "tr").toLowerCase().startsWith("tr") ? "tr" : "en";
  }
  function applyLang(l) {
    S.lang = l;
    store.set("lang", l);
    document.documentElement.lang = l;
    if (document.body.dataset.page === "home") {
      document.title = S.t("meta.title");
      const md = $('meta[name="description"]'); if (md) md.setAttribute("content", S.t("meta.desc"));
    }
    // Çevirisi olmayan anahtarda HTML'deki metin korunur (eski önbellekli dosyada anahtar adı görünmesin)
    $$("[data-i18n]").forEach((el) => { if (S.has(el.dataset.i18n)) el.textContent = S.t(el.dataset.i18n); });
    $$("[data-i18n-html]").forEach((el) => { if (S.has(el.dataset.i18nHtml)) el.innerHTML = S.t(el.dataset.i18nHtml); });
    $$("[data-i18n-aria]").forEach((el) => { if (S.has(el.dataset.i18nAria)) el.setAttribute("aria-label", S.t(el.dataset.i18nAria)); });
    $$("[data-op]").forEach((el) => { el.textContent = S.t(el.dataset.op === "rent" ? "ls.rentBadge" : "ls.saleBadge"); });
    $$("[data-cat]").forEach((el) => { el.textContent = S.term("cat.", el.dataset.cat); });
    $$("[data-lang]").forEach((b) => { const on = b.dataset.lang === l; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    const f = $("#mapframe");
    if (f) { const v = f.getAttribute("src"), u = v && v.replace(/hl=\w+/, "hl=" + l); if (u && u !== v) f.setAttribute("src", u); }
    renderLicense();
    listeners.forEach((fn) => fn(l));
  }
  function switchLang(l) {
    if (l === S.lang) return;
    if (reduce) return applyLang(l);
    document.body.classList.add("swap");
    setTimeout(() => { applyLang(l); requestAnimationFrame(() => document.body.classList.remove("swap")); }, 230);
  }

  /* ---------- tema ---------- */
  function setTheme(th, save) {
    document.documentElement.dataset.theme = th;
    if (save) store.set("theme", th);
    const b = $("#theme-btn");
    if (b) { b.setAttribute("aria-pressed", String(th === "dark")); b.setAttribute("aria-label", S.t(th === "dark" ? "theme.light" : "theme.dark")); }
  }
  function initTheme() {
    const saved = store.get("theme");
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setTheme(saved || (mq.matches ? "dark" : "light"), false);
    if (!saved && mq.addEventListener) mq.addEventListener("change", (e) => { if (!store.get("theme")) setTheme(e.matches ? "dark" : "light", false); });
    const b = $("#theme-btn");
    if (b) b.addEventListener("click", () => {
      const root = document.documentElement;
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      // Eski tarayıcı veya "hareketi azalt" açıksa anında geç
      if (!document.startViewTransition || reduce) return setTheme(next, true);
      // Sayfanın tek bir görüntüsü üzerinden butondan dairesel açılma: her elemanı ayrı ayrı
      // canlandırmak yerine tarayıcı iki görüntüyü GPU'da birleştirir, takılma olmaz.
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add("no-tr");
      const vt = document.startViewTransition(() => setTheme(next, true));
      vt.ready.then(() => root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 600, easing: "cubic-bezier(.22,.8,.2,1)", pseudoElement: "::view-transition-new(root)" }
      )).catch(() => {});
      vt.finished.finally(() => root.classList.remove("no-tr"));
    });
  }

  /* ---------- menü, kaydırma, belirme ---------- */
  function initChrome() {
    const hdr = $("#hdr"), sheet = $("#sheet"), burger = $("#burger");
    if (sheet && burger) {
      const setSheet = (open) => {
        sheet.classList.toggle("open", open);
        sheet.setAttribute("aria-hidden", String(!open));
        sheet.inert = !open;
        burger.setAttribute("aria-expanded", String(open));
        burger.querySelector("use").setAttribute("href", BASE + "icons.svg#i-" + (open ? "close" : "menu"));
        document.body.style.overflow = open ? "hidden" : "";
        if (open) { const a = $("a", sheet); a && a.focus(); }
      };
      sheet.inert = true;
      burger.addEventListener("click", () => setSheet(!sheet.classList.contains("open")));
      sheet.addEventListener("click", (e) => { if (e.target.closest("a")) setSheet(false); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sheet.classList.contains("open")) { setSheet(false); burger.focus(); } });
    }
    let ticking = false;
    const onScroll = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (hdr) hdr.classList.toggle("scrolled", y > 24);
        const frame = $("#frame");
        if (!reduce && frame && y < 900) frame.style.setProperty("--py", Math.min(y * 0.05, 36) + "px");
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    S.reveal = (root) => $$(".rv:not(.in)", root).forEach((el) => io.observe(el));
    S.reveal();

    const links = new Map($$(".nav a").map((a) => [a.getAttribute("href").replace(/^.*#/, ""), a]));
    if (links.size) {
      const spy = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => { a.classList.remove("on"); a.removeAttribute("aria-current"); });
        const a = links.get(e.target.id); if (a) { a.classList.add("on"); a.setAttribute("aria-current", "true"); }
      }), { rootMargin: "-45% 0px -50% 0px" });
      links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
    }
    $$("[data-lang]").forEach((b) => b.addEventListener("click", () => switchLang(b.dataset.lang)));
    const y = $("#y"); if (y) y.textContent = new Date().getFullYear();
  }

  /* ---------- yetki belgesi (profile.json'dan) ---------- */
  let profile = null;
  function renderLicense() {
    const el = $("#lic"); if (!el) return;
    const no = (profile && profile.licenseNo) || C.LICENSE_NO, firm = (profile && profile.licenseName) || C.LICENSE_NAME;
    el.textContent = no ? S.t("ft.license") + ": " + no + (firm ? " · " + S.t("ft.company") + ": " + firm : "") : "";
  }
  S.profile = () => profile;
  S.loadProfile = async () => { try { profile = await S.json("profile.json"); renderLicense(); } catch (e) {} return profile; };

  /* ---------- çerez bilgilendirmesi ---------- */
  // Site kendi çerezini kullanmaz; dil/tema tercihi tarayıcıda saklanır. İletişim bölümündeki
  // Google Haritalar çerez kullanabileceği için ziyaretçiye bir kez bilgi verilir.
  function showBanner() {
    let b = $("#consent");
    if (!b) {
      b = document.createElement("div");
      b.id = "consent"; b.className = "consent"; b.setAttribute("role", "dialog"); b.setAttribute("aria-live", "polite");
      b.innerHTML = '<p><span data-i18n="cons.text"></span> <a href="' + BASE + 'kvkk.html" data-i18n="cons.more"></a></p>' +
        '<div class="cbtns"><button class="btn btn-dark btn-sm" data-c="ok" data-i18n="cons.ok"></button></div>';
      document.body.appendChild(b);
      $$("[data-i18n]", b).forEach((el) => { el.textContent = S.t(el.dataset.i18n); });
      b.addEventListener("click", (e) => { if (!e.target.closest("[data-c]")) return; store.set("consent", "seen"); b.classList.remove("show"); });
    }
    requestAnimationFrame(() => b.classList.add("show"));
  }
  function initConsent() {
    if (!store.get("consent")) setTimeout(showBanner, 1200);
    $$("[data-consent-open]").forEach((x) => x.addEventListener("click", showBanner));
    S.onLang(() => { const b = $("#consent"); if (b) $$("[data-i18n]", b).forEach((el) => { el.textContent = S.t(el.dataset.i18n); }); });
  }

  /* ---------- başlat ---------- */
  S.ready = new Promise((resolve) => {
    document.addEventListener("DOMContentLoaded", () => {
      initTheme(); initChrome(); initConsent();
      applyLang(initialLang());
      S.loadProfile();
      resolve();
    });
  });
})();
