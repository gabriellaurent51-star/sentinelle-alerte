import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Robot de veille : lit les flux RSS de la presse gabonaise, garde les articles utiles
// aux citoyens, et publie une alerte ou un signalement avec le lien vers l'article.
// Le texte des articles n'est jamais recopié : titre et résumé sont reformulés.

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CLE_IA = Deno.env.get("ANTHROPIC_API_KEY");
const MODELE = Deno.env.get("CLAUDE_MODEL") ?? "claude-haiku-5-5";
const MAX_PAR_PASSAGE = 25;
const FENETRE_H = 72;

type Article = { url: string; titre: string; extrait: string; date: Date; source: { id: number; nom: string } };
type Lieu = { id: string; nom: string; province: string; lat: number; lon: number; type?: string };
type Concours = { intitule?: string; organisateur?: string | null; type?: string; domaine?: string; date_limite?: string | null; date_epreuve?: string | null; lieu?: string | null; details?: string | null; conditions?: string | null; pieces?: string | null; frais?: string | null; lieu_depot?: string | null; contact?: string | null };
type Avis = { pertinent: boolean; type?: "alerte" | "signalement"; categorie?: string; niveau?: number; lieu_id?: string | null; titre?: string; resume?: string; duree_heures?: number; motif?: string; concours?: Concours | null };
const TYPES_OK = ["concours", "recrutement", "examen", "bourse", "formation", "resultats"];
const DOMAINES_OK = ["securite", "administration", "sante", "education", "ecoles", "entreprises", "international", "autre"];

const entites: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function texte(s = ""): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => entites[n.toLowerCase()] ?? m).replace(/\s+/g, " ").trim();
}
const balise = (xml: string, nom: string) => xml.match(new RegExp(`<${nom}[^>]*>([\\s\\S]*?)</${nom}>`, "i"))?.[1] ?? "";

async function lireFlux(src: { id: number; nom: string; url: string }): Promise<Article[]> {
  const r = await fetch(src.url, { headers: { "User-Agent": "SentinelleAlerte/0.1 (veille d'information citoyenne)" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const xml = await r.text();
  const limite = Date.now() - FENETRE_H * 3600e3;
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map((m) => {
    const it = m[0];
    return { url: texte(balise(it, "link")) || texte(balise(it, "guid")), titre: texte(balise(it, "title")),
      extrait: texte(balise(it, "description")).slice(0, 600), date: new Date(texte(balise(it, "pubDate")) || Date.now()), source: { id: src.id, nom: src.nom } };
  }).filter((a) => a.url.startsWith("http") && a.titre && a.date.getTime() > limite);
}

async function classerIA(lot: Article[], lieux: Lieu[]): Promise<Avis[]> {
  const consignes = `Tu tries des articles de presse gabonais pour une application d'alertes citoyennes.
Pour chaque article, réponds par un objet JSON. Un article est pertinent seulement s'il annonce ou décrit une situation concrète, actuelle ou à venir, qui concerne directement des habitants du Gabon : danger, incident, coupure d'eau ou d'électricité, travaux, route, santé publique, météo, démarche administrative, concours, examens, recrutement, bourse, appel à projets, événement public. Ne sont PAS pertinents : politique gabonaise, diplomatie, opinion, faits divers judiciaires, sport, résultats d'entreprise. Une actualité qui se passe hors du Gabon et ne concerne pas directement le Gabon est pertinente seulement si elle est importante (catastrophe, crise, épidémie, décision régionale qui touche la vie quotidienne) : elle reçoit alors la catégorie int, le niveau 3 et lieu_id null.
Champs :
- pertinent (booléen), motif (quelques mots)
- type : "signalement" pour un incident ou un problème constaté (accident, incendie, inondation, coupure non annoncée, route dégradée), "alerte" pour une annonce ou une information (coupure programmée, concours, campagne, communiqué)
- categorie : sec (sécurité, urgences), eau (eau, électricité, télécoms), tra (transport, voirie), san (santé, environnement, météo), adm (administration), etu (études, emploi), eco (économie, vie locale), evt (événement public : festival, foire, salon, concert, exposition, journée nationale, fête ; niveau 3), int (actualité internationale, hors du Gabon), aut (autres)
- niveau : 0 urgent (danger immédiat pour des personnes), 1 important (action à prévoir bientôt, échéance sous 48 h, coupure), 2 normal, 3 information
- lieu_id : l'identifiant de la liste ci-dessous qui correspond à l'endroit concerné : le quartier s'il est cité, sinon la ville, sinon la province (identifiants commençant par prov-) quand le lieu exact est absent de la liste mais que la province est connue ; null seulement si l'article concerne tout le pays
- titre : 90 caractères au plus, en français, factuel, rédigé par toi
- resume : 220 caractères au plus, en français, rédigé par toi, sans citation de l'article
- duree_heures : durée pendant laquelle l'information reste utile
- concours : seulement si l'article annonce un concours, un recrutement public, un examen national, une bourse, une formation avec inscription, ou des résultats de concours ou d'examen concernant le Gabon ; jamais pour une mise en garde contre un faux concours ou une arnaque (c'est alors une alerte) ; sinon null. Objet : intitule (120 caractères au plus, rédigé par toi), organisateur, type (concours, recrutement, examen, bourse, formation ou resultats), date_limite (date limite d'inscription ou de dépôt, AAAA-MM-JJ, ou null), date_epreuve (AAAA-MM-JJ ou null), lieu (ou null), domaine (securite pour douane, police, gendarmerie, armée, sapeurs-pompiers, eaux et forêts ; administration pour la fonction publique, l'ENA, l'EPCA, les ministères ; sante ; education pour l'Éducation nationale, l'ENS, l'ENI, les examens nationaux, les universités ; ecoles pour les autres écoles et instituts ; entreprises pour les recrutements privés ; international pour les concours CEMAC ou à l'étranger ; sinon autre), details (200 caractères au plus, rédigé par toi, ou null), conditions (âge, diplôme, nationalité, 300 caractères au plus, ou null), pieces (pièces à fournir, 300 caractères au plus, ou null), frais (frais d'inscription, ou null), lieu_depot (où déposer le dossier ou s'inscrire, ou null), contact (téléphone, adresse e-mail ou site officiel cités, ou null). Ne devine jamais une information absente de l'article.
Lieux : ${lieux.map((l) => `${l.id}=${l.nom} (${l.province})`).join("; ")}
Réponds uniquement par un tableau JSON, un objet par article, dans le même ordre.`;
  const corps = lot.map((a, i) => `[${i}] ${a.source.nom}, ${a.date.toISOString().slice(0, 10)}\nTitre : ${a.titre}\nExtrait : ${a.extrait}`).join("\n\n");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", signal: AbortSignal.timeout(60000),
    headers: { "x-api-key": CLE_IA!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODELE, max_tokens: 6000, system: consignes, messages: [{ role: "user", content: corps }] }),
  });
  if (!r.ok) throw new Error(`IA ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const brut = (j.content ?? []).map((c: { text?: string }) => c.text ?? "").join("");
  const tableau = JSON.parse(brut.slice(brut.indexOf("["), brut.lastIndexOf("]") + 1));
  if (!Array.isArray(tableau) || tableau.length !== lot.length) throw new Error("réponse IA incomplète");
  return tableau;
}

// Dates écrites en français : « 9 janvier 2027 », « 1er mars », « 15/01/2027 »
const MOIS: Record<string, number> = { janvier: 1, fevrier: 2, "février": 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, "août": 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12, "décembre": 12 };
const RE_DATE = /(\d{1,2})(?:er)?\s+(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)(?:\s+(\d{4}))?|(\d{1,2})\/(\d{1,2})\/(\d{4})/gi;
function datesFr(texte: string, ref = new Date()) {
  const out: { date: string; limite: boolean; epreuve: boolean }[] = [];
  for (const m of texte.matchAll(RE_DATE)) {
    let j: number, mo: number, an: number;
    if (m[2]) {
      j = +m[1]; mo = MOIS[m[2].toLowerCase().replace("û", "u")] ?? MOIS[m[2].toLowerCase()];
      an = m[3] ? +m[3] : ref.getUTCFullYear();
      if (!m[3] && new Date(Date.UTC(an, mo - 1, j)) < new Date(ref.getTime() - 60 * 864e5)) an++;
    } else { j = +m[4]; mo = +m[5]; an = +m[6]; }
    if (!mo || j < 1 || j > 31 || mo > 12) continue;
    const avant = texte.slice(Math.max(0, (m.index ?? 0) - 45), m.index).toLowerCase();
    out.push({ date: new Date(Date.UTC(an, mo - 1, j)).toISOString().slice(0, 10),
      limite: /jusqu|limite|cl[ôo]tur|d[ée]p[ôo]t|inscri|avant le|au plus tard|prorog/.test(avant),
      epreuve: /[ée]preuve|se tiendr|se d[ée]roul|aura lieu|organis|composition|concours du|examen du|les \d/.test(avant) });
  }
  return out;
}
const TYPES_CONCOURS: [RegExp, string][] = [
  [/r[ée]sultats?|admis(sibles)?\b|laur[ée]ats?|liste des (admis|candidats retenus)/i, "resultats"],
  [/\bbourses?\b/i, "bourse"],
  [/recrut|avis de recrutement|appel [àa] candidatures|offre d['’]emploi|postes? [àa] pourvoir/i, "recrutement"],
  [/examens?|baccalaur[ée]at|\bbac\b|\bbepc\b|\bcepe\b/i, "examen"],
  [/concours/i, "concours"],
  [/formation (qualifiante|professionnelle)|inscriptions? (à|a) la formation/i, "formation"],
];
const PAS_CONCOURS = /jeu[- ]concours|arnaque|escroquer|faux (concours|recrutement)|miss|beaut[ée]|chant|culinaire|photo|d[ée]coration|meilleur(e)? (pr[ée]sentat|joueur)|football|basket|championnat|RDC|Cameroun|Congo|Burundi|C[ôo]te d.Ivoire|S[ée]n[ée]gal|pr[ée]sidentielle|candidat [àa] la/i;
function detecterConcours(a: Article): Concours | null {
  if (PAS_CONCOURS.test(a.titre)) return null;
  const t = `${a.titre} ${a.extrait}`;
  const type = TYPES_CONCOURS.find(([re]) => re.test(a.titre));
  if (!type) return null;
  if (type[1] === "examen" && !/inscri|calendrier|date|session|d[ée]roul|lanc|ouvert|report|convoc|r[ée]sultat|d[ée]but/i.test(t)) return null;
  const d = datesFr(t);
  const lim = d.find((x) => x.limite), epr = d.find((x) => x.epreuve && x !== lim) ?? d.find((x) => x !== lim && !x.limite);
  const frais = t.match(/(\d[\d\s.]{1,9})\s*(f\s?cfa|fcfa|francs cfa)/i);
  const age = t.match(/(\d{2})\s*ans\s*(au plus|maximum|r[ée]volus)/i);
  return { intitule: a.titre.slice(0, 200), type: type[1], domaine: domaineDe(t), date_limite: lim?.date ?? null, date_epreuve: type[1] === "resultats" ? null : epr?.date ?? null,
    frais: frais ? `${frais[1].trim()} FCFA` : null, conditions: age ? `Âge : ${age[1]} ans ${age[2]}` : null };
}
const DOMAINES: [RegExp, string][] = [
  [/douan|police|policier|gendarm|arm[ée]e|forces? de d[ée]fense|\bFDS\b|militaire|soldat|sapeurs?|pompiers|garde r[ée]publicaine|eaux et for[êe]ts|\bDGDI\b|p[ée]nitentiaire|marine nationale/i, "securite"],
  [/sant[ée]|infirmi|m[ée]decin|sage[s-]?femme|param[ée]dical|\bCHU\b|h[ôo]pital|INFASS/i, "sante"],
  [/\bENS\b|\bENI\b|enseignant|instituteur|[ée]ducation nationale|\bbac\b|baccalaur|\bbepc\b|\bcepe\b|examens? nationa|universit|\bUSTM\b|\bUOB\b/i, "education"],
  [/\bENA\b|\bEPCA\b|fonction publique|minist[eè]re|administration|\bIEF\b|\bENCSG\b/i, "administration"],
  [/CEMAC|CEEAC|international|[ée]tranger/i, "international"],
  [/[ée]cole|institut|\bIAI\b|\bISTA\b|\bENSET\b|formation/i, "ecoles"],
  [/soci[ée]t[ée]|entreprise|\bSEEG\b|Comilog|banque|recrute (des|un|une)|offres? d.emploi|\bCDI\b|\bCDD\b|stagiaires?/i, "entreprises"],
];
const domaineDe = (t: string) => (DOMAINES.find(([re]) => re.test(t)) ?? [null, "autre"])[1];
const dateOk = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);

// Repli sans clé IA : mots-clés adaptés au Gabon (moins fiable que l'IA)
// Mots-clés du robot, adaptés au Gabon. Chaque mot est cherché en début de mot
// (« pont » trouve « ponts » mais pas « réponse »).
const m = (...mots: string[]) => new RegExp(`(?<![a-zà-ÿ])(?:${mots.join("|")})`, "i");
const mot = (...mots: string[]) => new RegExp(`(?<![a-zà-ÿ])(?:${mots.join("|")})(?![a-zà-ÿ])`, "i");

// [mots, catégorie, niveau, type, où chercher : "titre" ou "tout" (titre + début de l'article)]
const REGLES: [RegExp, string, number, "alerte" | "signalement", "titre" | "tout"][] = [
  // Sécurité — danger immédiat
  [m("incendie", "inond", "sous les eaux", "éboulement", "eboulement", "glissement de terrain", "noyade", "noyé", "naufrage", "chavir", "explosion", "effondr", "fuite de gaz", "électrocut"), "sec", 0, "signalement", "tout"],
  // Sécurité — incidents, délinquance, faune
  [m("accident", "collision", "carambolage", "renversé", "disparu", "disparition", "enlèvement", "kidnapp", "évacuation", "braquage", "braqueur", "agression", "vol à main armée", "cambriol", "coupeurs? de route", "insécurité", "conflit homme-faune", "éléphants?", "crocodile", "avis de recherche", "déraill", "sinistrés?"), "sec", 1, "signalement", "tout"],
  // Eau, électricité, télécoms (SEEG, opérateurs)
  [m("coupure", "délestage", "delestage", "SEEG", "panne d'électricité", "panne de courant", "panne d'eau", "pénurie d'eau", "sans eau", "sans électricité", "sans courant", "black-?out", "rationnement", "rétablissement d", "perturbations? (du|sur le) réseau", "Gabon Telecom", "Moov Africa", "Airtel Gabon", "réseau internet", "connexion internet"), "eau", 1, "alerte", "tout"],
  // Vie chère, pénuries, déguerpissements
  [m("pénurie", "gaz butane", "bouteilles? de gaz", "déguerpi", "démolition", "expropri", "casse des"), "eco", 1, "alerte", "titre"],
  [m("prix (de l'essence|du gasoil|du carburant|du pain|du gaz|à la pompe)", "carburants?", "hausse des prix", "vie chère", "indemnis", "préavis de grève", "grève (générale|des|dans les?|à la|au)", "en grève"), "eco", 2, "alerte", "titre"],
  // Routes et transports
  [m("route barrée", "route coupée", "(?<!feuille de )routes?", "routi", "pont", "circulation", "déviation", "chaussée", "voirie", "bitum", "nids?-de-poule", "embouteillage", "bouchon", "tronçon", "axe ", "Nationale ?\\d", "RN ?\\d", "Transgabonaise", "carrefour", "trafic ferroviaire", "trains? (n°|de voyageurs|voyageurs)", "départs? des trains", "gare ", "aéroport", "vols? (annulé|reporté|suspendu)", "Afrijet", "Trans'?Urb", "SOGATRA", "taxis?", "clandos?", "transport urbain", "péage", "sécurité routière"), "tra", 2, "alerte", "titre"],
  // Santé, environnement, météo
  [m("vaccin", "dépist", "depist", "VIH", "épidémi", "epidemi", "flambée", "choléra", "cholera", "paludisme", "rougeole", "mpox", "variole", "fièvre jaune", "ebola", "dengue", "méningite", "intoxication", "AGASA", "rappel de produit", "CNAMGS", "pluies? (diluvienne|torrentielle)", "pluie", "intempéries", "orage", "météo", "insalubrité", "ordures", "déchets", "dépotoir", "pollution", "marée noire", "canalisation"), "san", 2, "alerte", "titre"],
  // Études et emploi
  [m("concours", "recrutement", "bourses? (d'études|scolaires?)", "ANBG", "examens?", "baccalauréat", "BEPC", "CEPE", "inscriptions", "résultats", "rentrée (scolaire|universitaire|académique)", "calendrier scolaire", "allocations? de rentrée"), "etu", 2, "alerte", "titre"],
  // Administration et démarches
  [m("enrôlement", "enrolement", "carte d'identité", "CNIE", "passeport", "recensement", "état civil", "etat civil", "acte de naissance", "communiqué", "avis à la population", "CNSS", "pensions?", "prestations familiales", "allocations familiales", "déclarations? (fiscale|d'impôts)", "date limite", "interdit (toute|les) marches?", "interdiction de (marche|manifest|circul)", "permis de conduire", "carte grise", "couvre-feu"), "adm", 2, "alerte", "titre"],
  // Événements publics (agenda) : niveau Information, sans notification
  [m("festival", "foire", "salon (de|du|des|international|national)", "forum (de|du|des|national)", "concert", "exposition", "carnaval", "kermesse", "gala", "spectacle", "portes ouvertes", "journées? (nationale|mondiale|internationale|culturelle)", "fête (nationale|de l'indépendance|des mères|des pères|de la musique|de fin d'année)", "marché de noël", "Miss Gabon", "\\d+ ?(e|è|ème|eme) édition"), "evt", 3, "alerte", "titre"],
];

// Sujets écartés, sauf si le titre contient aussi un mot-clé ci-dessus (ex. « le ministre annonce une coupure »)
const POLITIQUE = m("élection", "électoral", "parti politique", "partis politiques", "Assemblée nationale", "Sénat", "Parlement", "député", "sénateur", "ministre", "chef de l['’]État", "président de la République", "conseil des ministres", "sommet", "diplomat", "coopération", "audience", "investisseurs?", "investissement", "interview", "nécrologie", "hommage", "UNSAC", "CEEAC", "CEMAC", "Union africaine", "Afrique centrale");
// Visites, inspections, solidarité : l'article garde son thème mais ne dépasse pas « Normal »
const PROTOCOLE = m("président", "inspection", "visite (de|du|des)", "inaugur", "solidarité", "chevet", "mobilisé");
// Sujets toujours écartés
const HORS_SUJET = m("football", "basket", "handball", "championnat", "match", "Fégafoot", "Panthères", "CAN 20", "transferts", "cinéma", "réalisateur", "PMUG", "parieurs", "tribunal", "procès", "condamn", "prévenus", "avocat", "détention", "écroué", "mandat de dépôt", "garde à vue", "marché financier", "COSUMAF", "BVMAC", "eurobond", "dette publique", "finances publiques", "filière bois", "okoumé");
// Actualité étrangère : publiée à part (catégorie int, niveau Information) si le titre ne parle pas aussi du Gabon
const ETRANGER = mot("RDC", "Congo", "Kinshasa", "Brazzaville", "Cameroun", "Yaoundé", "Douala", "Guinée", "Malabo", "Tchad", "Centrafrique", "Bangui", "Nigeria", "Abuja", "Sénégal", "Dakar", "Côte d['’]Ivoire", "Abidjan", "Mali", "Bamako", "Burkina", "Niger", "Bénin", "Togo", "Ghana", "Maroc", "Rabat", "Algérie", "Tunisie", "Égypte", "Egypte", "Rwanda", "Burundi", "Angola", "Afrique du Sud", "Kenya", "Éthiopie", "Ethiopie", "Soudan", "Gambie", "Mauritanie", "Madagascar", "France", "Paris", "Chine", "Pékin", "États-Unis", "Etats-Unis", "Washington", "Russie", "Moscou", "Ukraine", "Israël", "Gaza", "Iran", "Liban", "Inde", "Brésil", "Kazakhstan", "Europe", "UE ");
const GABON = m("Gabon", "gabonais", "Libreville", "Port-Gentil", "Franceville", "Oyem", "Moanda", "Mouila", "Lambaréné", "Tchibanga", "Koulamoutou", "Makokou", "Bitam", "Ntoum", "Owendo", "Akanda", "Estuaire", "Haut-Ogooué", "Moyen-Ogooué", "Ngounié", "Nyanga", "Ogooué");
const OPINION = /^\s*\[?\s*(tribune|[ée]ditorial|opinion|chronique|point de vue|libre propos|analyse|miroir|billet|humeur|mots pour maux)/i;
const DRAME = /suicid|pendue?s?\b|retrouv[ée]e? (morte?|sans vie|pendu)|agression sexuelle|\bviol(é|ée|s)?\b|abus sexuel/i;

function classerMotsCles(a: Article, lieux: Lieu[]): Avis {
  const t = a.titre, tout = `${a.titre} ${a.extrait.slice(0, 300)}`;
  const regleTitre = REGLES.find(([re]) => re.test(t));
  if (HORS_SUJET.test(t)) return { pertinent: false, motif: "hors sujet (sport, justice, finance, culture)" };
  if (OPINION.test(t)) return { pertinent: false, motif: "tribune ou éditorial" };
  if (DRAME.test(t)) return { pertinent: false, motif: "drame individuel" };
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const lieuxLongs = lieux.filter((l) => l.nom.length >= 4);
  if (ETRANGER.test(t) && !GABON.test(t) && !lieuxLongs.some((l) => norm(t).includes(norm(l.nom)))) return { pertinent: true, type: "alerte", categorie: "int", niveau: 3, lieu_id: null, titre: a.titre.slice(0, 140), resume: undefined, duree_heures: 24, motif: "actualité internationale" };
  // Politique écartée, sauf si le titre annonce aussi quelque chose de concret (« le ministre annonce une coupure »)
  if (POLITIQUE.test(t) && (!regleTitre || regleTitre[1] === "evt")) return { pertinent: false, motif: "politique ou institutionnel" };
  const regle = regleTitre ?? REGLES.find(([re, , , , ou]) => ou === "tout" && re.test(tout));
  if (!regle) return { pertinent: false, motif: "aucun mot-clé" };
  // Les quartiers d'abord, puis les villes, puis la province si seule elle est citée ; noms trop courts ignorés
  const rang = (l: Lieu) => (l.type === "quartier" ? 0 : l.type === "province" ? 2 : 1);
  const candidats = [...lieuxLongs].sort((x, y) => rang(x) - rang(y) || y.nom.length - x.nom.length);
  const nt = norm(tout);
  const lieu = candidats.find((l) => new RegExp(`(^|[^a-z0-9])${norm(l.nom).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[-_ ]+/g, "[-_ ]*")}([^a-z0-9]|$)`).test(nt));
  // Niveau prudent : « Urgent » ou « Important » seulement si le mot-clé est dans le titre ;
  // un titre en forme de question est un article d'analyse, classé « Information »
  let niveau = regle[2];
  if (niveau < 2 && !regle[0].test(t)) niveau = 2;
  if (niveau < 2 && (POLITIQUE.test(t) || PROTOCOLE.test(t))) niveau = 2;
  if (/\?/.test(t)) niveau = 3;
  return { pertinent: true, type: regle[3], categorie: regle[1], niveau, lieu_id: lieu?.id ?? null, titre: a.titre.slice(0, 140), resume: undefined, duree_heures: regle[1] === "evt" ? 72 : 48, motif: "mots-clés" };
}

Deno.serve(async (req) => {
  const secret = req.headers.get("x-veille-secret") ?? "";
  const { data: autorise } = await db.rpc("verifier_secret_veille", { p: secret });
  if (!autorise) return new Response("Non autorisé", { status: 401 });

  const [{ data: sources }, { data: lieux }] = await Promise.all([
    db.from("sources").select("id, nom, url").eq("actif", true),
    db.from("lieux").select("id, nom, province, lat, lon, type"),
  ]);
  const L = new Map((lieux ?? []).map((l: Lieu) => [l.id, l]));
  const stats = { mode: (CLE_IA ? "ia" : "mots-cles") as string, lus: 0, nouveaux: 0, alertes: 0, signalements: 0, doublons: 0, concours: 0, ecartes: 0, erreurs: [] as string[] };

  let articles: Article[] = [];
  for (const s of sources ?? []) {
    try {
      const a = await lireFlux(s); articles.push(...a);
      await db.from("sources").update({ dernier_passage: new Date().toISOString(), derniere_erreur: null }).eq("id", s.id);
    } catch (e) {
      stats.erreurs.push(`${s.nom} : ${e}`);
      await db.from("sources").update({ dernier_passage: new Date().toISOString(), derniere_erreur: String(e).slice(0, 300) }).eq("id", s.id);
    }
  }
  stats.lus = articles.length;
  articles = [...new Map(articles.map((a) => [a.url, a])).values()];
  // Vérification par paquets : une seule requête avec plus de 100 liens dépasse la longueur d'URL admise
  const dejaVus = new Set<string>();
  const liens = articles.map((a) => a.url);
  for (let k = 0; k < liens.length; k += 30) {
    const { data: vus, error } = await db.from("articles_vus").select("url").in("url", liens.slice(k, k + 30));
    if (error) return new Response(JSON.stringify({ ...stats, erreurs: [...stats.erreurs, `articles_vus : ${error.message}`] }), { status: 500, headers: { "content-type": "application/json" } });
    for (const v of vus ?? []) dejaVus.add((v as { url: string }).url);
  }
  const nouveaux = articles.filter((a) => !dejaVus.has(a.url)).sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, MAX_PAR_PASSAGE);
  stats.nouveaux = nouveaux.length;

  for (let i = 0; i < nouveaux.length; i += 10) {
    const lot = nouveaux.slice(i, i + 10);
    let avis: Avis[] | null = null;
    let parIA = false;
    if (CLE_IA) {
      // Si l'IA ne répond pas (crédit épuisé, clé refusée, panne), le lot est trié par mots-clés
      try { avis = await classerIA(lot, lieux ?? []); parIA = true; stats.mode = "ia"; }
      catch (e) { stats.erreurs.push(String(e).slice(0, 200)); stats.mode = "mots-cles (repli)"; }
    }
    if (!avis) avis = lot.map((a) => classerMotsCles(a, lieux ?? []));
    for (let j = 0; j < lot.length; j++) {
      const a = lot[j], v = avis[j] ?? { pertinent: false };
      // Concours : seulement avec l'IA. Par mots-clés, la détection publiait 100 % de faux (tout titre avec « résultats »).
      const c = parIA ? (v.concours ?? null) : null;
      if (c && (c.intitule ?? "").trim().length >= 3 && TYPES_OK.includes(c.type ?? "")) {
        const { error } = await db.from("concours").upsert({ intitule: c.intitule!.trim().slice(0, 200), organisateur: c.organisateur?.slice(0, 160) ?? null, type: c.type,
          domaine: DOMAINES_OK.includes(c.domaine ?? "") ? c.domaine : domaineDe(`${a.titre} ${a.extrait}`),
          conditions: c.conditions?.slice(0, 500) ?? null, pieces: c.pieces?.slice(0, 500) ?? null, frais: c.frais?.slice(0, 80) ?? null,
          lieu_depot: c.lieu_depot?.slice(0, 200) ?? null, contact: c.contact?.slice(0, 120) ?? null,
          date_limite: dateOk(c.date_limite), date_epreuve: dateOk(c.date_epreuve), lieu: c.lieu?.slice(0, 120) ?? null, details: c.details?.slice(0, 500) ?? null,
          source_nom: a.source.nom, source_url: a.url, origine: "presse", fiabilite: "a_verifier", cree_le: new Date().toISOString() }, { onConflict: "source_url", ignoreDuplicates: true });
        if (error) stats.erreurs.push(error.message); else stats.concours++;
        await db.from("articles_vus").upsert({ url: a.url, source_id: a.source.id, source_nom: a.source.nom, publie_le: a.date.toISOString(), titre: a.titre.slice(0, 300), retenu: true, motif: "concours" });
        continue;
      }
      const ok = v.pertinent && ["sec", "eau", "tra", "san", "adm", "etu", "eco", "evt", "int", "aut"].includes(v.categorie ?? "") && [0, 1, 2, 3].includes(Number(v.niveau)) && (v.titre ?? "").trim().length >= 3;
      if (ok) {
        if (v.categorie === "int") { v.niveau = 3; v.lieu_id = null; }
        if (v.categorie === "evt") v.niveau = 3;
        const lieu = v.lieu_id ? L.get(v.lieu_id) : undefined;
        // Une province n'est pas un point précis : pas de coordonnées, seulement la province
        const precis = lieu && lieu.type !== "province";
        const commun = { categorie: v.categorie, niveau: Number(v.niveau), titre: v.titre!.trim().slice(0, 150), lieu_id: lieu?.id ?? null, province: lieu?.province ?? null, lat: precis ? lieu!.lat : null, lon: precis ? lieu!.lon : null, source_nom: a.source.nom, source_url: a.url };
        const duree = Math.min(Math.max(Number(v.duree_heures) || 48, 6), 24 * 30);
        const { data: r, error } = await db.rpc("inserer_presse", { p: { ...commun, type: v.type === "signalement" ? "signalement" : "alerte", resume: v.resume?.slice(0, 400) ?? null,
          date: a.date.toISOString(), expire_le: new Date(a.date.getTime() + duree * 3600e3).toISOString() } });
        if (error) stats.erreurs.push(error.message);
        else if (r?.doublon) stats.doublons++;
        else if (v.type === "signalement") stats.signalements++; else stats.alertes++;
      } else stats.ecartes++;
      const { error: eVu } = await db.from("articles_vus").upsert({ url: a.url, source_id: a.source.id, source_nom: a.source.nom, publie_le: a.date.toISOString(), titre: a.titre.slice(0, 300), retenu: ok, motif: (v.motif ?? "").slice(0, 200) });
      if (eVu) stats.erreurs.push(`articles_vus : ${eVu.message}`);
    }
  }
  return new Response(JSON.stringify(stats), { headers: { "content-type": "application/json" } });
});
