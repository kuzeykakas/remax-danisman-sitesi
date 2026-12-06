/* İlan detay sayfası: galeri, büyük görünüm, paylaş, fiyatın dile göre biçimi. */
(function () {
  const S = window.Site, $ = S.$, $$ = S.$$;
  const data = JSON.parse(($("#ldata") || {}).textContent || "{}");
  const imgs = data.images || [];
  let cur = 0;

  function show(i) {
    if (!imgs.length) return;
    cur = (i + imgs.length) % imgs.length;
    const main = $("#g-img");
    if (main) { main.classList.add("fade"); setTimeout(() => { main.src = imgs[cur]; main.onload = () => main.classList.remove("fade"); }, 140); }
    $("#g-n").textContent = cur + 1;
    $$("#g-thumbs button").forEach((b, k) => b.classList.toggle("on", k === cur));
    const th = $$("#g-thumbs button")[cur]; if (th) th.scrollIntoView({ block: "nearest", inline: "center", behavior: S.reduce ? "auto" : "smooth" });
    if (!$("#lb").hidden) { $("#lb-img").src = imgs[cur]; $("#lb-n").textContent = cur + 1; }
  }
  function openLb() {
    if (!imgs.length) return;
    const lb = $("#lb"); lb.hidden = false;
    $("#lb-img").src = imgs[cur]; $("#lb-img").alt = data.title || ""; $("#lb-n").textContent = cur + 1;
    requestAnimationFrame(() => lb.classList.add("open"));
    document.body.style.overflow = "hidden"; $("#lb-close").focus();
  }
  function closeLb() {
    const lb = $("#lb"); lb.classList.remove("open");
    setTimeout(() => { lb.hidden = true; }, 300);
    document.body.style.overflow = ""; $("#g-main").focus();
  }

  function formatPrice() {
    const el = $(".ldprice"); if (!el) return;
    el.textContent = S.nf().format(Number(el.dataset.price)) + " " + el.dataset.cur + (el.dataset.type === "rent" ? " " + S.t("ls.perMonth") : "");
  }

  S.onLang(formatPrice);
  S.ready.then(() => {
    $$("#g-thumbs button").forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.i))));
    $("#g-main").addEventListener("click", openLb);
    $("#lb-close").addEventListener("click", closeLb);
    $("#lb-prev").addEventListener("click", () => show(cur - 1));
    $("#lb-next").addEventListener("click", () => show(cur + 1));
    $("#lb").addEventListener("click", (e) => { if (e.target.id === "lb") closeLb(); });
    document.addEventListener("keydown", (e) => {
      const open = !$("#lb").hidden;
      if (e.key === "Escape" && open) closeLb();
      if (e.key === "ArrowRight" && (open || document.activeElement.closest(".gallery"))) show(cur + 1);
      if (e.key === "ArrowLeft" && (open || document.activeElement.closest(".gallery"))) show(cur - 1);
    });
    // kaydırma (dokunmatik)
    let x0 = null;
    [$("#g-main"), $("#lb")].forEach((el) => {
      el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      el.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    });
    $("#ld-share").addEventListener("click", async (e) => {
      const label = e.currentTarget.querySelector("span"), d = { title: data.title, url: location.href };
      try {
        if (navigator.share) await navigator.share(d);
        else { await navigator.clipboard.writeText(d.url); const o = label.textContent; label.textContent = S.t("qr.copied"); setTimeout(() => (label.textContent = o), 1800); }
      } catch (err) {}
    });
  });
})();
