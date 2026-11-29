/* Shared behaviour for all language versions of the site. */
(function(){
  "use strict";
  const lang = (document.documentElement.lang || "en").slice(0, 2);
  const T = {
    en: { copy: "Copy", copied: "Copied", close: "Close", top: "Back to top" },
    el: { copy: "Αντιγραφή", copied: "Αντιγράφηκε", close: "Κλείσιμο", top: "Επιστροφή στην αρχή" },
    zh: { copy: "复制", copied: "已复制", close: "关闭", top: "返回顶部" }
  }[lang] || { copy: "Copy", copied: "Copied", close: "Close", top: "Back to top" };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* Remember language choice so /photography/ can match it */
  try { localStorage.setItem("vk-lang", lang); } catch(_){}

  /* ---------- Scroll progress, nav shade, parallax, back-to-top ---------- */
  const progress = $("#progress"), nav = $("#nav"), heroBg = $("#heroBg");
  const toTop = document.createElement("button");
  toTop.className = "to-top"; toTop.type = "button";
  toTop.setAttribute("aria-label", T.top); toTop.textContent = "↑";
  toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }));
  document.body.appendChild(toTop);

  let ticking = false;
  function onScroll(){
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || 0;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (progress) progress.style.width = Math.min(100, (y / Math.max(1, h)) * 100) + "%";
      if (nav) nav.classList.toggle("scrolled", y > 20);
      if (heroBg && !reduced) heroBg.style.transform = `translate3d(0, ${y * 0.15}px, 0) scale(1.04)`;
      toTop.classList.toggle("show", y > window.innerHeight * 0.9);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll ---------- */
  if (!reduced && "IntersectionObserver" in window){
    const io = new IntersectionObserver((entries) => {
      for (const e of entries){
        if (e.isIntersecting){ e.target.classList.add("is-visible"); io.unobserve(e.target); }
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach(el => io.observe(el));
  } else {
    $$(".reveal").forEach(el => el.classList.add("is-visible"));
  }

  /* ---------- Scrollspy: highlight the nav link for the visible section ---------- */
  const navLinks = $("#navLinks");
  const spyLinks = navLinks ? $$('a[href^="#"]', navLinks) : [];
  if (spyLinks.length && "IntersectionObserver" in window){
    const byId = new Map(spyLinks.map(a => [a.getAttribute("href").slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      for (const e of entries){
        if (!e.isIntersecting) continue;
        spyLinks.forEach(a => a.classList.remove("active"));
        const link = byId.get(e.target.id);
        if (link) link.classList.add("active");
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Hero starfield (drifts with the cursor) ---------- */
  const canvas = $("#heroStars");
  if (canvas && !reduced && canvas.getContext){
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, stars = [], mx = 0, my = 0, tx = 0, ty = 0, visible = true;
    function resize(){
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(260, (W * H) / 6000));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        z: Math.random() * 0.9 + 0.1,          // depth: nearer stars move more
        r: Math.random() * 1.1 + 0.25,
        p: Math.random() * Math.PI * 2,        // twinkle phase
        gold: Math.random() < 0.12
      }));
    }
    function frame(t){
      if (visible){
        tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05;
        ctx.clearRect(0, 0, W, H);
        for (const s of stars){
          const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.0012 + s.p)) * s.z;
          ctx.beginPath();
          ctx.arc(s.x + tx * 26 * s.z, s.y + ty * 18 * s.z, s.r * (0.6 + s.z * 0.8), 0, Math.PI * 2);
          ctx.fillStyle = s.gold ? `rgba(240,197,123,${a})` : `rgba(236,231,217,${a})`;
          ctx.fill();
        }
      }
      requestAnimationFrame(frame);
    }
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", (e) => {
      mx = (e.clientX / window.innerWidth) - 0.5;
      my = (e.clientY / window.innerHeight) - 0.5;
    }, { passive: true });
    if ("IntersectionObserver" in window){
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
    }
    resize();
    requestAnimationFrame(frame);
  }

  /* ---------- Topic filter for Research projects ---------- */
  const filterBox = $("#filters");
  const projects = $$(".project[data-topics]");
  if (filterBox && projects.length){
    const chips = $$("button[data-topic]", filterBox);
    function apply(topic){
      chips.forEach(c => c.setAttribute("aria-pressed", String(c.dataset.topic === topic)));
      projects.forEach(p => {
        const match = topic === "all" || p.dataset.topics.split(" ").includes(topic);
        p.classList.toggle("dimmed", !match);
      });
    }
    chips.forEach(c => c.addEventListener("click", () =>
      apply(c.getAttribute("aria-pressed") === "true" && c.dataset.topic !== "all" ? "all" : c.dataset.topic)));
    /* About-section tags jump to Research with that filter applied */
    $$(".tags .tag[data-topic]").forEach(tag => tag.addEventListener("click", () => {
      apply(tag.dataset.topic);
      const r = $("#research");
      if (r) r.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    }));
  }

  /* ---------- Lightbox for figures ---------- */
  const lb = document.createElement("div");
  lb.className = "lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", T.close);
  lb.innerHTML = '<button type="button"></button><img alt="" /><p></p>';
  document.body.appendChild(lb);
  const lbImg = $("img", lb), lbCap = $("p", lb), lbBtn = $("button", lb);
  lbBtn.textContent = T.close + " ×";
  let lastFocus = null;
  function openLb(img){
    lastFocus = document.activeElement;
    lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
    const cap = img.closest("figure") && img.closest("figure").querySelector("figcaption");
    lbCap.textContent = cap ? cap.textContent : "";
    lb.setAttribute("aria-label", lbCap.textContent || img.alt || "Image");
    lb.classList.add("open"); lbBtn.focus();
  }
  function closeLb(){ lb.classList.remove("open"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $$(".project figure img, .about-grid figure img").forEach(img => {
    img.tabIndex = 0;
    img.addEventListener("click", () => openLb(img));
    img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); openLb(img); } });
  });
  lb.addEventListener("click", (e) => { if (e.target !== lbCap) closeLb(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && lb.classList.contains("open")) closeLb(); });

  /* ---------- Cursor spotlight on cards ---------- */
  $$(".contact-card").forEach(card => card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left) + "px");
    card.style.setProperty("--my", (e.clientY - r.top) + "px");
  }));

  /* ---------- Copy email buttons ---------- */
  if (navigator.clipboard){
    $$('.contact-card a[href^="mailto:"]').forEach(a => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "copy-btn"; b.textContent = T.copy;
      b.setAttribute("aria-label", T.copy + ": " + a.textContent.trim());
      b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(a.textContent.trim()); } catch(_){ return; }
        b.textContent = T.copied; b.classList.add("done");
        setTimeout(() => { b.textContent = T.copy; b.classList.remove("done"); }, 1600);
      });
      a.after(b);
    });
  }

  /* ---------- Publication hash highlight ---------- */
  function highlightFromHash(){
    $$(".pub-item.is-highlighted").forEach(el => el.classList.remove("is-highlighted"));
    const id = (window.location.hash || "").slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target || !target.classList.contains("pub-item")) return;
    target.classList.add("is-highlighted");
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    clearTimeout(window.__pubT);
    window.__pubT = setTimeout(() => target.classList.remove("is-highlighted"), 3500);
  }
  window.addEventListener("hashchange", highlightFromHash);
  highlightFromHash();
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute("href") === window.location.hash){ e.preventDefault(); highlightFromHash(); }
  });

  /* ---------- Mobile menu ---------- */
  const menuBtn = $("#menuBtn");
  if (menuBtn && navLinks){
    menuBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    navLinks.addEventListener("click", (e) => {
      if (e.target.closest("a")){ navLinks.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
    });
  }

  /* ---------- Footer year ---------- */
  const yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();
})();
