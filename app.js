/* TeraGram : application (PWA). Aucune donnée utilisateur n'est écrite avec innerHTML. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const LOGO = "<svg viewBox=\"0 0 200 100\" xmlns=\"http://www.w3.org/2000/svg\"><defs><linearGradient id=\"lg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#c8ff3c\"/><stop offset=\".5\" stop-color=\"#63f52b\"/><stop offset=\"1\" stop-color=\"#18e25e\"/></linearGradient><filter id=\"lgf\" x=\"-25%\" y=\"-40%\" width=\"150%\" height=\"180%\"><feGaussianBlur stdDeviation=\"3\" result=\"b\"/><feMerge><feMergeNode in=\"b\"/><feMergeNode in=\"SourceGraphic\"/></feMerge></filter></defs><path d=\"M10.0 93.2 L53.5 42.5 L60.6 49.8 L82.0 27.6 L96.8 6.0 L130.8 46.9 L141.1 37.7 L190.0 93.2 L175.1 93.2 L141.8 55.1 L130.1 65.4 L97.1 24.9 L68.9 57.5 L80.6 75.4 L63.4 66.8 L53.8 58.2 L23.2 93.2 Z\" fill=\"url(#lg)\" filter=\"url(#lgf)\"/></svg>";
  const $ = (s, r) => (r || document).querySelector(s);
  const CATS = {
    survie: { n: "Survie", long: "Survie & Bushcraft", tag: "Vivre en autonomie", c: "var(--survie)", i: "flame", sub: "bushcraft, secours" },
    bricolage: { n: "Bricolage", long: "Bricolage & Travail du bois", tag: "Créer et réparer", c: "var(--bricolage)", i: "tool", sub: "bois, outils" },
    peche: { n: "Pêche", long: "Pêche", tag: "Techniques & astuces", c: "var(--peche)", i: "fish", sub: "mer, rivière, lac" },
    chasse: { n: "Chasse", long: "Chasse", tag: "Passion & nature", c: "var(--chasse)", i: "deer", sub: "gibier, nature" },
    culture: { n: "Culture", long: "Culture & Patrimoine", tag: "Découvrir et préserver", c: "var(--culture)", i: "cult", sub: "traditions, patrimoine" },
  };
  const CAT_KEYS = Object.keys(CATS);
  const PAGE = 8;
  const MAX_MB = window.__TG_MAX || 50;
  const MAX_SEC = 60;

  // ---------- config / client ----------
  function readCfg() {
    try { const c = JSON.parse(localStorage.getItem("tg-cfg") || "null"); if (c && c.url && c.key) return c; } catch (e) { }
    const c = window.TG_CONFIG || {};
    return c.url && c.key ? c : null;
  }
  const CFG = readCfg();
  const LIVE = !!(CFG && window.supabase && window.supabase.createClient);
  const sb = LIVE
    ? window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
    : window.TG_DEMO.client;

  // ---------- état ----------
  const S = { user: null, profile: null, follows: new Set(), liked: new Set(), saved: new Set(), muted: true, cat: "all", cleanup: [], after: null, ctx: null, token: 0 };
  try { S.muted = localStorage.getItem("tg-muted") !== "0"; } catch (e) { }

  // ---------- utilitaires ----------
  function h(tag, a) {
    const e = document.createElement(tag);
    if (a) for (const k in a) {
      const v = a[k];
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "style") e.style.cssText = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (let i = 2; i < arguments.length; i++) {
      const kids = [].concat(arguments[i]);
      kids.forEach((c) => { if (c == null || c === false) return; e.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); });
    }
    return e;
  }
  function ic(n, cls) {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i " + (cls || "")); s.setAttribute("aria-hidden", "true");
    const u = document.createElementNS(NS, "use"); u.setAttribute("href", "#i-" + n); s.appendChild(u); return s;
  }
  const fmtN = (n) => { n = n || 0; const f = (x, u) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString().replace(".", ",") + " " + u; if (n >= 1e6) return f(n / 1e6, "M"); if (n >= 1e3) return f(n / 1e3, "k"); return String(n); };
  function ago(iso) {
    const s = Math.max(1, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "à l'instant"; if (s < 3600) return Math.floor(s / 60) + " min"; if (s < 86400) return Math.floor(s / 3600) + " h";
    if (s < 86400 * 30) return Math.floor(s / 86400) + " j"; return Math.floor(s / 86400 / 30) + " mois";
  }
  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("in"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("in"), 2600); }
  const avIdx = (p) => { const v = p && p.avatar_hue != null ? Math.floor(+p.avatar_hue) : 5; return ((v % 9) + 9) % 9; };
  const avStyle = (i) => "background-image:url(avatars.jpg);background-size:300% 300%;background-position:" + (i % 3) * 50 + "% " + Math.floor(i / 3) * 50 + "%";
  function avatar(p, cls) {
    const i = avIdx(p);
    return h("div", { class: "av " + (cls || ""), style: avStyle(i), "aria-hidden": "true" });
  }
  const pub = (path) => (path ? sb.storage.from("videos").getPublicUrl(path).data.publicUrl : "");
  const posterOf = (v) => (!v.poster_path ? "" : v.poster_path.startsWith("demo:") ? TG_DEMO.posterURL(v.poster_path) : pub(v.poster_path));
  const videoOf = (v) => (!v.video_path || v.video_path.startsWith("demo:") ? "" : pub(v.video_path));
  const art = (type, seed) => TG_DEMO.posterURL("demo:" + type + ":" + seed);
  const ARTSEED = { survie: 23, bricolage: 35, peche: 11, chasse: 47, culture: 59 };
  const clean = (q) => String(q).replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
  const mount = (el) => { const V = $("#view"); V.textContent = ""; V.appendChild(el); return el; };
  function cleanup() { S.cleanup.forEach((f) => { try { f(); } catch (e) { } }); S.cleanup = []; document.querySelectorAll("video").forEach((v) => { try { v.pause(); } catch (e) { } }); }
  const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  function need() {
    if (S.user) return true;
    S.after = location.hash || "#/"; toast("Connecte-toi pour continuer"); location.hash = "#/auth"; return false;
  }
  const isAdmin = () => !!(S.profile && S.profile.is_admin);
  function demoBanner() {
    if (LIVE) return null;
    return h("div", { class: "demo-banner" }, h("span", null, "Mode démo : données fictives, gardées sur ton téléphone. Rien n'est envoyé."), h("button", { class: "btn sm ghost", onclick: openSettings, style: "margin-left:auto;flex:none" }, "Réglages"));
  }
  function mapErr(e) {
    const m = (e && e.message) || String(e || ""); const lo = m.toLowerCase();
    if (lo.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
    if (lo.includes("already registered") || lo.includes("already been registered")) return "Un compte existe déjà avec cet e-mail.";
    if (lo.includes("password should be")) return "Mot de passe : 6 caractères minimum.";
    if (lo.includes("not confirmed")) return "Confirme d'abord ton e-mail (regarde ta boîte), ou désactive la confirmation dans Supabase.";
    if (lo.includes("rate limit")) return "Trop d'essais pour le moment. Réessaie dans quelques minutes (ou désactive la confirmation par e-mail dans Supabase).";
    if (lo.includes("invalid format") || lo.includes("validate email")) return "Adresse e-mail invalide.";
    if (lo.includes("mime") || lo.includes("not supported") || lo.includes("invalid_mime")) return "Format de fichier non accepté (MP4, MOV ou WebM).";
    if (lo.includes("exceeded") || lo.includes("too large") || lo.includes("payload")) return "Fichier trop lourd (50 Mo maximum).";
    if (lo.includes("failed to fetch") || lo.includes("network")) return "Pas de connexion Internet.";
    return m || "Une erreur est survenue.";
  }

  // ---------- feuilles (bottom sheets) ----------
  function sheet(o) {
    const root = $("#sheet-root");
    const bd = h("div", { class: "backdrop" });
    const titleEl = h("h3", { style: "font-size:15px;letter-spacing:.1em;text-transform:uppercase" }, o.title || "");
    const x = h("button", { "aria-label": "Fermer", style: "color:var(--mu);padding:4px" }, ic("x"));
    const head = h("div", { class: "sh" }, titleEl, x);
    const body = h("div", { class: "sb" }, o.body || null);
    const el = h("div", { class: "sheet" + (o.full ? " full" : ""), role: "dialog", "aria-modal": "true" }, h("div", { class: "grab" }), head, body, o.footer ? h("div", { class: "sf" }, o.footer) : null);
    root.append(bd, el);
    requestAnimationFrame(() => requestAnimationFrame(() => { bd.classList.add("in"); el.classList.add("in"); }));
    let closed = false;
    const api = {
      el, body,
      setTitle(t) { titleEl.textContent = t; },
      close() { if (closed) return; closed = true; bd.classList.remove("in"); el.classList.remove("in"); setTimeout(() => { bd.remove(); el.remove(); }, 260); if (o.onclose) o.onclose(); },
    };
    bd.addEventListener("click", api.close); x.addEventListener("click", api.close);
    return api;
  }
  function confirmSheet(title, text, label, danger) {
    return new Promise((res) => {
      let sh; const ok = h("button", { class: "btn " + (danger ? "danger" : ""), onclick: () => { res(true); sh.close(); } }, label);
      const no = h("button", { class: "btn dark", style: "margin-top:10px", onclick: () => { sh.close(); } }, "Annuler");
      sh = sheet({ title, body: h("div", null, h("p", { style: "margin-bottom:16px;color:var(--mu)" }, text), ok, no), onclose: () => res(false) });
    });
  }

  // ---------- chargement du compte ----------
  async function loadMe() {
    const { data } = await sb.auth.getSession();
    S.user = data && data.session ? data.session.user : null;
    S.profile = null; S.follows = new Set(); S.liked = new Set(); S.saved = new Set();
    if (!S.user) return;
    const p = await sb.from("profiles").select("*").eq("id", S.user.id).maybeSingle(); S.profile = p.data;
    const f = await sb.from("follows").select("followee_id").eq("follower_id", S.user.id); (f.data || []).forEach((r) => S.follows.add(r.followee_id));
    const sv = await sb.from("saves").select("video_id").eq("user_id", S.user.id); (sv.data || []).forEach((r) => S.saved.add(r.video_id));
  }
  async function markLiked(list) {
    if (!S.user || !list.length) return;
    const { data } = await sb.from("likes").select("video_id").eq("user_id", S.user.id).in("video_id", list.map((v) => v.id));
    (data || []).forEach((r) => S.liked.add(r.video_id));
  }

  // ---------- navigation ----------
  const NAV = [["#/", "home", "Accueil"], ["#/explore", "search", "Explorer"], ["#/publish", "plus", "Publier"], ["#/fiches", "book", "Fiches"], ["#/me", "user", "Profil"]];
  function buildNav() {
    const nav = $("#nav"); nav.textContent = "";
    NAV.forEach((n) => {
      const a = h("a", { href: n[0], "data-h": n[0], class: n[1] === "plus" ? "plus" : "", "aria-label": n[2] });
      if (n[1] === "plus") a.appendChild(h("div", { class: "plusb" }, ic("plus"))); else { a.appendChild(ic(n[1])); a.appendChild(h("span", null, n[2])); }
      nav.appendChild(a);
    });
  }
  function setNav(hash) {
    const nav = $("#nav"); nav.classList.toggle("hide", /^#\/(auth)/.test(hash));
    let key = "#/";
    if (/^#\/explore/.test(hash)) key = "#/explore"; else if (/^#\/publish/.test(hash)) key = "#/publish"; else if (/^#\/fiche/.test(hash)) key = "#/fiches";
    else if (/^#\/(me|u\/|admin)/.test(hash)) key = "#/me";
    nav.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.h === key));
  }
  const routes = [
    [/^#\/?$/, () => feedHome()], [/^#\/explore$/, () => explore()], [/^#\/publish$/, () => publish()], [/^#\/fiches$/, () => fiches()],
    [/^#\/fiche\/(.+)$/, (id) => ficheDetail(id)], [/^#\/u\/(.+)$/, (id) => profile(decodeURIComponent(id))], [/^#\/me$/, () => profile(S.user ? S.user.id : null)],
    [/^#\/auth$/, () => authView()], [/^#\/watch\/(.+)$/, (id) => watch(decodeURIComponent(id))], [/^#\/admin$/, () => admin()],
  ];
  async function route() {
    const my = ++S.token; cleanup();
    const hash = location.hash || "#/";
    setNav(hash);
    for (const [re, fn] of routes) {
      const m = hash.match(re);
      if (m) { try { await fn.apply(null, m.slice(1)); } catch (e) { if (my === S.token) mount(h("div", { class: "empty" }, h("div", null, h("b", null, "Oups"), h("p", null, "Impossible de charger cette page : " + mapErr(e)), h("button", { class: "btn sm", style: "margin-top:14px", onclick: () => route() }, "Réessayer")))); } return; }
    }
    location.hash = "#/";
  }

  // =====================================================================
  //  FIL VIDÉO
  // =====================================================================
  function homePager(cat) {
    let offset = 0;
    return async () => {
      let q = sb.from("videos").select("*, profiles(pseudo, avatar_hue)").order("created_at", { ascending: false }).range(offset, offset + PAGE - 1);
      if (CATS[cat]) q = q.eq("category", cat);
      if (cat === "following") { const ids = Array.from(S.follows); if (!ids.length) return []; q = q.in("user_id", ids); }
      const { data, error } = await q; if (error) throw error;
      offset += data.length; await markLiked(data); return data;
    };
  }

  function feedHome() {
    cleanup();
    const wrap = h("div", { class: "feedwrap" });
    mount(wrap);
    const tabs = [["following", "Abonnés"], ["all", "Pour toi"]].concat(CAT_KEYS.map((k) => [k, CATS[k].n]));
    const bar = h("div", { class: "ftabs", role: "tablist", });
    tabs.forEach((t) => bar.appendChild(h("button", { role: "tab", class: S.cat === t[0] ? "on" : "", onclick: () => { S.cat = t[0]; feedHome(); } }, t[1])));
    wrap.appendChild(bar);
    wrap.appendChild(muteBtn());
    const inner = h("div", { style: "position:absolute;inset:0" }); wrap.insertBefore(inner, bar);
    if (S.cat === "following" && !S.user) {
      inner.appendChild(h("div", { class: "empty" }, h("div", null, h("b", null, "Tes abonnements"), h("p", null, "Connecte-toi pour suivre des créateurs et voir leurs vidéos ici."), h("button", { class: "btn sm", style: "margin-top:14px", onclick: () => need() }, "Se connecter"))));
      return;
    }
    const sc = bar.querySelector(".on"); if (sc) setTimeout(() => { try { sc.scrollIntoView({ inline: "center", block: "nearest" }); } catch (e) { } }, 0);
    renderFeed(inner, { pager: homePager(S.cat), cat: S.cat });
  }

  function muteBtn() {
    const b = h("button", { class: "topbtn", style: "left:auto;right:10px", "aria-label": "Son" });
    const upd = () => { b.textContent = ""; b.appendChild(ic(S.muted ? "mute" : "vol")); b.setAttribute("aria-pressed", S.muted ? "false" : "true"); };
    upd();
    b.addEventListener("click", () => {
      S.muted = !S.muted; try { localStorage.setItem("tg-muted", S.muted ? "1" : "0"); } catch (e) { }
      document.querySelectorAll(".vid video").forEach((v) => { v.muted = S.muted; }); upd();
    });
    return b;
  }

  async function watch(id) {
    let items = null, start = 0, pager = null;
    if (S.ctx && S.ctx.list.some((v) => v.id === id)) { items = S.ctx.list; start = items.findIndex((v) => v.id === id); }
    else {
      const { data, error } = await sb.from("videos").select("*, profiles(pseudo, avatar_hue)").eq("id", id).maybeSingle();
      if (error || !data) { mount(h("div", { class: "empty" }, h("div", null, h("b", null, "Vidéo introuvable"), h("p", null, "Elle a peut-être été supprimée."), h("a", { class: "btn sm", href: "#/", style: "margin-top:14px;text-decoration:none" }, "Retour à l'accueil")))); return; }
      await markLiked([data]); items = [data]; pager = homePager("all");
    }
    const wrap = h("div", { class: "feedwrap" }); mount(wrap);
    wrap.appendChild(h("button", { class: "topbtn", "aria-label": "Retour", onclick: () => { if (history.length > 1) history.back(); else location.hash = "#/"; } }, ic("back")));
    wrap.appendChild(muteBtn());
    renderFeed(wrap, { items, pager, start, watch: true });
  }

  function renderFeed(host, o) {
    const feed = h("div", { class: "feed" }); host.appendChild(feed);
    const nodes = []; const seen = new Set(); let done = !o.pager, loading = false, active = -1;
    const status = h("div", { class: "empty" }, h("span", { class: "spin" }));
    if (!o.items) host.appendChild(status);

    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting && e.intersectionRatio >= 0.6) setActive(nodes.indexOf(e.target)); });
    }, { root: feed, threshold: [0.6] });

    function setActive(i) {
      if (i < 0 || i === active) return; active = i;
      nodes.forEach((n, k) => {
        const d = n._d; if (!d.el) return;
        if (k === i) { if (!d.has) { d.el.src = d.url; d.has = true; } d.el.muted = S.muted; n.classList.remove("paused"); const p = d.el.play(); if (p && p.catch) p.catch(() => n.classList.add("paused")); }
        else { try { d.el.pause(); } catch (e) { } if (Math.abs(k - i) > 2 && d.has) { d.el.removeAttribute("src"); d.el.load(); d.has = false; } else if (Math.abs(k - i) <= 1 && !d.has) { d.el.preload = "metadata"; d.el.src = d.url; d.has = true; } }
      });
      if (!done && !loading && i >= nodes.length - 3) more();
    }
    async function more() {
      if (loading || done) return; loading = true;
      try { const list = await o.pager(); if (!list.length) done = true; add(list); }
      catch (e) {
        loading = false;
        if (!nodes.length) { status.textContent = ""; status.appendChild(h("div", null, h("b", null, "Connexion impossible"), h("p", null, mapErr(e)), h("button", { class: "btn sm", style: "margin-top:14px", onclick: () => { status.textContent = ""; status.appendChild(h("span", { class: "spin" })); more(); } }, "Réessayer"))); if (!status.isConnected) host.appendChild(status); } else toast("Impossible de charger la suite");
        return;
      }
      loading = false; status.remove(); if (!nodes.length) emptyState();
    }
    function emptyState() {
      const msg = o.cat === "following" ? ["Rien pour l'instant", "Abonne-toi à des créateurs depuis le fil ou l'onglet Explorer."] : CATS[o.cat] ? ["Aucune vidéo " + CATS[o.cat].n.toLowerCase(), "Sois le premier à publier dans cette catégorie !"] : ["Aucune vidéo", "Publie la première vidéo de TeraGram."];
      host.appendChild(h("div", { class: "empty" }, h("div", null, h("b", null, msg[0]), h("p", null, msg[1]), h("a", { class: "btn sm", href: "#/publish", style: "margin-top:14px;text-decoration:none" }, "Publier une vidéo"))));
    }
    function add(list) {
      list.forEach((v) => { if (seen.has(v.id)) return; seen.add(v.id); const n = vidNode(v, o, rm); nodes.push(n); feed.appendChild(n); io.observe(n); });
    }
    function rm(n) { const i = nodes.indexOf(n); if (i < 0) return; io.unobserve(n); nodes.splice(i, 1); n.remove(); if (active >= nodes.length) active = -1; if (!nodes.length) emptyState(); else { active = -1; const f = feed; const k = Math.min(i, nodes.length - 1); f.scrollTop = k * f.clientHeight; setTimeout(() => setActive(k), 50); } }

    S.cleanup.push(() => io.disconnect());
    if (o.items) { add(o.items); status.remove(); if (o.start) requestAnimationFrame(() => { feed.scrollTop = o.start * feed.clientHeight; }); if (o.pager) more(); }
    else more();
  }

  function vidNode(v, o, onRemove) {
    const url = videoOf(v), poster = posterOf(v), cat = CATS[v.category] || CATS.survie;
    const el = url ? h("video", { class: "m", playsinline: "", loop: "", preload: "none", poster: poster || null, "aria-label": v.title }) : h("img", { class: "m kb", src: poster, alt: v.title });
    if (url) el.muted = true;
    const d = { el: url ? el : null, url, has: false };
    const heart = h("div", { class: "heart" }); heart.appendChild(ic("heart")); heart.firstChild.style.cssText = "width:96px;height:96px;fill:currentColor";
    heart.style.color = "var(--g)";
    const pp = h("div", { class: "pp" }, h("span", null, ic("play")));
    const prog = h("div", { class: "prog" }, h("i"));
    const tz = h("div", { class: "tz", style: "position:absolute;inset:0;z-index:1" });
    const n = h("section", { class: "vid" + (url ? "" : " demo") + (o.watch ? " nonav" : "") }, el, h("div", { class: "shade" }), tz, pp, heart,
      h("div", { class: "badge" }, "DÉMO · IMAGE"), h("div", { class: "err2" }, h("div", null, h("b", null, "Lecture impossible"), h("p", null, "Cet appareil ne sait pas lire ce format de vidéo."))));
    n._d = d; n._v = v;
    if (url) {
      el.addEventListener("timeupdate", () => { if (el.duration) prog.firstChild.style.width = (el.currentTime / el.duration * 100) + "%"; });
      el.addEventListener("error", () => { if (d.has) n.classList.add("bad"); });
    }
    // rail
    const rail = h("div", { class: "rail" });
    const authorBtn = h("button", { class: "avw", "aria-label": "Profil de " + (v.profiles ? v.profiles.pseudo : "") , onclick: () => go("#/u/" + encodeURIComponent(v.user_id)) }, avatar(v.profiles));
    const fol = h("span", { class: "follow", role: "button", "aria-label": "S'abonner" }, "+");
    fol.addEventListener("click", (e) => { e.stopPropagation(); doFollow(v); });
    authorBtn.appendChild(fol);
    const mk = (name, label, fn) => { const cnt = h("span", null, ""); const b = h("button", { class: "ic", "aria-label": label, onclick: fn }, ic(name)); return { w: h("div", { class: "a" }, b, cnt), cnt, b }; };
    const L = mk("heart", "J'aime", () => doLike(v, false)), C = mk("msg", "Commentaires", () => openComments(v)), B = mk("bm", "Enregistrer", () => doSave(v)), Sh = mk("share", "Partager", () => share(v)), M = mk("more", "Plus", () => openMore(v, n, onRemove));
    rail.append(authorBtn, L.w, C.w, B.w, Sh.w, M.w);
    Sh.cnt.textContent = "Partager"; M.cnt.textContent = "";
    // légende
    const desc = h("p", { onclick: (e) => e.currentTarget.classList.toggle("open") }, v.description || "");
    const cap = h("div", { class: "cap" },
      h("span", { class: "chip", style: "color:" + cat.c }, h("i"), cat.n),
      h("h3", null, v.title),
      h("div", { class: "u" }, h("a", { href: "#/u/" + encodeURIComponent(v.user_id) }, "@" + (v.profiles ? v.profiles.pseudo : "?")), " · " + (v.duration ? v.duration + " s · " : "") + ago(v.created_at)),
      v.description ? desc : null, v.gear ? h("span", { class: "gear" }, "▣ " + v.gear) : null);
    n.append(rail, cap, prog);
    // taps
    let last = 0, tt = null;
    tz.addEventListener("click", () => {
      const now = Date.now();
      if (now - last < 300) { clearTimeout(tt); last = 0; heart.classList.remove("go"); void heart.offsetWidth; heart.classList.add("go"); if (need() && !S.liked.has(v.id)) doLike(v, true); return; }
      last = now;
      tt = setTimeout(() => { if (!d.el) return; if (d.el.paused) { d.el.play().catch(() => { }); n.classList.remove("paused"); } else { d.el.pause(); n.classList.add("paused"); } }, 300);
    });
    n._refresh = () => {
      const liked = S.liked.has(v.id), saved = S.saved.has(v.id);
      L.w.classList.toggle("on", liked); L.cnt.textContent = fmtN(v.like_count); L.b.setAttribute("aria-pressed", liked);
      C.cnt.textContent = fmtN(v.comment_count); B.w.classList.toggle("on", saved); B.cnt.textContent = saved ? "Gardée" : "Garder";
      const mine = S.user && S.user.id === v.user_id, following = S.follows.has(v.user_id);
      fol.style.display = mine ? "none" : ""; fol.textContent = following ? "✓" : "+"; fol.classList.toggle("done", following);
    };
    n._refresh();
    return n;
  }
  const refreshAll = (uid) => document.querySelectorAll(".vid").forEach((n) => { if (n._refresh && (!uid || (n._v && n._v.user_id === uid))) n._refresh(); });

  async function doLike(v, fromDouble) {
    if (!need()) return;
    const was = S.liked.has(v.id); if (fromDouble && was) return;
    const apply = (on) => { on ? S.liked.add(v.id) : S.liked.delete(v.id); v.like_count = Math.max(0, (v.like_count || 0) + (on ? 1 : -1)); document.querySelectorAll(".vid").forEach((n) => { if (n._v && n._v.id === v.id) { if (n._v !== v) n._v.like_count = v.like_count; n._refresh(); } }); };
    apply(!was);
    const r = was ? await sb.from("likes").delete().eq("user_id", S.user.id).eq("video_id", v.id) : await sb.from("likes").insert({ user_id: S.user.id, video_id: v.id });
    if (r.error && r.error.code !== "23505") { apply(was); toast("Impossible pour le moment"); }
  }
  async function doSave(v) {
    if (!need()) return;
    const was = S.saved.has(v.id); was ? S.saved.delete(v.id) : S.saved.add(v.id); refreshAll();
    const r = was ? await sb.from("saves").delete().eq("user_id", S.user.id).eq("video_id", v.id) : await sb.from("saves").insert({ user_id: S.user.id, video_id: v.id });
    if (r.error && r.error.code !== "23505") { was ? S.saved.add(v.id) : S.saved.delete(v.id); refreshAll(); toast("Impossible pour le moment"); } else toast(was ? "Retirée de tes vidéos gardées" : "Vidéo gardée dans ton profil");
  }
  async function doFollow(v) {
    if (!need()) return;
    if (v.user_id === S.user.id) return;
    const was = S.follows.has(v.user_id); was ? S.follows.delete(v.user_id) : S.follows.add(v.user_id); refreshAll(v.user_id);
    const r = was ? await sb.from("follows").delete().eq("follower_id", S.user.id).eq("followee_id", v.user_id) : await sb.from("follows").insert({ follower_id: S.user.id, followee_id: v.user_id });
    if (r.error && r.error.code !== "23505") { was ? S.follows.add(v.user_id) : S.follows.delete(v.user_id); refreshAll(v.user_id); toast("Impossible pour le moment"); }
  }
  async function share(v) {
    const url = location.origin + location.pathname + "#/watch/" + v.id;
    try { if (navigator.share) { await navigator.share({ title: v.title, text: v.title + " sur TeraGram", url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); toast("Lien copié"); } catch (e) { toast(url); }
  }
  function openMore(v, node, onRemove) {
    let sh; const items = [];
    items.push(["user", "Voir le profil", () => { sh.close(); go("#/u/" + encodeURIComponent(v.user_id)); }]);
    items.push(["share", "Copier / partager le lien", () => { sh.close(); share(v); }]);
    const mine = S.user && S.user.id === v.user_id;
    if (!mine) items.push(["flag", "Signaler cette vidéo", () => { sh.close(); if (need()) openReport(v); }]);
    if (mine || isAdmin()) items.push(["trash", mine ? "Supprimer ma vidéo" : "Supprimer (modération)", async () => { sh.close(); if (await confirmSheet("Supprimer cette vidéo ?", "Elle disparaîtra pour tout le monde. C'est définitif.", "Supprimer", true)) deleteVideo(v, onRemove, node); }, true]);
    sh = sheet({ title: "Options", body: h("div", null, items.map((it) => h("button", { class: "menuitem" + (it[3] ? " danger" : ""), onclick: it[2] }, ic(it[0]), it[1]))) });
  }
  async function deleteVideo(v, onRemove, node) {
    const r = await sb.from("videos").delete().eq("id", v.id);
    if (r.error) { toast("Suppression impossible : " + mapErr(r.error)); return; }
    const paths = [v.video_path, v.poster_path].filter((p) => p && !String(p).startsWith("demo:"));
    if (paths.length) { try { await sb.storage.from("videos").remove(paths); } catch (e) { } }
    toast("Vidéo supprimée"); if (onRemove && node) onRemove(node);
  }
  function openReport(v) {
    const reasons = [["hors_sujet", "Hors-sujet (pas survie, bricolage, pêche, chasse ou culture)"], ["dangereux", "Dangereux ou illégal"], ["spam", "Spam ou publicité"], ["autre", "Autre"]];
    let pick = "hors_sujet"; const list = h("div"); const note = h("textarea", { maxlength: 300, placeholder: "Précision (facultatif)", style: "width:100%;min-height:60px;padding:10px;border-radius:10px;background:var(--card);border:1px solid var(--line);margin-top:6px" });
    const draw = () => { list.textContent = ""; reasons.forEach((r) => list.appendChild(h("button", { class: "radio" + (pick === r[0] ? " on" : ""), onclick: () => { pick = r[0]; draw(); } }, h("i"), r[1]))); }; draw();
    const send = h("button", { class: "btn" }, "Envoyer le signalement");
    const sh = sheet({ title: "Signaler", body: h("div", null, list, note), footer: send });
    send.addEventListener("click", async () => {
      send.disabled = true; const r = await sb.from("reports").insert({ video_id: v.id, user_id: S.user.id, reason: pick, note: note.value.trim() });
      if (r.error) { toast(mapErr(r.error)); send.disabled = false; return; } sh.close(); toast("Merci, le signalement est envoyé.");
    });
  }
  async function openComments(v) {
    const list = h("div", null, h("div", { style: "text-align:center;padding:20px" }, h("span", { class: "spin" })));
    const input = h("input", { placeholder: "Ajouter un commentaire…", maxlength: 300, "aria-label": "Ton commentaire", enterkeyhint: "send" });
    const send = h("button", { "aria-label": "Envoyer", disabled: true }, ic("send"));
    const foot = h("div", null, h("p", { class: "hint", style: "text-align:center;margin-bottom:8px" }, "Reste dans le sujet : survie, bricolage, pêche, chasse ou culture."), h("div", { class: "inp" }, input, send));
    let count = v.comment_count || 0;
    const sh = sheet({ title: count + " commentaire" + (count > 1 ? "s" : ""), body: list, footer: foot, full: true });
    const retitle = () => { sh.setTitle(count + " commentaire" + (count > 1 ? "s" : "")); document.querySelectorAll(".vid").forEach((n) => { if (n._v && n._v.id === v.id) { n._v.comment_count = count; n._refresh(); } }); v.comment_count = count; };
    const row = (c) => {
      const me = S.user && S.user.id === c.user_id;
      const del = (me || isAdmin()) ? h("button", { class: "x", "aria-label": "Supprimer ce commentaire", onclick: async () => { const r = await sb.from("comments").delete().eq("id", c.id); if (r.error) { toast("Suppression impossible"); return; } rowEl.remove(); count = Math.max(0, count - 1); retitle(); } }, "Supprimer") : null;
      const rowEl = h("div", { class: "cm" }, avatar(c.profiles, "sm"), h("div", { style: "min-width:0;flex:1" }, h("b", null, "@" + (c.profiles ? c.profiles.pseudo : "?"), c.user_id === v.user_id ? h("span", { class: "tag" }, "AUTEUR") : null), h("p", null, c.body), h("small", null, ago(c.created_at))), del);
      return rowEl;
    };
    const { data, error } = await sb.from("comments").select("*, profiles(pseudo, avatar_hue)").eq("video_id", v.id).order("created_at", { ascending: true }).limit(200);
    list.textContent = "";
    if (error) list.appendChild(h("p", { class: "hint", style: "text-align:center;padding:20px" }, "Impossible de charger les commentaires."));
    else if (!data.length) list.appendChild(h("p", { class: "hint", style: "text-align:center;padding:20px" }, "Pas encore de commentaire. Lance la discussion !"));
    else data.forEach((c) => list.appendChild(row(c)));
    input.addEventListener("input", () => { send.disabled = !input.value.trim(); });
    const post = async () => {
      const body = input.value.trim(); if (!body) return; if (!need()) { sh.close(); return; }
      send.disabled = true;
      const r = await sb.from("comments").insert({ video_id: v.id, user_id: S.user.id, body }).select("*, profiles(pseudo, avatar_hue)").single();
      if (r.error) { toast(mapErr(r.error)); send.disabled = false; return; }
      if (list.querySelector("p.hint")) list.textContent = "";
      list.appendChild(row(r.data)); input.value = ""; count++; retitle(); list.parentNode.scrollTop = list.parentNode.scrollHeight;
    };
    send.addEventListener("click", post); input.addEventListener("keydown", (e) => { if (e.key === "Enter") post(); });
  }

  // =====================================================================
  //  EXPLORER
  // =====================================================================
  function gridOf(list) {
    const g = h("div", { class: "grid" });
    list.forEach((v) => {
      const cat = CATS[v.category] || CATS.survie;
      g.appendChild(h("button", { class: "gi", "aria-label": v.title, onclick: () => { S.ctx = { list }; go("#/watch/" + encodeURIComponent(v.id)); } },
        h("img", { src: posterOf(v), alt: "", loading: "lazy" }), h("i", { class: "dot", style: "color:" + cat.c }), h("span", null, "♥ " + fmtN(v.like_count))));
    });
    return g;
  }
  async function explore() {
    const page = h("div", { class: "page" }); mount(page);
    page.appendChild(h("div", { class: "ttl" }, "Explorer"));
    const bn = demoBanner(); if (bn) page.appendChild(bn);
    const input = h("input", { type: "search", placeholder: "Chercher une vidéo ou un créateur…", "aria-label": "Recherche" });
    page.appendChild(h("label", { class: "srch" }, ic("search"), input));
    const results = h("div"), home = h("div"); page.append(results, home);
    // catégories
    const cats = h("div", { class: "cats" });
    CAT_KEYS.forEach((k, i) => {
      const cnt = h("small", null, CATS[k].tag), num = h("span", { class: "cn" }, "");
      cats.appendChild(h("button", { class: "cat hud" + (i === 4 ? " w" : ""), onclick: () => { S.cat = k; go("#/"); } }, h("img", { src: "tile-" + k + ".jpg", alt: "" }), h("div", { class: "lb" }, h("b", null, CATS[k].long), cnt), num));
      sb.from("videos").select("id", { count: "exact", head: true }).eq("category", k).then((r) => { num.textContent = (r.count || 0) + " ▶"; });
    });
    home.appendChild(cats);
    home.appendChild(h("div", { class: "sec" }, "Tendances cette semaine"));
    const tr = h("div", null, h("div", { style: "text-align:center;padding:16px" }, h("span", { class: "spin" }))); home.appendChild(tr);
    (async () => {
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      let r = await sb.from("videos").select("*, profiles(pseudo, avatar_hue)").gte("created_at", since).order("like_count", { ascending: false }).limit(12);
      if (!r.error && !r.data.length) r = await sb.from("videos").select("*, profiles(pseudo, avatar_hue)").order("like_count", { ascending: false }).limit(12);
      tr.textContent = "";
      if (r.error) tr.appendChild(h("p", { class: "hint" }, "Impossible de charger les tendances (" + mapErr(r.error) + ")."));
      else if (!r.data.length) tr.appendChild(h("p", { class: "hint" }, "Aucune vidéo pour le moment."));
      else { await markLiked(r.data); tr.appendChild(gridOf(r.data)); }
    })();
    let timer;
    input.addEventListener("input", () => {
      clearTimeout(timer); const q = clean(input.value);
      if (q.length < 2) { results.textContent = ""; home.style.display = ""; return; }
      timer = setTimeout(async () => {
        home.style.display = "none"; results.textContent = ""; results.appendChild(h("div", { style: "text-align:center;padding:16px" }, h("span", { class: "spin" })));
        const [vr, pr] = await Promise.all([
          sb.from("videos").select("*, profiles(pseudo, avatar_hue)").or("title.ilike.%" + q + "%,description.ilike.%" + q + "%").order("created_at", { ascending: false }).limit(30),
          sb.from("profiles").select("id, pseudo, bio, avatar_hue").ilike("pseudo", "%" + q + "%").limit(10),
        ]);
        if (clean(input.value) !== q) return; results.textContent = "";
        const users = pr.data || [], vids = vr.data || [];
        if (users.length) { results.appendChild(h("div", { class: "sec" }, "Créateurs")); const ul = h("div", { class: "ulist" }); users.forEach((u) => ul.appendChild(h("button", { class: "u", onclick: () => go("#/u/" + encodeURIComponent(u.id)) }, avatar(u), h("div", null, h("b", { class: "mono" }, "@" + u.pseudo), h("div", { class: "hint" }, u.bio || ""))))); results.appendChild(ul); }
        if (vids.length) { await markLiked(vids); results.appendChild(h("div", { class: "sec" }, "Vidéos")); results.appendChild(gridOf(vids)); }
        if (!users.length && !vids.length) results.appendChild(h("p", { class: "hint", style: "text-align:center;padding:24px" }, "Aucun résultat pour « " + q + " »."));
      }, 350);
    });
  }

  // =====================================================================
  //  PROFIL
  // =====================================================================
  const mine0 = (id) => !!(S.user && S.user.id === id);
  async function profile(id) {
    if (!id) { need(); return; }
    const page = h("div", { class: "page" }); mount(page);
    page.appendChild(h("div", { style: "text-align:center;padding:40px" }, h("span", { class: "spin" })));
    const pr = await sb.from("profiles").select("*").eq("id", id).maybeSingle();
    if (pr.error || !pr.data) { page.textContent = ""; const why = pr.error ? ("Erreur : " + (pr.error.message || pr.error.code || "inconnue") + (pr.error.code ? " (" + pr.error.code + ")" : "")) : "Aucune fiche de profil pour ce compte."; const row = h("div", { class: "empty" }, h("div", null, h("b", null, "Profil introuvable"), h("p", { class: "hint", style: "margin-top:10px;word-break:break-all" }, why), h("p", { class: "hint", style: "margin-top:6px;word-break:break-all" }, "Compte : " + (S.user ? S.user.email + " | " + S.user.id : "non connecté")), S.user && mine0(id) ? h("button", { class: "btn sm dark", style: "margin-top:14px", onclick: async () => { await sb.auth.signOut(); await loadMe(); toast("Déconnecté"); go("#/"); } }, "Se déconnecter et réessayer") : null)); page.appendChild(row); return; }
    const p = pr.data, mine = S.user && S.user.id === id;
    const [vr, fr, gr] = await Promise.all([
      sb.from("videos").select("*, profiles(pseudo, avatar_hue)").eq("user_id", id).order("created_at", { ascending: false }),
      sb.from("follows").select("*", { count: "exact", head: true }).eq("followee_id", id),
      sb.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", id),
    ]);
    const vids = vr.data || []; await markLiked(vids);
    let followers = fr.count || 0;
    const likesTot = vids.reduce((a, v) => a + (v.like_count || 0), 0);
    page.textContent = "";
    if (!mine) page.appendChild(h("button", { class: "back", onclick: () => { if (history.length > 1) history.back(); else location.hash = "#/"; } }, ic("back"), "Retour"));
    const bn = demoBanner(); if (bn && mine) page.appendChild(bn);
    const fcount = h("b", null, fmtN(followers));
    page.appendChild(h("div", { class: "ph" }, avatar(p, "lg"), h("div", { style: "min-width:0" }, h("div", { class: "ttl", style: "font-size:19px;word-break:break-all" }, "@" + p.pseudo), h("div", { class: "hint", style: "margin-top:4px" }, p.bio || (mine ? "Ajoute une courte présentation." : "")))));
    page.appendChild(h("div", { class: "stats" }, h("div", null, h("b", null, vids.length), h("small", null, "Vidéos")), h("div", null, fcount, h("small", null, "Abonnés")), h("div", null, h("b", null, fmtN(gr.count || 0)), h("small", null, "Abonnements")), h("div", null, h("b", null, fmtN(likesTot)), h("small", null, "J'aime"))));
    const counts = {}; vids.forEach((v) => { counts[v.category] = (counts[v.category] || 0) + 1; });
    const bd = h("div", { class: "badges" }); Object.keys(counts).sort((a, b) => counts[b] - counts[a]).forEach((k) => bd.appendChild(h("span", { class: "chip", style: "color:" + CATS[k].c }, h("i"), CATS[k].n + " · " + counts[k]))); if (bd.children.length) page.appendChild(bd);
    if (mine) {
      const row = h("div", { class: "row", style: "flex-wrap:wrap;margin-bottom:6px" },
        h("button", { class: "btn sm dark", onclick: () => editBio(p, () => profile(id)) }, "Modifier mon profil"),
        h("button", { class: "btn sm dark", onclick: openSettings }, "Réglages"),
        isAdmin() ? h("a", { class: "btn sm ghost", href: "#/admin", style: "text-decoration:none" }, "Modération") : null,
        h("button", { class: "btn sm danger", onclick: async () => { await sb.auth.signOut(); await loadMe(); toast("Déconnecté"); go("#/"); } }, "Se déconnecter"));
      page.appendChild(row);
      page.appendChild(h("p", { class: "hint", style: "margin:8px 0" }, p.is_admin ? "Tu es administrateur : tu peux modérer les signalements." : ""));
    } else {
      const fb = h("button", { class: "btn", style: "margin:4px 0 6px" }); const upd = () => { const on = S.follows.has(id); fb.textContent = on ? "Abonné ✓" : "S'abonner"; fb.classList.toggle("ghost", on); };
      upd(); fb.addEventListener("click", async () => { if (!need()) return; const was = S.follows.has(id); was ? S.follows.delete(id) : S.follows.add(id); followers += was ? -1 : 1; fcount.textContent = fmtN(followers); upd(); const r = was ? await sb.from("follows").delete().eq("follower_id", S.user.id).eq("followee_id", id) : await sb.from("follows").insert({ follower_id: S.user.id, followee_id: id }); if (r.error && r.error.code !== "23505") { was ? S.follows.add(id) : S.follows.delete(id); followers += was ? 1 : -1; fcount.textContent = fmtN(followers); upd(); toast("Impossible pour le moment"); } });
      page.appendChild(fb);
    }
    // onglets
    let tab = "videos"; const seg = h("div", { class: "seg", role: "tablist" }); const body = h("div");
    const draw = async () => {
      seg.textContent = ""; [["videos", "Vidéos"]].concat(mine ? [["saved", "Gardées"]] : []).forEach((t) => seg.appendChild(h("button", { role: "tab", class: tab === t[0] ? "on" : "", onclick: () => { tab = t[0]; draw(); } }, t[1])));
      body.textContent = "";
      if (tab === "videos") { if (!vids.length) body.appendChild(h("p", { class: "hint", style: "text-align:center;padding:24px" }, mine ? "Tu n'as pas encore publié de vidéo." : "Aucune vidéo publiée.")); else body.appendChild(gridOf(vids)); if (mine && !vids.length) body.appendChild(h("a", { class: "btn", href: "#/publish", style: "text-decoration:none" }, "Publier ma première vidéo")); }
      else {
        const ids = Array.from(S.saved); if (!ids.length) { body.appendChild(h("p", { class: "hint", style: "text-align:center;padding:24px" }, "Appuie sur le marque-page d'une vidéo pour la garder ici.")); return; }
        const r = await sb.from("videos").select("*, profiles(pseudo, avatar_hue)").in("id", ids); await markLiked(r.data || []); body.appendChild(gridOf(r.data || []));
      }
    };
    page.append(seg, body); draw();
  }
  function editBio(p, done) {
    const t = h("textarea", { maxlength: 160, style: "width:100%;min-height:90px;padding:12px;border-radius:11px;background:var(--card);border:1px solid var(--line)" }); t.value = p.bio || "";
    const save = h("button", { class: "btn" }, "Enregistrer");
    let pick = avIdx(p); const grid = h("div", { class: "avgrid" });
    const drawAv = () => { grid.textContent = ""; for (let i = 0; i < 9; i++) grid.appendChild(h("button", { type: "button", class: "avp" + (i === pick ? " on" : ""), "aria-label": "Avatar " + (i + 1), style: avStyle(i), onclick: () => { pick = i; drawAv(); } })); };
    drawAv();
    const sh = sheet({ title: "Mon profil", body: h("div", null, h("p", { class: "hint", style: "margin-bottom:8px" }, "Ton avatar"), grid, h("p", { class: "hint", style: "margin:12px 0 6px" }, "Ta bio"), t, h("p", { class: "hint" }, "160 caractères maximum.")), footer: save });
    save.addEventListener("click", async () => { save.disabled = true; const r = await sb.from("profiles").update({ bio: t.value.trim(), avatar_hue: pick }).eq("id", p.id); if (r.error) { toast(mapErr(r.error)); save.disabled = false; return; } if (S.profile) { S.profile.bio = t.value.trim(); S.profile.avatar_hue = pick; } sh.close(); toast("Profil enregistré"); done(); });
  }

  // =====================================================================
  //  RÉGLAGES SERVEUR
  // =====================================================================
  function openSettings() {
    const body = h("div");
    if (LIVE) {
      let host = ""; try { host = new URL(CFG.url).host; } catch (e) { }
      body.append(h("div", { class: "ok" }, "Connecté à ton serveur : " + host), h("p", { class: "hint", style: "margin-bottom:12px" }, "Les comptes et les vidéos sont enregistrés en ligne."));
      if (localStorage.getItem("tg-cfg")) body.appendChild(h("button", { class: "btn dark", onclick: () => { localStorage.removeItem("tg-cfg"); location.reload(); } }, "Revenir au mode démo"));
    } else {
      const u = h("input", { placeholder: "https://xxxx.supabase.co", autocapitalize: "off", autocorrect: "off", spellcheck: "false" }), k = h("input", { placeholder: "Clé publique (anon ou publishable)", autocapitalize: "off", autocorrect: "off", spellcheck: "false" });
      body.append(h("p", { style: "margin-bottom:12px;color:var(--mu)" }, "Colle l'adresse de ton projet Supabase et sa clé publique pour passer en mode réel."), h("label", { class: "fld" }, h("span", null, "Adresse du projet"), u), h("label", { class: "fld" }, h("span", null, "Clé publique"), k));
      const go2 = h("button", { class: "btn", onclick: () => { const url = u.value.trim().replace(/\/+$/, ""), key = k.value.trim(); if (!/^https:\/\/.+/.test(url) || key.length < 20) { toast("Adresse ou clé invalide"); return; } localStorage.setItem("tg-cfg", JSON.stringify({ url, key })); location.reload(); } }, "Connecter");
      body.appendChild(go2);
      body.appendChild(h("button", { class: "btn dark", style: "margin-top:10px", onclick: () => { TG_DEMO.reset(); } }, "Remettre la démo à zéro"));
    }
    sheet({ title: "Réglages", body });
  }

  // =====================================================================
  //  COMPTE : connexion / inscription
  // =====================================================================
  function authView() {
    const page = h("div", { class: "page nonav authp" }); mount(page);
    let mode = "login";
    const box = h("div");
    page.append(h("div", { class: "hero" }, h("img", { src: "lockup.png", class: "lk", alt: "TeraGram" })), h("p", { class: "hint", style: "text-align:center;margin:4px 0 14px" }, "La communauté des passionnés de nature et de savoir-faire"));
    const bn = demoBanner(); if (bn) page.appendChild(bn);
    page.appendChild(box);
    const draw = () => {
      box.textContent = "";
      const seg = h("div", { class: "seg" }, h("button", { class: mode === "login" ? "on" : "", onclick: () => { mode = "login"; draw(); } }, "Connexion"), h("button", { class: mode === "signup" ? "on" : "", onclick: () => { mode = "signup"; draw(); } }, "Créer un compte"));
      const email = h("input", { type: "email", autocomplete: "email", inputmode: "email", required: true, autocapitalize: "off" });
      const pass = h("input", { type: "password", autocomplete: mode === "login" ? "current-password" : "new-password", required: true, minlength: 6 });
      const pseudo = h("input", { type: "text", autocomplete: "username", maxlength: 20, autocapitalize: "off", spellcheck: "false", placeholder: "ex : marc_riviere" });
      const msg = h("div"); const sub = h("button", { class: "btn", type: "submit" }, mode === "login" ? "Se connecter" : "Créer mon compte");
      const form = h("form", { novalidate: "" }, seg,
        mode === "signup" ? h("label", { class: "fld" }, h("span", null, "Pseudo"), pseudo, h("small", null, "3 à 20 caractères : lettres, chiffres, _ et .")) : null,
        h("label", { class: "fld" }, h("span", null, "E-mail"), email), h("label", { class: "fld" }, h("span", null, "Mot de passe"), pass, mode === "signup" ? h("small", null, "6 caractères minimum.") : null), msg, sub);
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); msg.textContent = ""; const em = email.value.trim(), pw = pass.value;
        if (!em || !pw) { msg.appendChild(h("div", { class: "err" }, "Remplis l'e-mail et le mot de passe.")); return; }
        let ps = pseudo.value.trim().toLowerCase();
        if (mode === "signup" && !/^[a-z0-9_.]{3,20}$/.test(ps)) { msg.appendChild(h("div", { class: "err" }, "Pseudo : 3 à 20 caractères, lettres minuscules, chiffres, _ ou .")); return; }
        sub.disabled = true; sub.textContent = "Un instant…";
        const r = mode === "login" ? await sb.auth.signInWithPassword({ email: em, password: pw }) : await sb.auth.signUp({ email: em, password: pw, options: { data: { pseudo: ps } } });
        if (r.error) { msg.appendChild(h("div", { class: "err" }, mapErr(r.error))); sub.disabled = false; sub.textContent = mode === "login" ? "Se connecter" : "Créer mon compte"; return; }
        if (!r.data.session) { msg.appendChild(h("div", { class: "ok" }, "Compte créé ! Confirme ton e-mail (regarde ta boîte), puis reviens te connecter.")); sub.disabled = false; sub.textContent = "Créer mon compte"; return; }
        await loadMe();
        if (mode === "signup" && S.profile && S.profile.pseudo !== ps) toast("Pseudo déjà pris : tu es @" + S.profile.pseudo);
        else toast("Bienvenue sur TeraGram !");
        const to = S.after || "#/"; S.after = null; go(to);
      });
      box.appendChild(form);
      box.appendChild(h("div", { class: "row", style: "justify-content:space-between;margin-top:14px" }, h("a", { href: "#/", style: "color:var(--mu);font-size:13px" }, "Continuer sans compte"), h("button", { style: "color:var(--mu);font-size:12px", onclick: openSettings }, "Réglages serveur")));
    };
    draw();
  }

  // =====================================================================
  //  PUBLIER
  // =====================================================================
  function capturePoster(file) {
    return new Promise((res) => {
      const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; const url = URL.createObjectURL(file); v.src = url;
      const fin = (b) => { URL.revokeObjectURL(url); res(b); }; const to = setTimeout(() => fin(null), 6000);
      v.addEventListener("error", () => { clearTimeout(to); fin(null); });
      v.addEventListener("loadedmetadata", () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 3); } catch (e) { clearTimeout(to); fin(null); } });
      v.addEventListener("seeked", () => {
        try {
          const w = 480, sc = Math.min(1, w / (v.videoWidth || w)), cv = document.createElement("canvas"); cv.width = Math.round((v.videoWidth || 480) * sc); cv.height = Math.round((v.videoHeight || 640) * sc);
          cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height); cv.toBlob((b) => { clearTimeout(to); fin(b); }, "image/jpeg", 0.8);
        } catch (e) { clearTimeout(to); fin(null); }
      }, { once: true });
    });
  }
  const canCompress = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && (window.AudioContext || window.webkitAudioContext));
  async function compressVideo(file, onp) {
    const url = URL.createObjectURL(file); const v = document.createElement("video"); v.src = url; v.playsInline = true; v.preload = "auto"; v.muted = false; v.volume = 1;
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error("Lecture de la vidéo impossible")); });
    const W0 = v.videoWidth, H0 = v.videoHeight, sc = Math.min(1, 720 / Math.min(W0, H0)), W = Math.round(W0 * sc / 2) * 2, H = Math.round(H0 * sc / 2) * 2;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const cx = cv.getContext("2d"); const stream = cv.captureStream(30); let ac = null;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach((t) => stream.addTrack(t)); } catch (e) { }
    const mt = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 2200000, audioBitsPerSecond: 96000 }); const chunks = []; rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((r) => { rec.onstop = r; }); let raf; const draw = () => { cx.drawImage(v, 0, 0, W, H); onp(v.duration ? v.currentTime / v.duration : 0); raf = requestAnimationFrame(draw); };
    let lock = null; try { if (navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch (e) { }
    rec.start(1000); await v.play(); draw(); await new Promise((r) => { v.onended = r; });
    cancelAnimationFrame(raf); rec.stop(); await stopped; try { ac && ac.close(); } catch (e) { } try { lock && lock.release(); } catch (e) { } URL.revokeObjectURL(url);
    const out = new File([new Blob(chunks, { type: "video/webm" })], "video.webm", { type: "video/webm" }); out._dur = v.duration || 0; return out;
  }

  function publish() {
    if (!need()) return;
    const st = { file: null, dur: 0, poster: null, cat: null, ok: false, busy: false, tooBig: false };
    const page = h("div", { class: "page" }); mount(page);
    page.appendChild(h("div", { class: "ttl", style: "margin-bottom:12px" }, "Nouvelle vidéo"));
    const bn = demoBanner(); if (bn) page.appendChild(bn);
    const zone = h("div"), form = h("div"), msg = h("div"); page.append(zone, msg, form);
    const f1 = h("input", { type: "file", accept: "video/*", style: "display:none", id: "f-pick" }), f2 = h("input", { type: "file", accept: "video/*", capture: "environment", style: "display:none", id: "f-cam" }); page.append(f1, f2);
    let prevUrl = null; S.cleanup.push(() => { if (prevUrl) URL.revokeObjectURL(prevUrl); });
    const err = (t) => { msg.textContent = ""; if (t) msg.appendChild(h("div", { class: "err", role: "alert" }, t)); };

    const title = h("input", { maxlength: 100, placeholder: "ex : Allumer un feu sous la pluie", "aria-label": "Titre" }), desc = h("textarea", { maxlength: 500, placeholder: "Quelques mots, #hashtags…" }), gear = h("input", { maxlength: 200, placeholder: "ex : canne 2,10 m · tresse 8/100" });
    const tiles = h("div", { class: "tiles" }); const chk = h("button", { class: "check", type: "button", role: "checkbox", "aria-checked": "false" }, h("i"), h("span", null, "Je confirme que cette vidéo parle de survie, bricolage, pêche, chasse ou culture, et qu'elle respecte la loi. Les contenus hors-sujet sont refusés ou supprimés."));
    const pubBtn = h("button", { class: "btn" }, "Publier"); const prog = h("div");
    const valid = () => st.file && !st.tooBig && st.cat && title.value.trim().length >= 3 && st.ok && !st.busy;
    const missing = () => { const m = []; if (!st.file) m.push("ajoute une vidéo"); else if (st.tooBig) m.push("la vidéo est trop lourde (compresse-la ou raccourcis-la)"); if (!st.cat) m.push("choisis une catégorie"); if (title.value.trim().length < 3) m.push("écris un titre (3 lettres minimum)"); if (!st.ok) m.push("coche la case de confirmation juste au-dessus du bouton"); return m; };
    const upd = () => { pubBtn.disabled = !!st.busy; pubBtn.style.opacity = valid() ? "" : ".55"; };
    const drawTiles = () => { tiles.textContent = ""; CAT_KEYS.forEach((k, i) => tiles.appendChild(h("button", { type: "button", class: "tile hud" + (st.cat === k ? " sel" : "") + (i === 4 ? " wide" : ""), style: st.cat === k ? "color:" + CATS[k].c : "", onclick: () => { st.cat = k; drawTiles(); upd(); } }, ic(CATS[k].i, ""), h("div", null, CATS[k].long, h("small", null, CATS[k].tag))))); };
    drawTiles();
    chk.addEventListener("click", () => { st.ok = !st.ok; chk.classList.toggle("on", st.ok); chk.setAttribute("aria-checked", st.ok); chk.firstChild.textContent = st.ok ? "✓" : ""; upd(); });
    [title].forEach((i) => i.addEventListener("input", upd));
    form.append(h("div", { class: "lab", style: "margin:4px 0 8px" }, "Catégorie · obligatoire"), tiles,
      h("label", { class: "fld" }, h("span", null, "Titre"), title), h("label", { class: "fld" }, h("span", null, "Description (facultatif)"), desc),
      h("label", { class: "fld" }, h("span", null, "Matériel utilisé (facultatif)"), gear), chk, prog, pubBtn, h("p", { class: "hint", style: "text-align:center;margin-top:10px" }, "Ne filme pas de lieu précis sensible. Aucune adresse n'est enregistrée."));
    form.style.display = "none";

    function drawDrop() {
      zone.textContent = "";
      zone.appendChild(h("div", { class: "drop hud" }, ic("video"), h("div", null, h("b", { style: "font-family:var(--ff-d);letter-spacing:.06em" }, "Ajoute ta vidéo"), h("p", { class: "hint", style: "margin-top:4px" }, MAX_SEC + " secondes maximum · " + MAX_MB + " Mo maximum · MP4, MOV ou WebM")),
        h("div", { class: "row", style: "width:100%" }, h("button", { class: "btn", onclick: () => f1.click() }, "Choisir"), h("button", { class: "btn ghost", onclick: () => f2.click() }, "Filmer"))));
    }
    function showPreview() {
      zone.textContent = "";
      const vid = h("video", { src: prevUrl, controls: true, playsinline: "", muted: "", preload: "metadata" });
      zone.append(h("div", { class: "prev" }, vid), h("div", { class: "row", style: "justify-content:space-between;margin-bottom:12px" }, h("span", { class: "hint mono" }, st.file.name.slice(0, 28) + " · " + (st.file.size / 1e6).toFixed(1) + " Mo · " + Math.round(st.dur) + " s"), h("button", { class: "btn sm dark", onclick: reset }, "Changer")));
    }
    function reset() { st.file = null; st.poster = null; st.tooBig = false; if (prevUrl) { URL.revokeObjectURL(prevUrl); prevUrl = null; } form.style.display = "none"; err(""); drawDrop(); upd(); }
    async function onFile(file) {
      err(""); if (!file) return;
      if (!/^video\//.test(file.type) && !/\.(mp4|mov|webm|m4v)$/i.test(file.name)) { err("Ce fichier n'est pas une vidéo."); return; }
      if (prevUrl) URL.revokeObjectURL(prevUrl); prevUrl = URL.createObjectURL(file);
      const meta = await new Promise((res) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => res({ d: v.duration }); v.onerror = () => res(null); v.src = prevUrl; setTimeout(() => res(null), 8000); });
      if (!meta) { err("Impossible de lire cette vidéo sur cet appareil. Essaie une vidéo MP4."); URL.revokeObjectURL(prevUrl); prevUrl = null; return; }
      if (isFinite(meta.d) && meta.d > MAX_SEC + 1) { err("Vidéo trop longue : " + Math.round(meta.d) + " s. Maximum " + MAX_SEC + " secondes."); URL.revokeObjectURL(prevUrl); prevUrl = null; return; }
      st.file = file; st.dur = isFinite(meta.d) && meta.d > 0 ? meta.d : (file._dur || 0); st.tooBig = file.size > MAX_MB * 1e6; showPreview(); form.style.display = "";
      if (st.tooBig) {
        const box = h("div", { class: "err" }, "Cette vidéo pèse " + (file.size / 1e6).toFixed(0) + " Mo (maximum " + MAX_MB + " Mo). ", canCompress() ? "Tu peux la compresser automatiquement : ça prend à peu près la durée de la vidéo, garde l'écran allumé." : "Filme en qualité moyenne (720p) ou choisis une vidéo plus courte.");
        if (canCompress()) {
          const b = h("button", { class: "btn", style: "margin-top:10px" }, "Compresser la vidéo");
          b.addEventListener("click", async () => {
            b.disabled = true; const bar = h("div", { class: "bar" }, h("i")); box.appendChild(bar); const lab = h("p", { class: "hint" }, "Compression… 0 %"); box.appendChild(lab);
            try { const out = await compressVideo(file, (p) => { bar.firstChild.style.width = Math.round(p * 100) + "%"; lab.textContent = "Compression… " + Math.round(p * 100) + " %"; });
              if (out.size > MAX_MB * 1e6) { err("Même compressée, la vidéo reste trop lourde. Coupe-la ou raccourcis-la."); return; }
              await onFile(out); toast("Vidéo compressée : " + (out.size / 1e6).toFixed(1) + " Mo"); } catch (e) { err("Compression impossible : " + mapErr(e)); }
          });
          box.appendChild(b);
        }
        msg.textContent = ""; msg.appendChild(box);
      }
      st.poster = await capturePoster(file); upd();
    }
    f1.addEventListener("change", () => { onFile(f1.files[0]); f1.value = ""; }); f2.addEventListener("change", () => { onFile(f2.files[0]); f2.value = ""; });
    drawDrop();

    pubBtn.addEventListener("click", async () => {
      prog.textContent = ""; const miss = missing(); if (miss.length) { prog.appendChild(h("div", { class: "err", role: "alert" }, "Pour publier : " + miss.join(" · ") + ".")); toast("Il manque quelque chose : voir au-dessus du bouton"); return; }
      st.busy = true; upd(); err(""); const t0 = Date.now();
      const bar = h("div", { class: "bar ind" }, h("i")), lab = h("p", { class: "hint", style: "text-align:center" }, "Envoi en cours… ne ferme pas l'app."); prog.append(bar, lab);
      const tick = setInterval(() => { lab.textContent = "Envoi en cours… " + Math.round((Date.now() - t0) / 1000) + " s · ne ferme pas l'app."; }, 1000);
      const base = S.user.id + "/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ct = st.file.type || (/\.mov$/i.test(st.file.name) ? "video/quicktime" : "video/mp4");
      const ext = /webm/.test(ct) ? "webm" : /quicktime/.test(ct) ? "mov" : "mp4", vp = base + "." + ext, pp = st.poster ? base + ".jpg" : null; const up = [];
      try {
        let r = await sb.storage.from("videos").upload(vp, st.file, { contentType: ct, cacheControl: "31536000", upsert: false }); if (r.error) throw r.error; up.push(vp);
        if (pp) { const r2 = await sb.storage.from("videos").upload(pp, st.poster, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false }); if (r2.error) { /* l'image est facultative */ } else up.push(pp); }
        const row = { user_id: S.user.id, category: st.cat, title: title.value.trim(), description: desc.value.trim(), gear: gear.value.trim(), video_path: vp, poster_path: up.includes(pp) ? pp : null, duration: Math.round(st.dur) || null };
        const ins = await sb.from("videos").insert(row).select("*, profiles(pseudo, avatar_hue)").single(); if (ins.error) throw ins.error;
        clearInterval(tick); toast("Vidéo publiée !"); S.ctx = { list: [ins.data] }; go("#/watch/" + encodeURIComponent(ins.data.id));
      } catch (e) {
        clearInterval(tick); if (up.length) { try { await sb.storage.from("videos").remove(up); } catch (x) { } }
        prog.textContent = ""; st.busy = false; upd(); err("Publication impossible : " + mapErr(e));
      }
    });
  }

  // =====================================================================
  //  FICHES (hors-ligne)
  // =====================================================================
  const FICHES = [
    { id: "feu-pluie", cat: "survie", title: "Allumer un feu sous la pluie", min: 3, intro: "Le secret : du bois sec, un petit foyer protégé et de la patience.", steps: ["Cherche du bois mort encore sur l'arbre ou en hauteur : il est plus sec que celui qui traîne au sol. Fends-le : l'intérieur reste sec.", "Prépare l'amorce : écorce de bouleau, brindilles très fines, copeaux (bâtons « plumés ») avec ton couteau.", "Fais une plateforme de bûches ou de pierres pour isoler le foyer du sol mouillé, à l'abri du vent.", "Allume l'amorce (briquet ou ferrocérium), puis construis un petit tipi de brindilles autour.", "Ajoute du bois de plus en plus gros, lentement. N'étouffe pas la flamme.", "Garde ton bois à sécher près du feu. Éteins complètement à la fin : noie les braises, remue, retouche à la main."], tip: "Ne fais jamais de feu sous des branches basses ni près d'une tente. Vérifie les interdictions locales (arrêtés préfectoraux en été)." },
    { id: "eau", cat: "survie", title: "Rendre l'eau potable", min: 4, intro: "Une eau claire n'est pas forcément saine. Traite toujours l'eau de rivière, de lac ou de source inconnue.", steps: ["Prends l'eau la plus claire possible, en amont des animaux et de tout campement.", "Filtre grossièrement avec un tissu propre pour retirer les débris.", "Fais bouillir à gros bouillons pendant au moins 1 minute (3 minutes au-dessus de 2000 m d'altitude).", "Alternatives : pastilles ou gouttes de traitement (suis la notice), ou filtre de randonnée adapté (0,1 à 0,2 micron).", "Laisse refroidir et garde l'eau dans un récipient propre et fermé."], tip: "Le charbon de bois seul n'élimine pas les microbes : il améliore le goût, il ne rend pas l'eau potable." },
    { id: "nord", cat: "survie", title: "Trouver le nord sans boussole", min: 3, intro: "Trois méthodes simples, dans l'hémisphère nord.", steps: ["Montre à aiguilles : pointe l'aiguille des heures vers le soleil. Le sud est à mi-chemin entre cette aiguille et le chiffre 12 (le chiffre 1 en heure d'été).", "Bâton d'ombre : plante un bâton droit, marque le bout de son ombre. Attends 15 minutes, marque à nouveau. La ligne entre les deux marques va de l'ouest (1re marque) à l'est.", "La nuit : repère la Grande Ourse, prolonge 5 fois la distance entre ses deux étoiles de bord : tu arrives à l'étoile polaire, qui indique le nord."], tip: "Ces méthodes donnent une direction approximative. Prends toujours une carte et une vraie boussole en randonnée." },
    { id: "abri", cat: "survie", title: "Un abri en 20 minutes avec une bâche", min: 4, intro: "Le plus simple : une ligne, une bâche, six piquets.", steps: ["Choisis un terrain plat et surélevé. Évite les fonds de vallon, les lits de rivière et les arbres morts ou fragiles.", "Tends une cordelette entre deux arbres, à hauteur de poitrine.", "Jette la bâche sur la corde, tire les coins vers le sol en pente, côté au vent.", "Plante les piquets, tends bien : l'eau doit ruisseler, pas s'accumuler.", "Isole le sol avec des branches de résineux ou des feuilles sèches : le froid vient surtout d'en dessous."], tip: "Ouvre l'abri dos au vent, mais ne fais jamais de feu à l'intérieur." },
    { id: "regle-3", cat: "survie", title: "Les priorités : la règle des 3", min: 2, intro: "Ce qui tue le plus vite passe en premier.", steps: ["3 minutes sans air : écarte-toi de tout danger immédiat (eau, fumée, chute).", "3 heures sans protection par temps extrême : abri, vêtements secs, chaleur.", "3 jours sans eau : trouve et traite de l'eau.", "3 semaines sans nourriture : c'est la dernière priorité.", "Signal de détresse : 3 sifflements, 3 feux ou 3 éclats de lumière répétés. En France, appelle le 112."], tip: "Prévenir quelqu'un de ton itinéraire et de ton heure de retour est la meilleure technique de survie." },
    { id: "palomar", cat: "peche", title: "Le nœud palomar", min: 1, intro: "Le nœud qui ne glisse pas. À savoir par cœur.", steps: ["Double le fil sur environ 15 cm et passe la boucle dans l'œillet de l'hameçon.", "Fais un nœud simple, lâche, avec le fil doublé (sans serrer).", "Passe tout l'hameçon dans la grande boucle qui reste.", "Mouille le nœud avec un peu de salive ou d'eau.", "Serre doucement en tirant sur le fil et sur les deux brins, puis coupe l'excédent."], tip: "Fonctionne très bien avec la tresse. Teste toujours en tirant fort avant de pêcher." },
    { id: "cuiller", cat: "peche", title: "Choisir sa cuiller en rivière", min: 2, intro: "Pour la truite, la taille et la couleur se choisissent selon l'eau.", steps: ["Eau claire : petites cuillers (n°0 à 2), couleurs naturelles (argent, cuivre).", "Eau trouble ou crue : plus grosses, brillantes ou colorées pour être vues.", "Lance légèrement en travers du courant, puis ramène lentement pour que la cuiller tourne bien.", "Varie la vitesse et la profondeur jusqu'à trouver ce qui marche aujourd'hui."], tip: "Vérifie le permis, les périodes, les tailles légales et les parcours autorisés avant de pêcher." },
    { id: "equerre", cat: "bricolage", title: "Tracer un angle droit : 3-4-5", min: 1, intro: "Sans équerre, la géométrie te sauve.", steps: ["Marque 30 cm sur un premier côté depuis le coin.", "Marque 40 cm sur le second côté, depuis le même coin.", "Mesure la diagonale entre les deux marques : elle doit faire exactement 50 cm.", "Si ce n'est pas le cas, bouge un côté jusqu'à obtenir 50 cm : l'angle est droit."], tip: "Marche à toute échelle : 3-4-5, 60-80-100, 1,5-2-2,5 mètres pour une dalle ou une cabane." },
    { id: "mi-bois", cat: "bricolage", title: "Assemblage à mi-bois", min: 5, intro: "Solide, simple, sans quincaillerie.", steps: ["Pose les deux pièces à plat l'une sur l'autre et trace la largeur de croisement.", "Marque la moitié de l'épaisseur sur chaque pièce.", "Scie les traits de côté, puis enlève le bois entre les traits au ciseau à bois.", "Vérifie à blanc : les pièces doivent s'emboîter à fleur.", "Colle à la colle à bois, serre avec des serre-joints, laisse sécher 24 h."], tip: "Coupe toujours à l'extérieur du trait : tu peux enlever du bois, pas en remettre." },
    { id: "couteau", cat: "bricolage", title: "Affûter un couteau sans pierre", min: 3, intro: "Le dessous non émaillé d'un bol ou d'une tasse en céramique fait une pierre de secours.", steps: ["Retourne le bol : repère l'anneau brut, sans émail, sous le fond.", "Garde un angle constant d'environ 20° entre la lame et la céramique.", "Tire la lame comme si tu voulais trancher une fine couche, du talon vers la pointe, 10 fois d'un côté.", "Fais la même chose de l'autre côté, avec des passes de plus en plus légères.", "Teste sur une feuille de papier ou une tomate."], tip: "Éloigne toujours le tranchant de toi et de tes doigts. Pose le bol sur un chiffon antidérapant." },
    { id: "securite-chasse", cat: "chasse", title: "Sécurité au poste : les règles d'or", min: 4, intro: "La sécurité n'est pas négociable. Ces règles s'appliquent à tout moment.", steps: ["Considère toute arme comme chargée, tout le temps.", "Garde le canon dans une direction sûre. Doigt hors de la détente tant que tu n'es pas prêt à tirer.", "Identifie clairement la cible et ce qu'il y a derrière avant de tirer. Jamais de tir sans visibilité.", "Arme déchargée pour franchir un obstacle, monter dans un véhicule ou revenir au rendez-vous.", "Porte un vêtement ou un gilet visible (fluo). Respecte les consignes du responsable de battue."], tip: "Respecte ton permis, les dates d'ouverture et les règlements locaux. En cas de doute, ne tire pas." },
    { id: "traces", cat: "chasse", title: "Lire les traces de cervidés", min: 3, intro: "Observer, c'est déjà chasser. Et ça ne dérange pas les animaux.", steps: ["L'empreinte du cerf ou du chevreuil est fendue en deux onglons pointus.", "Plus l'empreinte est grande et profonde, plus l'animal est lourd.", "Les frottis sur les jeunes arbres (écorce arrachée) signalent un mâle.", "Les laissées (crottes) fraîches sont foncées et brillantes : l'animal est passé récemment.", "Note le sens des empreintes et les coulées (sentiers) pour comprendre où l'animal va."], tip: "Reste discret, prends le vent de face et évite de marcher sur les traces que tu étudies." },
    { id: "pierre-seche", cat: "culture", title: "Reconnaître la pierre sèche", min: 2, intro: "Un savoir-faire inscrit au patrimoine immatériel de l'UNESCO depuis 2018.", steps: ["Un mur en pierre sèche n'a pas de mortier : les pierres tiennent par leur calage et leur poids.", "Regarde le « fruit » : le mur est légèrement incliné vers l'intérieur pour résister à la poussée.", "Les grandes pierres qui traversent le mur (boutisses) l'attachent d'un côté à l'autre.", "Les petites pierres de calage, glissées dans les vides, bloquent chaque élément.", "Les cabanes et abris de pierre sèche (capitelles, bories) servaient aux bergers et aux vignerons."], tip: "Ne déplace jamais les pierres d'un mur ancien : ce sont des monuments." },
  ];
  const ficheArt = (f) => art(f.cat, ARTSEED[f.cat] + 1 + (FICHES.indexOf(f) % 4) * 9);
  function fiches() {
    const page = h("div", { class: "page" }); mount(page);
    page.appendChild(h("div", { class: "ttl" }, "Fiches"));
    const ban = h("div", { class: "ban" + (navigator.onLine ? " on" : "") }, h("div", { class: "dot" }), h("div", null, h("b", null, navigator.onLine ? "Disponibles sans réseau" : "Mode hors-ligne actif"), navigator.onLine ? "Ces fiches sont enregistrées dans l'app : tu peux les lire sans Internet." : "Pas de réseau : tes fiches restent lisibles."));
    page.appendChild(ban);
    let cat = "all"; const seg = h("div", { class: "seg", style: "overflow-x:auto" }), list = h("div");
    const draw = () => {
      seg.textContent = ""; [["all", "Toutes"]].concat(CAT_KEYS.map((k) => [k, CATS[k].n])).forEach((t) => seg.appendChild(h("button", { class: cat === t[0] ? "on" : "", style: "flex:none;padding:9px 12px", onclick: () => { cat = t[0]; draw(); } }, t[1])));
      list.textContent = ""; FICHES.filter((f) => cat === "all" || f.cat === cat).forEach((f) => list.appendChild(h("button", { class: "fi hud", onclick: () => go("#/fiche/" + f.id) }, h("div", { class: "th" }, h("img", { src: ficheArt(f), alt: "" })), h("div", { style: "min-width:0" }, h("h4", null, f.title), h("p", { style: "color:" + CATS[f.cat].c }, CATS[f.cat].n.toUpperCase() + " · " + f.min + " min de lecture")))));
    };
    page.append(seg, list); draw();
  }
  function ficheDetail(id) {
    const f = FICHES.find((x) => x.id === id); const page = h("div", { class: "page" }); mount(page);
    if (!f) { page.appendChild(h("a", { href: "#/fiches", class: "back" }, ic("back"), "Fiches")); page.appendChild(h("p", null, "Fiche introuvable.")); return; }
    page.append(h("a", { href: "#/fiches", class: "back", style: "text-decoration:none" }, ic("back"), "Fiches"), h("span", { class: "chip", style: "color:" + CATS[f.cat].c }, h("i"), CATS[f.cat].n),
      h("h1", { class: "ttl", style: "font-size:21px;margin:10px 0 6px" }, f.title), h("p", { class: "hint" }, f.min + " min de lecture · disponible hors-ligne"), h("p", { style: "margin:12px 0" }, f.intro),
      h("ol", { class: "steps" }, f.steps.map((s) => h("li", null, h("span", null, s)))), h("div", { class: "tip" }, h("b", null, "À savoir : "), f.tip),
      h("p", { class: "hint" }, "Ces fiches sont des repères généraux, pas un avis professionnel. Adapte-toi toujours à la situation et à la réglementation locale."));
  }

  // =====================================================================
  //  MODÉRATION
  // =====================================================================
  async function admin() {
    if (!isAdmin()) { mount(h("div", { class: "empty" }, h("div", null, h("b", null, "Accès réservé"), h("p", null, "Cette page est réservée à l'administrateur.")))); return; }
    const page = h("div", { class: "page" }); mount(page);
    page.append(h("a", { href: "#/me", class: "back", style: "text-decoration:none" }, ic("back"), "Profil"), h("div", { class: "ttl" }, "Modération"));
    const list = h("div", { style: "margin-top:12px" }, h("div", { style: "text-align:center;padding:20px" }, h("span", { class: "spin" }))); page.appendChild(list);
    const { data, error } = await sb.from("reports").select("*, videos(title, category, poster_path, video_path, user_id), profiles(pseudo)").eq("resolved", false).order("created_at", { ascending: false }).limit(50);
    list.textContent = "";
    if (error) { list.appendChild(h("div", { class: "err" }, mapErr(error))); return; }
    if (!data.length) { list.appendChild(h("div", { class: "ok" }, "Aucun signalement en attente. Tout est calme.")); return; }
    const R = { hors_sujet: "Hors-sujet", dangereux: "Dangereux / illégal", spam: "Spam", autre: "Autre" };
    data.forEach((r) => {
      const v = r.videos; const card = h("div", { class: "card hud", style: "margin-bottom:12px" });
      card.append(h("div", { class: "row", style: "justify-content:space-between" }, h("span", { class: "chip", style: "color:var(--danger)" }, h("i"), R[r.reason] || r.reason), h("span", { class: "hint mono" }, ago(r.created_at))),
        h("p", { style: "margin:8px 0 2px;font-weight:600" }, v ? v.title : "(vidéo supprimée)"), h("p", { class: "hint" }, "Signalé par @" + (r.profiles ? r.profiles.pseudo : "?") + (r.note ? " : « " + r.note + " »" : "")));
      const act = h("div", { class: "row", style: "margin-top:10px;flex-wrap:wrap" });
      if (v) act.appendChild(h("button", { class: "btn sm dark", onclick: async () => { const x = await sb.from("videos").select("*, profiles(pseudo, avatar_hue)").eq("id", r.video_id).maybeSingle(); if (x.data) { S.ctx = { list: [x.data] }; go("#/watch/" + encodeURIComponent(r.video_id)); } } }, "Voir"));
      if (v) act.appendChild(h("button", { class: "btn sm danger", onclick: async () => { if (!(await confirmSheet("Supprimer la vidéo ?", "Elle sera supprimée pour tout le monde.", "Supprimer", true))) return; const d = await sb.from("videos").delete().eq("id", r.video_id); if (d.error) { toast(mapErr(d.error)); return; } const paths = [v.video_path, v.poster_path].filter((p) => p && !String(p).startsWith("demo:")); if (paths.length) { try { await sb.storage.from("videos").remove(paths); } catch (e) { } } card.remove(); toast("Vidéo supprimée"); } }, "Supprimer la vidéo"));
      act.appendChild(h("button", { class: "btn sm ghost", onclick: async () => { const u = await sb.from("reports").update({ resolved: true }).eq("id", r.id); if (u.error) { toast(mapErr(u.error)); return; } card.remove(); toast("Signalement classé"); } }, "Ignorer"));
      card.appendChild(act); list.appendChild(card);
    });
  }

  // =====================================================================
  //  DÉMARRAGE
  // =====================================================================
  async function start() {
    buildNav();
    window.addEventListener("hashchange", route);
    window.addEventListener("online", () => { toast("De retour en ligne"); if (/^#\/fiches$/.test(location.hash)) route(); });
    window.addEventListener("offline", () => { toast("Hors-ligne : les fiches restent disponibles"); if (/^#\/fiches$/.test(location.hash)) route(); });
    sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { S.user = null; S.profile = null; S.follows = new Set(); S.liked = new Set(); S.saved = new Set(); } });
    try { await loadMe(); } catch (e) { }
    await route();
    setTimeout(() => $("#boot").classList.add("out"), 350);
    if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => { });
  }
  window.TG = { S, sb, route, LIVE };
  start();
})();
