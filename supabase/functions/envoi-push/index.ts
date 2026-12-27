import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Notifications de la version web (iPhone, navigateurs) : lancé toutes les 2 minutes.
// Mêmes règles que l'application Android : niveau choisi, provinces suivies, tout ce qui est
// près de mes lieux quel que soit le niveau, pannes et trafic, concours.

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://sentinelle-alerte.pages.dev";
const NIV = ["Urgent", "Important", "Normal", "Information"];
const PANNES: Record<string, string> = {
  electricite: "Coupure d’électricité", eau: "Coupure d’eau", reseau_airtel: "Réseau Airtel en panne", reseau_moov: "Réseau Moov en panne",
  airtel_money: "Airtel Money en panne", moov_money: "Moov Money en panne", bouchon: "Bouchon", route_bloquee: "Route bloquée",
  accident: "Accident de la route", route_inondee: "Route inondée",
};
const ROUTE = ["bouchon", "route_bloquee", "accident", "route_inondee"];

type Lieu = { nom: string; lat: number; lon: number; province?: string | null };
type Prefs = { actif?: boolean; niveau?: number; provinces?: string[]; concours?: boolean; pannes?: boolean; pres?: boolean; rayon?: number; lieux?: Lieu[] };
type Element = { id: string; titre: string; detail: string; niveau: number; province: string | null; lat: number | null; lon: number | null; focus: string };
type Panne = { cle: string; type: string; texte: string; niveau: number; province: string; lat: number; lon: number; personnes: number; nouveau: boolean; palier3: boolean; focus: string };

// ---------- Android : signal instantané par Firebase Cloud Messaging ----------
// Un seul message au sujet « maj » : chaque téléphone fait alors sa propre vérification (réglages, mes lieux).
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function signalAndroid(): Promise<string> {
  const brut = Deno.env.get("FCM_COMPTE_SERVICE");
  if (!brut) return "sans clé";
  try {
    const c = JSON.parse(brut);
    const pem = String(c.private_key).replace(/-----[^-]+-----/g, "").replace(/\s/g, "");
    const k = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (x) => x.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
    const t = Math.floor(Date.now() / 1000), enc = new TextEncoder();
    const corps = b64u(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" }))) + "." + b64u(enc.encode(JSON.stringify({ iss: c.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: t, exp: t + 3600 })));
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, enc.encode(corps));
    const jr = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: corps + "." + b64u(sig) }) });
    const jeton = (await jr.json()).access_token;
    if (!jeton) return "jeton refusé";
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${c.project_id}/messages:send`, { method: "POST",
      headers: { authorization: "Bearer " + jeton, "content-type": "application/json" },
      body: JSON.stringify({ message: { topic: "maj", data: { t: "maj", quand: new Date().toISOString() }, android: { priority: "high", ttl: "1800s", collapse_key: "maj" } } }) });
    return r.ok ? "envoyé" : "refus " + r.status;
  } catch (e) { return "erreur " + String(e).slice(0, 80); }
}

const km = (a: number, b: number, c: number, d: number) => {
  const r = Math.PI / 180, x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};
function proche(p: Prefs, lat: number | null, lon: number | null): { ok: boolean; texte?: string } {
  if (lat == null || lon == null || !p.lieux?.length) return { ok: false };
  let best = 1e9, nom = "";
  for (const l of p.lieux) { const d = km(lat, lon, l.lat, l.lon); if (d < best) { best = d; nom = l.nom; } }
  if (best > (p.rayon ?? 5)) return { ok: false };
  return { ok: true, texte: best < 1 ? `à ${nom}` : `à ${Math.round(best)} km de ${nom}` };
}
function retenir(p: Prefs, e: Element): string | null {
  const max = p.niveau ?? 1, pr = proche(p, e.lat, e.lon), presLieux = !!p.pres && !!p.lieux?.length;
  if (e.niveau > max && !pr.ok) return null;
  if (presLieux) {
    if (e.lat != null) { if (!pr.ok) return null; }
    else if (e.province && !p.lieux!.some((l) => l.province === e.province)) return null;
  } else if (e.province && p.provinces?.length && !p.provinces.includes(e.province)) return null;
  return pr.texte ?? e.province ?? "tout le Gabon";
}

Deno.serve(async (req) => {
  const { data: autorise } = await db.rpc("verifier_secret_veille", { p: req.headers.get("x-veille-secret") ?? "" });
  if (!autorise) return new Response("Non autorisé", { status: 401 });

  // Clés VAPID : créées au premier passage et gardées dans le coffre de la base
  let { data: cles } = await db.rpc("vapid_cles");
  if (!cles?.privee) {
    const k = webpush.generateVAPIDKeys();
    await db.rpc("enregistrer_vapid", { p_publique: k.publicKey, p_privee: k.privateKey });
    ({ data: cles } = await db.rpc("vapid_cles"));
  }
  webpush.setVapidDetails(SITE, cles.publique, cles.privee);

  const maintenant = new Date().toISOString();
  const { data: etat } = await db.from("push_etat").select("valeur").eq("cle", "dernier_passage").single();
  const depuis = etat?.valeur ?? maintenant;

  const [{ data: al }, { data: si }, { data: co }, { data: pa }] = await Promise.all([
    db.from("alertes").select("id,titre,niveau,province,lat,lon,origine,fiabilite,expire_le").eq("visible", true).gt("cree_le", depuis).lte("cree_le", maintenant).limit(50),
    db.from("signalements").select("id,titre,type_probleme,niveau,province,lat,lon,origine,statut").eq("visible", true).neq("statut", "rejete").gt("cree_le", depuis).lte("cree_le", maintenant).limit(50),
    db.from("concours").select("id,intitule,type,date_limite,origine,fiabilite").eq("visible", true).gt("cree_le", depuis).lte("cree_le", maintenant).limit(20),
    db.rpc("pannes_notif"),
  ]);
  // Seul un modérateur, un partenaire ou un service officiel peut dire « Urgent » ou « Important » : la presse non
  // vérifiée reste au plus « Normal » (2), un signalement d'habitant n'est envoyé qu'une fois confirmé, et les
  // concours repérés dans la presse ne sont pas envoyés tant qu'ils ne sont pas vérifiés. Mêmes règles que l'application.
  const nivAlerte = (a: { niveau: number; origine: string; fiabilite: string }) =>
    a.origine === "presse" && a.fiabilite !== "confirme_moderation" && a.fiabilite !== "partenaire_verifie" ? Math.max(2, a.niveau) : a.niveau;
  const nivSignal = (s: { niveau: number; statut: string }) => (s.statut === "confirme" ? s.niveau : Math.max(2, s.niveau));
  const coFiables = (co ?? []).filter((c) => !(c.origine === "presse" && c.fiabilite === "a_verifier"));
  const elements: Element[] = [
    ...(al ?? []).filter((a) => !a.expire_le || a.expire_le > maintenant).map((a) => ({ id: "a" + a.id, titre: a.titre, niveau: nivAlerte(a), province: a.province, lat: a.lat, lon: a.lon, focus: "a" + a.id,
      detail: a.origine === "presse" ? "Alerte de presse, non vérifiée" : a.origine === "meteo" ? "Prévision météo automatique, à confirmer" : "Alerte officielle" })),
    ...(si ?? []).filter((s) => s.origine === "presse" || s.statut === "confirme").map((s) => ({ id: "s" + s.id, titre: s.titre, niveau: nivSignal(s), province: s.province, lat: s.lat, lon: s.lon, focus: "s" + s.id,
      detail: s.origine === "presse" ? "Signalement de presse, non vérifié" : "Signalement d’un habitant" + (s.type_probleme ? ` (${s.type_probleme})` : "") })),
  ];

  // Épisodes de panne ou de trafic : annoncés une fois près des lieux, puis une fois à 3 personnes
  const pannes: Panne[] = [];
  for (const o of pa ?? []) {
    const base = `p${o.type}_${o.lieu_id}${o.a_id ? "_" + o.a_id : ""}_${String(o.depuis).replace(/\D/g, "").slice(0, 12)}`;
    const route = ROUTE.includes(o.type);
    const lieu = o.a_nom ? `de ${o.nom} vers ${o.a_nom}` : `à ${o.nom}${o.ville ? ", " + o.ville : ""}`;
    const qui = route ? `signalé par ${o.personnes} personne${o.personnes > 1 ? "s" : ""}` : `${o.personnes} habitant${o.personnes > 1 ? "s" : ""} touché${o.personnes > 1 ? "s" : ""}`;
    pannes.push({ cle: base, type: o.type, texte: `${PANNES[o.type] ?? o.type} ${lieu}, ${qui}.`, niveau: o.personnes >= 3 || o.type === "accident" ? 1 : 2,
      province: o.province, lat: o.lat, lon: o.lon, personnes: o.personnes, nouveau: false, palier3: false,
      focus: `p${o.type}_${o.lieu_id}${o.a_id ? "_" + o.a_id : ""}` });
  }
  if (pannes.length) {
    const cles = pannes.flatMap((p) => [p.cle + "_1", p.cle + "_3"]);
    const { data: deja } = await db.from("push_annonces").select("cle").in("cle", cles);
    const vus = new Set((deja ?? []).map((d: { cle: string }) => d.cle));
    const nouvelles: { cle: string }[] = [];
    for (const p of pannes) {
      if (!vus.has(p.cle + "_1")) { p.nouveau = true; nouvelles.push({ cle: p.cle + "_1" }); }
      if (p.personnes >= 3 && !vus.has(p.cle + "_3")) { p.palier3 = true; nouvelles.push({ cle: p.cle + "_3" }); }
    }
    if (nouvelles.length) await db.from("push_annonces").upsert(nouvelles, { ignoreDuplicates: true });
  }
  const pannesUtiles = pannes.filter((p) => p.nouveau || p.palier3);

  const stats = { abonnes: 0, envoyes: 0, retires: 0, erreurs: 0, elements: elements.length, concours: coFiables.length, pannes: pannesUtiles.length, android: "" };
  // Android : du nouveau (alertes, signalements, concours, ou un épisode de panne nouveau ou passé à 3 personnes)
  if (elements.length || coFiables.length || pannesUtiles.length || new URL(req.url).searchParams.has("test_android")) stats.android = await signalAndroid();
  if (elements.length || coFiables.length || pannesUtiles.length) {
    const { data: abonnes } = await db.from("push_abonnements").select("endpoint,p256dh,auth,prefs,echecs").limit(5000);
    stats.abonnes = abonnes?.length ?? 0;
    const envois = (abonnes ?? []).map((ab) => async () => {
      const p: Prefs = ab.prefs ?? {};
      if (p.actif === false) return;
      const msgs: { titre: string; corps: string; focus: string; tag: string }[] = [];
      for (const e of elements) {
        const ou = retenir(p, e);
        if (ou) msgs.push({ titre: `${NIV[e.niveau] ?? ""} : ${e.titre}`.slice(0, 120), corps: `${e.detail}, ${ou}`, focus: e.focus, tag: e.id });
      }
      if (p.pannes !== false) for (const x of pannesUtiles) {
        const pr = proche(p, x.lat, x.lon), presLieux = !!p.pres && !!p.lieux?.length;
        const suivie = !p.provinces?.length || p.provinces.includes(x.province);
        if ((x.nouveau && pr.ok) || (x.palier3 && !pr.ok && suivie && !presLieux))
          msgs.push({ titre: `${ROUTE.includes(x.type) ? "Trafic" : "Panne"} : ${PANNES[x.type] ?? x.type}`, corps: x.texte + " Déclaré par des habitants, non vérifié.", focus: x.focus, tag: x.focus });
      }
      if (p.concours === true) for (const c of coFiables) msgs.push({ titre: `Nouveau ${c.type ?? "concours"} : ${c.intitule}`.slice(0, 120),
        corps: c.date_limite ? `Date limite : ${new Date(c.date_limite).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : "Ouvrez la rubrique Concours", focus: "c" + c.id, tag: "c" + c.id });
      if (!msgs.length) return;
      // Au-delà de 3 nouveautés d'un coup : un seul résumé
      const liste = msgs.length > 3 ? [{ titre: `${msgs.length} nouveautés`, corps: msgs.slice(0, 3).map((m) => m.titre).join("\n"), focus: "resume", tag: "resume" }] : msgs;
      for (const m of liste) {
        try {
          await webpush.sendNotification({ endpoint: ab.endpoint, keys: { p256dh: ab.p256dh, auth: ab.auth } }, JSON.stringify(m), { TTL: 6 * 3600, urgency: "high" });
          stats.envoyes++;
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode ?? 0;
          if (code === 404 || code === 410 || (ab.echecs ?? 0) >= 5) { await db.from("push_abonnements").delete().eq("endpoint", ab.endpoint); stats.retires++; }
          else { await db.from("push_abonnements").update({ echecs: (ab.echecs ?? 0) + 1 }).eq("endpoint", ab.endpoint); stats.erreurs++; }
          break;
        }
      }
    });
    for (let i = 0; i < envois.length; i += 25) await Promise.all(envois.slice(i, i + 25).map((f) => f()));
  }
  await db.from("push_etat").upsert({ cle: "dernier_passage", valeur: maintenant });
  return new Response(JSON.stringify(stats), { headers: { "content-type": "application/json" } });
});
