/* Ana sayfa: ilanlar, yorumlar, sertifikalar, kartvizit. Ortak işler common.js'te (window.Site). */
(function () {
  const S = window.Site, C = S.C, $ = S.$, $$ = S.$$, esc = S.esc, ic = S.ic, t = S.t;
  let filter = "all", qrMode = "site";
  let reviews = (window.REVIEWS || []).slice(), rating = null;
  const sig = {}; // veri değişmediyse yeniden çizmemek için

  /* ---------- ilanlar ---------- */
  function fmtPrice(l) { return S.nf().format(l.price) + " " + (l.currency || "₺") + (l.type === "rent" ? " " + t("ls.perMonth") : ""); }
  function renderListings() {
    const all = window.LISTINGS || [];
    $$("#ls-tabs button").forEach((b) => { const on = b.dataset.f === filter; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    const list = all.filter((l) => filter === "all" || l.type === filter);
    const grid = $("#ls-grid");
    if (!list.length) { grid.innerHTML = '<p class="empty">' + esc(t("ls.empty")) + "</p>"; return; }
    grid.innerHTML = list.map((l, i) => {
      const title = S.pick(l.title);
      const local = l.url && !/^https?:/.test(l.url);
      const href = l.url || S.wa(t("ls.msg") + title);
      const img = l.img ? '<img src="' + esc(l.img) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="640" height="480">' : "";
      const cat = l.category ? '<span class="cat">' + esc(S.term("cat.", l.category)) + "</span>" : "";
      return '<a class="lcard" href="' + esc(href) + '"' + (local ? "" : ' target="_blank" rel="noopener"') + ' style="--d:' + (i * 0.07).toFixed(2) + 's" aria-label="' + esc(title + ", " + fmtPrice(l)) + '">' +
        '<div class="lmedia"><div class="ph">' + ic("home") + "</div>" + img +
        '<span class="badge ' + (l.type === "rent" ? "rent" : "sale") + '">' + esc(t(l.type === "rent" ? "ls.rentBadge" : "ls.saleBadge")) + "</span>" +
        (l.demo ? '<span class="badge demo">' + esc(t("ls.demo")) + "</span>" : "") +
        '<div class="lprice">' + esc(fmtPrice(l)) + "</div></div>" +
        '<div class="lbody">' + cat + "<h3>" + esc(title) + '</h3><div class="loc">' + ic("pin") + "<span>" + esc(S.pick(l.district)) + "</span></div>" +
        '<div class="chips">' + (l.rooms ? "<span>" + ic("bed") + esc(l.rooms) + "</span>" : "") +
        (l.area ? "<span>" + ic("area") + esc(S.nf().format(l.area)) + " m²</span>" : "") + "</div>" +
        '<div class="more"><span>' + esc(t(l.url ? "ls.view" : "ls.detail")) + "</span>" + ic(local ? "arrow" : "up") + "</div></div></a>";
    }).join("");
    $$("#ls-grid img").forEach((im) => {
      if (im.complete && im.naturalWidth) im.classList.add("ok");
      else { im.addEventListener("load", () => im.classList.add("ok")); im.addEventListener("error", () => im.remove()); }
    });
  }
  function updateCount() {
    const real = (window.LISTINGS || []).filter((l) => !l.demo).length;
    $("#chip-count").hidden = !real;
    $("#count-n").textContent = real;
  }
  async function loadListings() {
    try {
      const d = await S.json("listings.json");
      const s = JSON.stringify(d.listings);
      if (Array.isArray(d.listings) && s !== sig.l) { sig.l = s; window.LISTINGS = d.listings; renderListings(); }
    } catch (e) { if (!sig.l) { sig.l = "fallback"; renderListings(); } }
    updateCount();
  }

  /* ---------- yorumlar ---------- */
  const starRow = (n) => '<div class="stars" role="img" aria-label="' + esc(n) + ' / 5">' + [1, 2, 3, 4, 5].map((i) => ic("star", "fill" + (i > Math.round(n) ? " off" : ""))).join("") + "</div>";
  function fmtDate(iso) {
    const d = new Date(iso + "T12:00:00");
    return isNaN(d) ? iso : d.toLocaleDateString(S.lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  }
  function renderReviews() {
    const track = $("#rv-track");
    if (!reviews.length) {
      track.innerHTML = '<div class="rcard empty-r"><div class="gmark">' + ic("star", "fill") + "</div><h3>" + esc(t("rv.emptyT")) + "</h3><p>" + esc(t("rv.emptyD")) + "</p></div>";
    } else {
      track.innerHTML = reviews.map((r, i) => {
        const av = r.photo ? '<img src="' + esc(r.photo) + '" alt="" referrerpolicy="no-referrer">' : esc((r.name || "?").trim().charAt(0).toLocaleUpperCase("tr"));
        const when = r.date ? fmtDate(r.date) : S.pick(r.time);
        const tags = S.lang === "tr" && r.tags && r.tags.length ? '<div class="rtags">' + r.tags.map((x) => "<span>" + esc(x) + "</span>").join("") + "</div>" : "";
        return '<article class="rcard" aria-roledescription="slide" aria-label="' + (i + 1) + " / " + reviews.length + '"><div class="rtop"><div class="av" aria-hidden="true">' + av + '</div><div class="who"><b>' + esc(r.name || t("rv.anon")) + "</b><small>" + esc(when) +
          '</small></div><span class="src ' + (r.source === "google" ? "g" : "") + '">' + (r.source === "google" ? "G" : "RE/MAX") + "</span></div>" +
          starRow(r.rating || 5) + "<p>" + esc(S.pick(r.text)) + "</p>" + tags + "</article>";
      }).join("");
    }
    $("#rv-sum").innerHTML = rating ? "<b>" + S.nf().format(Math.round(rating.value * 10) / 10) + "</b>" + starRow(rating.value) +
      "<span>" + (rating.count ? rating.count + " " : "") + esc(t(rating.source === "google" ? "rv.rating" : "rv.ratingRemax")) + "</span>" : "";
    updateArrows();
  }
  function updateArrows() {
    const tr = $("#rv-track"), over = tr.scrollWidth > tr.clientWidth + 4;
    $(".arrows").style.visibility = over ? "visible" : "hidden";
  }
  function initCarousel() {
    const tr = $("#rv-track");
    const step = () => Math.max(280, (tr.querySelector(".rcard") || { offsetWidth: 320 }).offsetWidth + 18);
    const go = (dir) => tr.scrollBy({ left: dir * step(), behavior: S.reduce ? "auto" : "smooth" });
    $("#rv-prev").addEventListener("click", () => go(-1));
    $("#rv-next").addEventListener("click", () => go(1));
    tr.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } });
    let paused = false;
    ["mouseenter", "touchstart", "focusin"].forEach((e) => tr.addEventListener(e, () => (paused = true), { passive: true }));
    ["mouseleave", "focusout"].forEach((e) => tr.addEventListener(e, () => (paused = false)));
    window.addEventListener("resize", updateArrows);
    if (S.reduce) return;
    setInterval(() => {
      if (paused || document.hidden || tr.scrollWidth <= tr.clientWidth + 4) return;
      const end = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 8;
      tr.scrollTo({ left: end ? 0 : tr.scrollLeft + step(), behavior: "smooth" });
    }, 5500);
  }
  // reviews.json: scripts/sync-listings.mjs ile RE/MAX danışman sayfasından güncellenir.
  // Google Places API ayarlıysa Google yorumları onun yerine kullanılır.
  async function loadReviews() {
    if (C.GOOGLE.PLACE_ID && C.GOOGLE.API_KEY) return loadGoogleReviews();
    try {
      const d = await S.json("reviews.json");
      const s = JSON.stringify(d.reviews);
      if (Array.isArray(d.reviews) && d.reviews.length && s !== sig.r) {
        sig.r = s; reviews = d.reviews; rating = { value: d.avg, count: d.count, source: "remax" }; renderReviews();
      }
    } catch (e) {}
  }
  async function loadGoogleReviews() {
    try {
      const res = await fetch("https://places.googleapis.com/v1/places/" + encodeURIComponent(C.GOOGLE.PLACE_ID) + "?languageCode=" + S.lang, {
        headers: { "X-Goog-Api-Key": C.GOOGLE.API_KEY, "X-Goog-FieldMask": "rating,userRatingCount,reviews" }
      });
      if (!res.ok) throw new Error(res.status);
      const d = await res.json();
      if (d.rating) rating = { value: d.rating, count: d.userRatingCount, source: "google" };
      if (Array.isArray(d.reviews) && d.reviews.length) {
        reviews = d.reviews.map((r) => ({
          name: r.authorAttribution && r.authorAttribution.displayName, photo: r.authorAttribution && r.authorAttribution.photoUri,
          rating: r.rating, text: (r.text && r.text.text) || (r.originalText && r.originalText.text) || "",
          time: r.relativePublishTimeDescription, source: "google"
        })).filter((r) => r.text);
      }
      renderReviews();
    } catch (e) { console.warn("Google yorumları alınamadı:", e); }
  }

  /* ---------- sertifikalar ve uzmanlık (profile.json) ---------- */
  function renderProfile() {
    const p = S.profile(); if (!p) return;
    const certs = p.certificates || [];
    const box = $("#certs");
    if (certs.length) {
      box.hidden = false;
      $("#cert-list").innerHTML = certs.map((c) =>
        '<article class="cert"><div class="clogo"><img src="' + esc(c.logo) + '" alt="' + esc(t("cert.logo")) + '" loading="lazy" referrerpolicy="no-referrer"></div>' +
        '<div><span class="cyear">' + esc(c.year) + "</span><p>" + esc(c.text) + "</p></div></article>").join("");
    }
    const groups = [["exp.areas", "pin", p.areas, null], ["exp.prof", "briefcase", p.professions, "prof."], ["exp.lang", "globe", p.languages, "langn."]]
      .filter((g) => g[2] && g[2].length);
    $("#expertise").innerHTML = groups.map(([k, icon, vals, pre]) =>
      '<div class="xgroup"><div class="xhead">' + ic(icon) + "<span>" + esc(t(k)) + '</span></div><div class="xchips">' +
      vals.map((v) => "<span>" + esc(pre ? S.term(pre, v) : v) + "</span>").join("") + "</div></div>").join("");
  }

  /* ---------- QR kartvizit ---------- */
  function siteUrl() { return C.SITE_URL || (location.protocol.indexOf("http") === 0 ? location.origin + location.pathname : location.href); }
  function vcard() {
    const [first, ...rest] = C.NAME.split(" "), last = rest.join(" ");
    const L = ["BEGIN:VCARD", "VERSION:3.0", "N:" + last + ";" + first + ";;;", "FN:" + C.NAME, "ORG:" + C.ORG, "TITLE:" + S.pick(C.TITLE), "TEL;TYPE=CELL:" + C.PHONE];
    if (C.EMAIL) L.push("EMAIL:" + C.EMAIL);
    L.push("URL:" + siteUrl(), "ADR;TYPE=WORK:;;" + C.ADDRESS.replace(/,/g, "\\,") + ";;;;", "END:VCARD");
    return L.join("\r\n");
  }
  function drawQR(canvas, text) {
    if (typeof qrcode === "undefined") return;
    qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));
    const qr = qrcode(0, "M"); qr.addData(text, "Byte"); qr.make();
    const n = qr.getModuleCount(), m = 3, px = 12, size = (n + m * 2) * px;
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.fillStyle = "#0a1330";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + m) * px, (r + m) * px, px, px);
  }
  function renderQR() {
    $$("#qr-tabs button").forEach((b) => { const on = b.dataset.m === qrMode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    drawQR($("#qr-canvas"), qrMode === "site" ? siteUrl() : vcard());
    $("#qr-canvas").setAttribute("aria-label", t(qrMode === "site" ? "qr.scanSite" : "qr.scanContact"));
    $("#qr-cap").textContent = t(qrMode === "site" ? "qr.scanSite" : "qr.scanContact");
    const local = location.protocol === "file:" || /^(localhost|127\.|\[::1\])/.test(location.hostname);
    $("#qr-note").style.display = local && !C.SITE_URL ? "block" : "none";
  }
  function download(href, name) { const a = document.createElement("a"); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function initCard() {
    $$("#qr-tabs button").forEach((b) => b.addEventListener("click", () => {
      qrMode = b.dataset.m;
      const c = $("#qr-canvas"); c.style.opacity = 0;
      setTimeout(() => { renderQR(); c.style.opacity = 1; }, 160);
    }));
    $("#qr-dl").addEventListener("click", () => download($("#qr-canvas").toDataURL("image/png"), "deniz-yilmaz-qr-" + qrMode + ".png"));
    $("#vcf-dl").addEventListener("click", () => {
      const url = URL.createObjectURL(new Blob([vcard()], { type: "text/vcard;charset=utf-8" }));
      download(url, "Deniz-Yilmaz.vcf"); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    $("#qr-share").addEventListener("click", async (e) => {
      const label = e.currentTarget.querySelector("span"), data = { title: C.NAME + " | " + C.ORG, url: siteUrl() };
      try {
        if (navigator.share) await navigator.share(data);
        else { await navigator.clipboard.writeText(data.url); const o = label.textContent; label.textContent = t("qr.copied"); setTimeout(() => (label.textContent = o), 1800); }
      } catch (err) {}
    });
  }

  /* ---------- başlat ---------- */
  S.onLang(() => {
    $("#val-link").href = S.wa(t("val.msg"));
    $("#bc-title").textContent = S.pick(C.TITLE);
    renderListings(); renderReviews(); renderQR(); renderProfile();
  });
  S.ready.then(async () => {
    $$("#ls-tabs button").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; renderListings(); }));
    $("#more-link").href = C.LISTINGS_URL;
    $$(".remax-link").forEach((a) => (a.href = C.AGENT_URL));
    initCarousel(); initCard();
    loadListings(); loadReviews();
    await S.loadProfile(); renderProfile();
    // Sayfa açık kaldıkça 10 dakikada bir yeni ilan/yorum/sertifika var mı bakar
    S.poll(() => { loadListings(); loadReviews(); S.loadProfile().then(renderProfile); }, 10);
  });
})();
