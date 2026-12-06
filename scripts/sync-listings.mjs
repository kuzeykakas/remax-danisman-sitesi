// RE/MAX danışman sayfasından güncel verileri çeker ve siteyi günceller:
//   listings.json  ilanlar          reviews.json  müşteri yorumları
//   profile.json   sertifikalar, yetki belgesi, uzmanlık bölgeleri
//   ilan/*.html    her ilan için ayrı sayfa (Google'da tek tek bulunabilsin diye)
//   sitemap.xml, robots.txt
// Kullanım:  node scripts/sync-listings.mjs      (Node 18+, ek paket yok)
// data.js içindeki SITE_URL doluysa sitemap ve paylaşım etiketleri tam adresle yazılır.
import { writeFile, readFile, mkdir, readdir, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const AGENT_URL = process.env.AGENT_URL || "https://remax.com.tr/tr/danisman/43203-996/deniz-yilmaz";
const ORIGIN = new URL(AGENT_URL).origin;
const dataJs = await readFile(path.join(ROOT, "data.js"), "utf8").catch(() => "");
const SITE_URL = (process.env.SITE_URL || (dataJs.match(/SITE_URL:\s*"([^"]*)"/) || [])[1] || "").replace(/\/+$/, "");
const PHONE = "+905337089324", PHONE_TXT = "+90 533 708 93 24";
const write = (f, s) => writeFile(path.join(ROOT, f), s, "utf8");
const json = (o) => JSON.stringify(o, null, 2);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- sayfayı oku ----------
// Sayfa Next.js ile üretiliyor; veriler self.__next_f.push([1,"..."]) parçalarının içinde.
function readFlight(html) {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let out = "", m;
  while ((m = re.exec(html))) { try { out += JSON.parse(m[1]); } catch {} }
  return out;
}
// key'in içinde bulunduğu { ... } nesnesini bulup çözer.
function objectAround(text, key) {
  const k = text.indexOf(key);
  if (k < 0) return null;
  let depth = 0, s = k;
  for (; s > 0; s--) { const c = text[s]; if (c === "}") depth++; else if (c === "{") { if (depth === 0) break; depth--; } }
  let d = 0, inStr = false, e2 = false;
  for (let i = s; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (e2) e2 = false; else if (c === "\\") e2 = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === "{") d++; else if (c === "}" && --d === 0) return JSON.parse(text.slice(s, i + 1));
  }
  return null;
}

// ---------- metin yardımcıları ----------
// İlan başlıkları BÜYÜK HARFLE ve çoğu zaman "İ" yerine "I" ile yazılıyor (SITESINDE, DAIRE).
// Küçük harfe çevirirken I -> ı mı i mi olacağını ünlü uyumu ve kısa bir sözlükle tahmin ederiz.
const LOAN = { villa: "villa", plaza: "plaza", site: "site", sitesi: "sitesi", daire: "daire", dubleks: "dubleks", triplex: "triplex",
  istanbul: "istanbul", izmir: "izmir", izmit: "izmit", imar: "imar", iskan: "iskan", ofis: "ofis", rezidans: "rezidans", tarla: "tarla" };
const FRONT = /[eiöü]/, BACK = /[aıou]/;
function lowerWord(w) {
  if (!w.includes("I")) return w.toLocaleLowerCase("tr");
  const ascii = w.toLowerCase();
  for (const [k, v] of Object.entries(LOAN)) if (ascii.startsWith(k)) return v + w.toLocaleLowerCase("tr").slice(k.length).replace(/ı/g, "i");
  const others = w.replace(/I/g, "").toLocaleLowerCase("tr");
  const back = BACK.test(others), front = FRONT.test(others);
  return (back && !front ? w.toLocaleLowerCase("tr") : w.replace(/I/g, "i").toLocaleLowerCase("tr"));
}
const titleCase = (s) =>
  s.replace(/[\p{L}]+/gu, lowerWord).replace(/(^|[\s\-\/(])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase("tr"));
// "1.108" (Türkçe binlik ayracı) -> 1108, "85,5" -> 85.5
function parseArea(v) {
  const s = String(v ?? "").trim();
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ""));
  return Number(s.replace(",", ".")) || 0;
}
const nfTR = new Intl.NumberFormat("tr-TR");
const size = (url, s) => url.replace(/\/[TML]\/([^/]+)$/, "/" + s + "/$1");

// ---------- çek ----------
const res = await fetch(AGENT_URL, { headers: { "user-agent": "Mozilla/5.0 (compatible; site-sync)", "accept-language": "tr" } });
if (!res.ok) throw new Error("Sayfa alınamadı: HTTP " + res.status);
const flight = readFlight(await res.text());
const agent = objectAround(flight, '"professionalCertificateNumber"');
if (!agent || !Array.isArray(agent.properties)) throw new Error("Danışman verisi bulunamadı (sayfa yapısı değişmiş olabilir).");

// ---------- ilanlar ----------
const listings = agent.properties.map((p) => {
  const raw = p.title || "";
  const rent = /kiral/i.test(p.operationName || "") || /K[Iİ]RALIK/i.test(raw);
  const place = [p.townName, p.neighborhoodName].filter(Boolean).join(" / ");
  const imgs = (p.images || []).slice(0, 30);
  return {
    id: p.id, code: p.code, type: rent ? "rent" : "sale",
    op: p.operationName || (rent ? "Kiralık" : "Satılık"), category: p.categoryName || "",
    title: { tr: titleCase(raw), en: titleCase(raw) },
    district: { tr: place, en: place }, city: p.cityName || "",
    price: Number(String(p.price).replace(/[^\d]/g, "")) || 0, currency: p.currencySymbol || "₺",
    rooms: p.roomOptions || "", area: parseArea(p.area), floor: p.floor || "",
    ppm: p.pricePerM2AmountFormatted || "",
    img: imgs[0] ? size(imgs[0], "M") : "",
    images: imgs.map((u) => size(u, "L")), thumbs: imgs.map((u) => size(u, "T")),
    url: "ilan/" + p.code + ".html", remax: ORIGIN + "/tr/portfoy/" + p.code
  };
});
const stamp = new Date().toISOString();
await write("listings.json", json({ updated: stamp, source: AGENT_URL, listings }));
console.log(listings.length + " ilan → listings.json");

// ---------- yorumlar ----------
// Gizlilik için soyadı baş harfiyle kısaltılır ("Irem Ync" -> "Irem Y.").
const ini = (x) => x.charAt(0).toLocaleUpperCase("tr") + ".";
function shortName(n, s) {
  const first = String(n || "").trim(), last = String(s || "").trim();
  if (!first) return "";
  // "İsmimi gizle" seçenler sayfada "C*******" gibi gelir; sadece baş harfleri gösteririz.
  if (first.includes("*")) return ini(first) + (last ? " " + ini(last) : "");
  return first + (last ? " " + ini(last) : "");
}
const reviews = (agent.reviews || [])
  .filter((r) => !r.isAnswer && String(r.comment || "").trim())
  .map((r) => ({
    name: shortName(r.name, r.surname),
    rating: Number(r.notRoundedPoint ?? r.point ?? r.averagePoint) || 5,
    text: String(r.comment).trim(), date: r.dateSort || "",
    tags: String(r.reviewGradeOptionName || "").split(",").map((x) => x.trim()).filter(Boolean)
  }))
  .sort((a, b) => b.date.localeCompare(a.date));
const count = Number(agent.reviewsCount) || reviews.length;
const avg = Number(agent.reviewsAvgPoint) || Math.round((reviews.reduce((s, r) => s + r.rating, 0) / (reviews.length || 1)) * 10) / 10;
await write("reviews.json", json({ updated: stamp, source: AGENT_URL, avg, count, reviews }));
console.log(reviews.length + " yorum → reviews.json (ortalama " + avg + ", toplam " + count + ")");

// ---------- profil: sertifikalar, yetki belgesi, uzmanlık ----------
const certificates = Object.entries(agent.certificates || {})
  .flatMap(([year, list]) => (list || []).map((s) => { const [logo, ...rest] = String(s).split("|"); return { year, logo: logo.trim(), text: rest.join("|").trim() }; }))
  .sort((a, b) => b.year.localeCompare(a.year));
const profile = {
  updated: stamp, source: AGENT_URL,
  licenseNo: agent.professionalCertificateNumber || "", licenseName: agent.authorizationLicenseName || "",
  office: agent.officeName || "", officePhone: agent.officePhone || "", email: agent.email || "",
  bio: String(agent.description?.description || "").replace(/\r/g, "").trim(),
  areas: agent.areas || [], professions: agent.professions || [], languages: agent.languages || [],
  certificates
};
await write("profile.json", json(profile));
console.log(certificates.length + " sertifika, yetki belgesi " + (profile.licenseNo || "-") + " → profile.json");

// ---------- ilan sayfaları ----------
const abs = (p) => (SITE_URL ? SITE_URL + "/" + p : p);
const ic = (n, cls = "") => `<svg class="ic ${cls}"><use href="../icons.svg#i-${n}"/></svg>`;
function listingPage(l, others) {
  const title = l.title.tr;
  const price = nfTR.format(l.price) + " " + l.currency + (l.type === "rent" ? " / ay" : "");
  const desc = `${l.op} ${l.category ? l.category.toLocaleLowerCase("tr") + " " : ""}· ${l.district.tr}${l.city ? ", " + l.city : ""} · ${l.area ? nfTR.format(l.area) + " m² · " : ""}${price}`;
  const wa = "https://wa.me/" + PHONE.replace("+", "") + "?text=" + encodeURIComponent("Merhaba Deniz Hanım, şu ilan hakkında bilgi almak istiyorum: " + title + " (" + l.code + ")");
  const specs = [
    ["ld.op", "İşlem", `<span data-op="${l.type}">${esc(l.op)}</span>`],
    l.category && ["ld.category", "Kategori", `<span data-cat="${esc(l.category)}">${esc(l.category)}</span>`],
    l.area && ["ld.area", "Alan", nfTR.format(l.area) + " m²"],
    l.rooms && ["ld.rooms", "Oda", esc(l.rooms)],
    l.floor && ["ld.floor", "Kat", esc(l.floor)],
    l.ppm && ["ld.ppm", "m² fiyatı", esc(l.ppm) + " " + l.currency],
    ["ld.code", "İlan no", esc(l.code)]
  ].filter(Boolean);
  const ld = {
    "@context": "https://schema.org", "@type": "RealEstateListing", name: title, url: abs("ilan/" + l.code + ".html"),
    image: l.images.slice(0, 6), description: desc,
    offers: { "@type": "Offer", price: l.price, priceCurrency: "TRY", availability: "https://schema.org/InStock" },
    broker: { "@type": "RealEstateAgent", name: "Deniz Yılmaz", telephone: PHONE, parentOrganization: { "@type": "Organization", name: "RE/MAX Gelişim 2" } }
  };
  const sim = others.filter((o) => o.code !== l.code).slice(0, 3).map((o) =>
    `<a class="lcard" href="${esc(o.code)}.html"><div class="lmedia"><div class="ph">${ic("home")}</div>${o.img ? `<img src="${esc(o.img)}" alt="${esc(o.title.tr)}" loading="lazy" referrerpolicy="no-referrer" width="640" height="480">` : ""}<span class="badge ${o.type}" data-op="${o.type}">${esc(o.op)}</span><div class="lprice">${esc(nfTR.format(o.price) + " " + o.currency)}</div></div><div class="lbody"><h3>${esc(o.title.tr)}</h3><div class="loc">${ic("pin")}<span>${esc(o.district.tr)}</span></div></div></a>`).join("");
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} | Deniz Yılmaz RE/MAX GELİŞİM2</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(abs("ilan/" + l.code + ".html"))}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(l.images[0] || abs("assets/og-image.jpg"))}">
<meta property="og:url" content="${esc(abs("ilan/" + l.code + ".html"))}">
<meta property="og:locale" content="tr_TR">
<meta name="twitter:card" content="summary_large_image">
<script>try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}</script>
<link rel="icon" href="../assets/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../assets/icons/apple-touch-icon.png">
<link rel="manifest" href="../site.webmanifest">
<meta name="theme-color" content="#f6f5f2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b0f1a" media="(prefers-color-scheme: dark)">
<link rel="preload" href="../assets/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/fonts/fonts.css?v=20261206d">
<link rel="stylesheet" href="../styles.css?v=20261206d">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body class="ldpage">
<a class="skip" href="#main" data-i18n="a11y.skip">İçeriğe geç</a>
<header class="hdr" id="hdr">
  <div class="bar">
    <a href="../" class="brand" aria-label="RE/MAX GELİŞİM2, ana sayfa"><span class="a">RE/MAX</span><span class="b">GELİŞİM2</span></a>
    <div class="hr">
      <div class="lang" role="group" aria-label="Dil / Language"><button data-lang="tr" aria-pressed="true">TR</button><button data-lang="en" aria-pressed="false">EN</button></div>
      <button class="tbtn" id="theme-btn" aria-label="Tema"><svg class="ic sun"><use href="../icons.svg#i-sun"/></svg><svg class="ic moon"><use href="../icons.svg#i-moon"/></svg></button>
      <a class="btn btn-dark btn-sm hide-m" href="tel:${PHONE}">${ic("phone")}<span data-i18n="nav.call">Ara</span></a>
    </div>
  </div>
</header>
<main id="main" class="ld container">
  <nav class="crumb" aria-label="breadcrumb"><a href="../#ilanlar">${ic("left")}<span data-i18n="ld.back">Tüm ilanlar</span></a></nav>
  <div class="ldgrid">
    <section class="gallery" aria-label="Fotoğraflar">
      <button class="gmain" id="g-main" aria-label="Fotoğrafı büyüt">
        ${l.images[0] ? `<img id="g-img" src="${esc(l.images[0])}" alt="${esc(title)}" referrerpolicy="no-referrer" width="1200" height="900" fetchpriority="high">` : `<div class="ph">${ic("home")}</div>`}
        <span class="gcount"><span id="g-n">1</span> / ${l.images.length || 1}</span>
      </button>
      <div class="gthumbs" id="g-thumbs">${l.thumbs.map((t, i) => `<button data-i="${i}" aria-label="Fotoğraf ${i + 1}"${i === 0 ? ' class="on"' : ""}><img src="${esc(t)}" alt="" loading="lazy" referrerpolicy="no-referrer" width="160" height="120"></button>`).join("")}</div>
    </section>
    <aside class="ldinfo">
      <span class="badge ${l.type} inline" data-op="${l.type}">${esc(l.op)}</span>
      <h1>${esc(title)}</h1>
      <div class="loc">${ic("pin")}<span>${esc(l.district.tr)}${l.city ? ", " + esc(l.city) : ""}</span></div>
      <div class="ldprice" data-price="${l.price}" data-cur="${esc(l.currency)}" data-type="${l.type}">${esc(price)}</div>
      <dl class="specs">${specs.map(([k, label, v]) => `<div><dt data-i18n="${k}">${label}</dt><dd>${v}</dd></div>`).join("")}</dl>
      <div class="ldbtns">
        <a class="btn btn-dark" href="${esc(wa)}" target="_blank" rel="noopener">${ic("wa", "fill")}<span data-i18n="ld.ask">WhatsApp'tan sor</span></a>
        <a class="btn btn-ghost" href="tel:${PHONE}">${ic("phone")}<span data-i18n="hero.call">Hemen Ara</span></a>
        <a class="btn btn-ghost" href="${esc(l.remax)}" target="_blank" rel="noopener"><span data-i18n="ld.remax">RE/MAX'te gör</span>${ic("up")}</a>
        <button class="btn btn-ghost" id="ld-share">${ic("share")}<span data-i18n="qr.share">Paylaş</span></button>
      </div>
      <div class="agent">
        <div class="avatar sm" role="img" aria-label="Deniz Yılmaz"></div>
        <div><b>Deniz Yılmaz</b><small data-i18n="hero.role">Gayrimenkul Danışmanı</small><a href="tel:${PHONE}">${PHONE_TXT}</a></div>
      </div>
    </aside>
  </div>
  ${sim ? `<section class="similar"><h2 class="h3" data-i18n="ld.similar">Diğer ilanlar</h2><div class="lgrid">${sim}</div></section>` : ""}
</main>
<footer>
  <div class="container">
    <div class="legal"><span>&copy; <span id="y"></span> Deniz Yılmaz &middot; RE/MAX GELİŞİM2</span><span class="lic" id="lic"></span><a href="../kvkk.html" data-i18n="ft.kvkk">KVKK ve Çerez Politikası</a><button class="linklike" data-consent-open data-i18n="ft.cookies">Çerez bilgisi</button></div>
  </div>
</footer>
<div class="dock">
  <a class="btn btn-dark" href="tel:${PHONE}">${ic("phone")}<span data-i18n="nav.call">Ara</span></a>
  <a class="btn btn-wa" href="${esc(wa)}" target="_blank" rel="noopener">${ic("wa", "fill")}WhatsApp</a>
</div>
<div class="lightbox" id="lb" role="dialog" aria-modal="true" aria-label="Fotoğraf" hidden>
  <button class="lbx close" id="lb-close" aria-label="Kapat">${ic("close")}</button>
  <button class="lbx prev" id="lb-prev" aria-label="Önceki">${ic("left")}</button>
  <img id="lb-img" alt="" referrerpolicy="no-referrer">
  <button class="lbx next" id="lb-next" aria-label="Sonraki">${ic("arrow")}</button>
  <span class="gcount lbn"><span id="lb-n">1</span> / ${l.images.length || 1}</span>
</div>
<script type="application/json" id="ldata">${JSON.stringify({ images: l.images, title }).replace(/</g, "\\u003c")}</script>
<script src="../data.js?v=20261206d"></script>
<script src="../i18n.js?v=20261206d"></script>
<script src="../common.js?v=20261206d"></script>
<script src="../listing.js?v=20261206d"></script>
</body>
</html>
`;
}
await mkdir(path.join(ROOT, "ilan"), { recursive: true });
const keep = new Set(listings.map((l) => l.code + ".html"));
for (const f of await readdir(path.join(ROOT, "ilan"))) if (f.endsWith(".html") && !keep.has(f)) await unlink(path.join(ROOT, "ilan", f));
for (const l of listings) await write("ilan/" + l.code + ".html", listingPage(l, listings));
console.log(listings.length + " ilan sayfası → ilan/");

// ---------- sitemap, robots, paylaşım etiketleri ----------
await write("robots.txt", "User-agent: *\nAllow: /\n" + (SITE_URL ? "\nSitemap: " + SITE_URL + "/sitemap.xml\n" : ""));
if (SITE_URL) {
  const day = stamp.slice(0, 10);
  const urls = ["", ...listings.map((l) => "ilan/" + l.code + ".html"), "kvkk.html"];
  await write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `  <url><loc>${SITE_URL}/${u}</loc><lastmod>${day}</lastmod></url>`).join("\n") + "\n</urlset>\n");
  // index.html içindeki tam adres gerektiren etiketleri güncelle
  let idx = await readFile(path.join(ROOT, "index.html"), "utf8");
  idx = idx
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${SITE_URL}/$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${SITE_URL}/$2`)
    .replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${SITE_URL}/assets/og-image.jpg$2`)
    .replace(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${SITE_URL}/assets/og-image.jpg$2`)
    .replace(/("url":\s*")[^"]*(",\s*"image":\s*")[^"]*(")/, `$1${SITE_URL}/$2${SITE_URL}/assets/deniz.jpg$3`);
  await write("index.html", idx);
  console.log("sitemap.xml ve paylaşım etiketleri " + SITE_URL + " için güncellendi");
} else {
  console.log("Not: data.js içinde SITE_URL boş; sitemap.xml yazılmadı.");
}
