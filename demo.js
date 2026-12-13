
/* ====================== MODE DÉMO : faux client Supabase ======================
   Imite juste ce qu'utilise TeraGram (auth, tables, stockage).
   Les données vivent dans le navigateur (localStorage) : rien n'est envoyé nulle part. */
(function () {
  const KEY = "tg-demo-v1";
  const HOUR = 3600e3;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const blobs = {};      // chemins téléversés pendant la session -> blob:
  const NPOST = { survie: 4, bricolage: 3, peche: 3, chasse: 3, culture: 4 };
  function posterURL(spec) {
    // spec = "demo:peche:11" -> poster-peche-2.jpg
    const [, type, seed] = spec.split(":");
    const n = NPOST[type]; if (!n) return "";
    return "poster-" + type + "-" + (Math.abs(+seed || 0) % n) + ".jpg";
  }

  function seed() {
    const now = Date.now();
    const P = [
      ["marc_riviere", "Guide de pêche · Pyrénées-Orientales", 200],
      ["lea_bushcraft", "Bushcraft et nuits dehors. Vosges.", 15],
      ["atelier_du_vieux_tom", "Menuisier à la retraite. Tout se répare.", 38],
      ["julien_cerdagne", "Chasseur et pisteur en Cerdagne. Toujours dans la loi.", 170],
      ["contes_et_pierres", "Patrimoine, légendes et pierre sèche.", 275],
      ["nadia_trek", "Randonnée et survie douce.", 330],
      ["thomas.vosges", "", 100],
      ["papy_jo66", "Pêcheur depuis 1962.", 60],
      ["camille.rando", "", 300],
      ["vero_peche_mer", "Pêche en mer depuis le bord. Méditerranée.", 190],
      ["lucas_diy", "Je construis tout avec des palettes.", 48],
    ];
    const profiles = P.map((p, i) => ({ id: "u" + (i + 1), pseudo: p[0], bio: p[1], avatar_hue: p[2], is_admin: false, created_at: new Date(now - (60 - i) * 24 * HOUR).toISOString() }));
    const V = [
      // user, cat, titre, desc, matériel, durée, likes, heures, scene seed
      [1, "peche", "Truite au lever du jour : le bon montage", "Cuiller n°2, lancer en travers, ramener lentement. #truite #lac", "Canne 2,10 m · tresse 8/100", 38, 12400, 3, 11],
      [2, "survie", "Camp de nuit sous la pluie : le feu qui tient", "Écorce de bouleau, brindilles sèches, ferrocérium. #bushcraft", "Bâche 3×3 · ferrocérium · couteau", 52, 31900, 6, 23],
      [3, "bricolage", "Un établi solide avec 4 planches de pin", "Assemblage à mi-bois, pas de vis apparentes. #bois", "Scie japonaise · équerre · serre-joints", 47, 21600, 9, 35],
      [4, "chasse", "Affût à l'aube : lire les traces de cervidés", "Empreintes, frayures, coulées. Toujours dans le cadre légal. #nature", "Jumelles 10×42 · tenue camouflage", 44, 9800, 12, 47],
      [5, "culture", "Le vieux pont du village et la légende du meunier", "Pierre sèche, voûte en plein cintre et histoire locale. #patrimoine", "Lieu : Pyrénées-Orientales", 58, 8700, 15, 59],
      [10, "peche", "Pêche au bord en Méditerranée : le matériel simple", "Un spinning léger suffit pour commencer. #mer #bord", "Spinning 2,40 m · leurres souples", 41, 6400, 20, 12],
      [6, "survie", "Trouver le nord sans boussole", "La montre analogique et le bâton d'ombre, deux méthodes. #orientation", "Montre à aiguilles · bâton", 36, 15200, 26, 24],
      [11, "bricolage", "Une cabane de jardin avec des palettes", "Récupération, coupe, assemblage. Plan complet en fiche. #palettes", "Pied-de-biche · visseuse", 59, 17300, 30, 36],
      [8, "peche", "Le nœud palomar en 20 secondes", "Le nœud qui ne glisse jamais. À savoir par cœur. #noeud", "Tresse · hameçon n°6", 24, 28100, 36, 13],
      [4, "chasse", "Sécurité : les règles d'or au poste", "Arme déchargée en déplacement, identifier la cible, jamais de tir sans visibilité. #sécurité", "", 55, 11200, 44, 48],
      [5, "culture", "Le four à pain du hameau : un savoir-faire", "Comment on cuisait pour tout le village. #tradition", "Lieu : Cerdagne", 49, 5200, 50, 60],
      [2, "survie", "Purifier l'eau en forêt : 3 méthodes", "Ébullition, filtre à charbon, pastilles. #eau #survie", "Casserole · tissu · charbon", 57, 24700, 60, 25],
      [3, "bricolage", "Affûter un couteau sans pierre", "Une simple pièce de céramique suffit. #couteau", "Bol en céramique", 33, 39700, 72, 37],
      [1, "peche", "Pêche à la mouche : lancer sans bruit", "Le geste du poignet, pas du bras. #mouche", "Canne 8 pieds · soie n°5", 48, 48200, 84, 14],
      [9, "culture", "Les cabanes de pierre sèche (capitelles)", "À quoi elles servaient vraiment. #patrimoine", "Lieu : Aspres", 46, 3100, 96, 61],
      [7, "survie", "Un abri en 20 minutes avec une bâche", "Au plus simple : une ligne, une bâche, 6 piquets. #abri", "Bâche · cordelette · piquets", 40, 9400, 110, 26],
    ];
    const videos = V.map((v, i) => ({
      id: "v" + (i + 1), user_id: "u" + v[0], category: v[1], title: v[2], description: v[3], gear: v[4],
      video_path: "demo:" + v[1] + ":" + v[8], poster_path: "demo:" + v[1] + ":" + v[8], duration: v[5],
      like_count: v[6], comment_count: 0, created_at: new Date(now - v[7] * HOUR).toISOString(),
    }));
    const C = [
      ["v2", 7, "L'écorce de bouleau, c'est magique. Testé hier sous la pluie, ça a pris du premier coup.", 2], ["v2", 6, "Tu peux faire une vidéo sur le choix du couteau ?", 5],
      ["v2", 2, "Oui, jeudi ! Et pensez à emporter un ferrocérium en plus du briquet.", 4], ["v2", 8, "Chez nous dans les Pyrénées, on faisait pareil avec du pin résineux.", 20], ["v2", 9, "Super clair, merci. Enregistré dans mes fiches pour le week-end.", 24],
      ["v1", 8, "Même montage au lac des Bouillouses, trois truites samedi !", 1], ["v1", 10, "Quelle taille de cuiller pour la rivière ?", 2],
      ["v3", 11, "Plan très clair, je me lance ce week-end.", 3],
    ];
    const comments = C.map((c, i) => ({ id: "c" + (i + 1), video_id: c[0], user_id: "u" + c[1], body: c[2], created_at: new Date(now - c[3] * HOUR).toISOString() }));
    comments.forEach((c) => { const v = videos.find((x) => x.id === c.video_id); if (v) v.comment_count++; });
    const follows = [{ follower_id: "u6", followee_id: "u1" }, { follower_id: "u7", followee_id: "u1" }, { follower_id: "u8", followee_id: "u1" }, { follower_id: "u9", followee_id: "u2" }, { follower_id: "u1", followee_id: "u2" }];
    return { profiles, videos, likes: [], comments, follows, saves: [], reports: [], users: [], session: null };
  }

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.profiles) return s; } catch (e) { }
    return seed();
  }
  const DB = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { } };
  const listeners = [];
  const notify = (ev) => listeners.forEach((f) => { try { f(ev, DB.session); } catch (e) { } });
  const me = () => (DB.session ? DB.session.user : null);
  const err = (message, code) => ({ message, code: code || "400" });

  // ---------- requêtes ----------
  function pick(row, cols) {
    if (!cols || cols === "*") return Object.assign({}, row);
    const o = {}; cols.split(",").map((s) => s.trim()).filter(Boolean).forEach((c) => { if (c in row) o[c] = row[c]; }); return o;
  }
  function project(table, row, sel) {
    sel = sel || "*";
    const embeds = [];
    const base = sel.replace(/(\w+)(?:!\w+)?\(([^)]*)\)/g, (m, name, cols) => { embeds.push([name, cols]); return ""; }).replace(/,\s*,/g, ",").replace(/^\s*,|,\s*$/g, "").trim();
    const out = pick(row, base === "" ? (embeds.length ? "*" : "*") : base);
    embeds.forEach(([name, cols]) => {
      if (name === "profiles") { const p = DB.profiles.find((x) => x.id === row.user_id); out.profiles = p ? pick(p, cols) : null; }
      else if (name === "videos") { const v = DB.videos.find((x) => x.id === row.video_id); out.videos = v ? pick(v, cols) : null; }
    });
    return out;
  }

  class Q {
    constructor(table) { this.t = table; this.op = "select"; this.f = []; this.sel = "*"; this.opts = {}; this.ord = null; this.rg = null; this.lim = null; this.one = null; this.payload = null; this.ret = false; }
    select(cols, opts) { if (this.op === "select") { this.sel = cols || "*"; this.opts = opts || {}; } else { this.ret = true; this.sel = cols || "*"; } return this; }
    insert(p) { this.op = "insert"; this.payload = p; return this; }
    update(p) { this.op = "update"; this.payload = p; return this; }
    delete() { this.op = "delete"; return this; }
    eq(c, v) { this.f.push((r) => r[c] === v); return this; }
    neq(c, v) { this.f.push((r) => r[c] !== v); return this; }
    in(c, a) { this.f.push((r) => a.includes(r[c])); return this; }
    gte(c, v) { this.f.push((r) => r[c] >= v); return this; }
    ilike(c, pat) { const s = String(pat).replace(/%/g, "").toLowerCase(); this.f.push((r) => String(r[c] || "").toLowerCase().includes(s)); return this; }
    or(expr) { // "title.ilike.%x%,description.ilike.%x%"
      const parts = String(expr).split(",").map((p) => p.split(".")); const test = (r) => parts.some(([c, op, ...v]) => op === "ilike" && String(r[c] || "").toLowerCase().includes(v.join(".").replace(/%/g, "").toLowerCase()));
      this.f.push(test); return this;
    }
    order(c, o) { this.ord = [c, !(o && o.ascending === false)]; return this; }
    range(a, b) { this.rg = [a, b]; return this; }
    limit(n) { this.lim = n; return this; }
    single() { this.one = "single"; return this; }
    maybeSingle() { this.one = "maybe"; return this; }
    then(res, rej) { return this.exec().then(res, rej); }

    async exec() {
      await wait(40);
      try { return this.run(); } catch (e) { return { data: null, error: err(e.message || String(e)), count: null }; }
    }
    run() {
      const t = this.t, rows = DB[t]; if (!rows) return { data: null, error: err("table inconnue " + t) };
      const u = me();
      const done = (data, count) => {
        if (this.one) {
          const arr = Array.isArray(data) ? data : [data];
          if (arr.length === 0) return this.one === "maybe" ? { data: null, error: null } : { data: null, error: err("JSON object requested, multiple (or no) rows returned", "PGRST116") };
          return { data: arr[0], error: null };
        }
        return { data, error: null, count: count == null ? null : count };
      };
      if (this.op === "select") {
        let r = rows.filter((x) => this.f.every((fn) => fn(x)));
        if (t === "saves" && !u) r = []; else if (t === "saves") r = r.filter((x) => x.user_id === u.id);
        if (t === "reports" && !(u && isAdmin(u.id))) r = [];
        const count = r.length;
        if (this.opts.head) return { data: null, error: null, count };
        if (this.ord) { const [c, asc] = this.ord; r = r.slice().sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1)); }
        if (this.rg) r = r.slice(this.rg[0], this.rg[1] + 1);
        if (this.lim != null) r = r.slice(0, this.lim);
        return done(r.map((x) => project(t, x, this.sel)), this.opts.count ? count : null);
      }
      if (this.op === "insert") {
        if (!u) return { data: null, error: err("new row violates row-level security policy", "42501") };
        const list = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((p) => Object.assign({}, p));
        const out = [];
        for (const p of list) {
          if ("user_id" in p && p.user_id !== u.id) return { data: null, error: err("new row violates row-level security policy for table \"" + t + "\"", "42501") };
          if (t === "follows" && p.follower_id !== u.id) return { data: null, error: err("new row violates row-level security policy", "42501") };
          if (t === "videos") {
            if (!["survie", "bricolage", "peche", "chasse", "culture"].includes(p.category)) return { data: null, error: err("catégorie invalide", "23514") };
            if (!p.title || p.title.length < 3 || p.title.length > 100) return { data: null, error: err("titre invalide", "23514") };
            Object.assign(p, { id: uid(), like_count: 0, comment_count: 0, created_at: new Date().toISOString(), description: p.description || "", gear: p.gear || "" });
          }
          if (t === "comments") { if (!p.body || p.body.length > 300) return { data: null, error: err("commentaire invalide", "23514") }; Object.assign(p, { id: uid(), created_at: new Date().toISOString() }); }
          if (t === "reports") Object.assign(p, { id: uid(), resolved: false, created_at: new Date().toISOString() });
          if (["likes", "saves"].includes(t) && rows.some((x) => x.user_id === p.user_id && x.video_id === p.video_id)) return { data: null, error: err("duplicate key value", "23505") };
          if (t === "follows" && rows.some((x) => x.follower_id === p.follower_id && x.followee_id === p.followee_id)) return { data: null, error: err("duplicate key value", "23505") };
          rows.push(p); out.push(p);
          if (t === "likes") { const v = DB.videos.find((x) => x.id === p.video_id); if (v) v.like_count++; }
          if (t === "comments") { const v = DB.videos.find((x) => x.id === p.video_id); if (v) v.comment_count++; }
        }
        save();
        return this.ret ? done(out.map((x) => project(t, x, this.sel))) : { data: null, error: null };
      }
      if (this.op === "update") {
        if (!u) return { data: null, error: err("permission denied", "42501") };
        let n = 0; const out = [];
        rows.forEach((x) => { if (this.f.every((fn) => fn(x))) {
          if (t === "profiles") { if (x.id !== u.id) return; ["bio", "avatar_hue"].forEach((k) => { if (k in this.payload) x[k] = this.payload[k]; }); }
          else if (t === "reports") { if (!isAdmin(u.id)) return; Object.assign(x, this.payload); }
          else return;
          n++; out.push(x);
        } });
        save(); return this.ret ? done(out.map((x) => project(t, x, this.sel))) : { data: null, error: null };
      }
      if (this.op === "delete") {
        if (!u) return { data: null, error: err("permission denied", "42501") };
        const keep = [], gone = [];
        rows.forEach((x) => {
          const hit = this.f.every((fn) => fn(x));
          const own = x.user_id === u.id || x.follower_id === u.id;
          const allowed = hit && (own || (["videos", "comments", "reports"].includes(t) && isAdmin(u.id)));
          (allowed ? gone : keep).push(x);
        });
        DB[t] = keep;
        gone.forEach((x) => {
          if (t === "likes") { const v = DB.videos.find((y) => y.id === x.video_id); if (v) v.like_count = Math.max(0, v.like_count - 1); }
          if (t === "comments") { const v = DB.videos.find((y) => y.id === x.video_id); if (v) v.comment_count = Math.max(0, v.comment_count - 1); }
          if (t === "videos") ["comments", "likes", "saves", "reports"].forEach((k) => { DB[k] = DB[k].filter((y) => y.video_id !== x.id); });
        });
        save(); return this.ret ? done(gone) : { data: null, error: null };
      }
    }
  }
  const isAdmin = (id) => { const p = DB.profiles.find((x) => x.id === id); return !!(p && p.is_admin); };

  // ---------- auth ----------
  const auth = {
    async getSession() { await wait(20); return { data: { session: DB.session }, error: null }; },
    async getUser() { return { data: { user: me() }, error: null }; },
    onAuthStateChange(cb) { listeners.push(cb); return { data: { subscription: { unsubscribe() { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); } } } }; },
    async signUp({ email, password, options }) {
      await wait(150);
      if (!email || !/.+@.+\..+/.test(email)) return { data: { user: null, session: null }, error: err("Unable to validate email address: invalid format") };
      if (!password || password.length < 6) return { data: { user: null, session: null }, error: err("Password should be at least 6 characters") };
      if (DB.users.find((x) => x.email === email.toLowerCase())) return { data: { user: null, session: null }, error: err("User already registered") };
      const id = uid(); const user = { id, email: email.toLowerCase() };
      let pseudo = String((options && options.data && options.data.pseudo) || email.split("@")[0]).toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 20);
      if (pseudo.length < 3) pseudo = "user" + Math.floor(10000 + Math.random() * 90000);
      while (DB.profiles.some((p) => p.pseudo === pseudo)) pseudo = pseudo.slice(0, 15) + Math.floor(1000 + Math.random() * 9000);
      DB.users.push({ id, email: user.email, password });
      DB.profiles.push({ id, pseudo, bio: "", avatar_hue: Math.floor(Math.random() * 360), is_admin: true, created_at: new Date().toISOString() });
      DB.session = { user, access_token: "demo" }; save(); notify("SIGNED_IN");
      return { data: { user, session: DB.session }, error: null };
    },
    async signInWithPassword({ email, password }) {
      await wait(150);
      const u = DB.users.find((x) => x.email === String(email).toLowerCase() && x.password === password);
      if (!u) return { data: { user: null, session: null }, error: err("Invalid login credentials") };
      DB.session = { user: { id: u.id, email: u.email }, access_token: "demo" }; save(); notify("SIGNED_IN");
      return { data: { user: DB.session.user, session: DB.session }, error: null };
    },
    async signOut() { DB.session = null; save(); notify("SIGNED_OUT"); return { error: null }; },
  };

  // ---------- stockage ----------
  const storage = {
    from() {
      return {
        async upload(path, file) { await wait(300); try { blobs[path] = URL.createObjectURL(file); } catch (e) { } return { data: { path }, error: null }; },
        getPublicUrl(path) {
          if (!path) return { data: { publicUrl: "" } };
          if (path.startsWith("demo:")) return { data: { publicUrl: path } };
          return { data: { publicUrl: blobs[path] || "" } };
        },
        async remove(paths) { paths.forEach((p) => delete blobs[p]); return { data: [], error: null }; },
      };
    },
  };

  window.TG_DEMO = {
    isDemo: true,
    client: { from: (t) => new Q(t), auth, storage },
    posterURL,
    reset() { localStorage.removeItem(KEY); location.reload(); },
  };
})();
