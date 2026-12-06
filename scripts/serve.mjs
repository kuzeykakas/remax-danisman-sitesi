// Siteyi bu bilgisayarda yayınlar ve RE/MAX verilerini belirli aralıklarla otomatik günceller.
// Kullanım:  node scripts/serve.mjs
// Ayarlar (isteğe bağlı ortam değişkenleri):
//   PORT=8080          sunucu portu
//   SYNC_HOURS=3       kaç saatte bir RE/MAX'ten ilan, yorum ve sertifika çekilsin (0 = kapalı)
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT) || 8080;
const SYNC_HOURS = process.env.SYNC_HOURS === undefined ? 3 : Number(process.env.SYNC_HOURS);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ico": "image/x-icon", ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json"
};
const BLOCKED = /^\/(scripts|\.github|\.claude|\.git)(\/|$)/;

async function send(res, file, status = 200) {
  const body = await readFile(file);
  const ext = path.extname(file).toLowerCase();
  // Yerel sunucu: dosya değişince tarayıcı hemen yenisini alsın (yazı tipleri hariç)
  const cache = ext === ".woff2" ? "public, max-age=86400" : "no-cache";
  res.writeHead(status, { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": cache });
  res.end(body);
}

http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (BLOCKED.test(p)) throw Object.assign(new Error(), { code: "ENOENT" });
    let file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) throw Object.assign(new Error(), { code: "ENOENT" });
    const s = await stat(file).catch(() => null);
    if (s && s.isDirectory()) file = path.join(file, "index.html");
    await send(res, file);
  } catch (e) {
    try { await send(res, path.join(ROOT, "404.html"), 404); } catch { res.writeHead(404).end("Not found"); }
  }
}).listen(PORT, () => console.log(`Site hazır: http://localhost:${PORT}`));

// ---------- periyodik güncelleme ----------
let running = false;
function sync() {
  if (running) return;
  running = true;
  const t = new Date().toLocaleString("tr-TR");
  console.log(`[${t}] RE/MAX verileri güncelleniyor...`);
  const child = spawn(process.execPath, [path.join(ROOT, "scripts", "sync-listings.mjs")], { cwd: ROOT, stdio: "inherit" });
  child.on("exit", (code) => {
    running = false;
    console.log(code === 0 ? "Güncelleme tamam." : "Güncelleme başarısız (kod " + code + "); mevcut veriler korunuyor.");
  });
}
if (SYNC_HOURS > 0) {
  sync();
  setInterval(sync, SYNC_HOURS * 3600 * 1000);
  console.log(`Otomatik güncelleme: her ${SYNC_HOURS} saatte bir.`);
}
