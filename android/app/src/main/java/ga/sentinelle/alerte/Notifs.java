package ga.sentinelle.alerte;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

// Vérifie les nouvelles alertes et les nouveaux signalements, puis affiche les notifications.
final class Notifs {
    static final String URL_BASE = "https://xnjvepcslrwvjpkxgnix.supabase.co/rest/v1/";
    static final String CLE = "sb_publishable_xJ3c2JFDtUY8MPTcQXdiGw_Uh4czrUG";
    static final String[] NIVEAUX = {"Urgent", "Important", "Normal", "Information"};
    static final String[] CANAUX = {"urgent", "important", "normal", "normal"};
    private static final int JOB = 42;

    private Notifs() { }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("sentinelle", Context.MODE_PRIVATE); }

    static String iso(long ms) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(ms));
    }

    static String categorie(String id) {
        if ("sec".equals(id)) return "Sécurité et urgences";
        if ("eau".equals(id)) return "Eau, électricité, télécoms";
        if ("tra".equals(id)) return "Transport et voirie";
        if ("san".equals(id)) return "Santé et environnement";
        if ("adm".equals(id)) return "Administration";
        if ("etu".equals(id)) return "Études et emploi";
        if ("eco".equals(id)) return "Économie et vie locale";
        if ("int".equals(id)) return "Actualité internationale";
        if ("evt".equals(id)) return "Événements";
        if ("met".equals(id)) return "Météo";
        return "Autres";
    }

    static final java.util.HashMap<String, String> PANNES_NOMS = new java.util.HashMap<String, String>();
    static {
        PANNES_NOMS.put("electricite", "Coupure d’électricité"); PANNES_NOMS.put("eau", "Coupure d’eau");
        PANNES_NOMS.put("reseau_airtel", "Réseau Airtel en panne"); PANNES_NOMS.put("reseau_moov", "Réseau Moov en panne");
        PANNES_NOMS.put("airtel_money", "Airtel Money en panne"); PANNES_NOMS.put("moov_money", "Moov Money en panne");
        PANNES_NOMS.put("bouchon", "Bouchon"); PANNES_NOMS.put("route_bloquee", "Route bloquée");
        PANNES_NOMS.put("accident", "Accident de la route"); PANNES_NOMS.put("route_inondee", "Route inondée");
    }

    static double km(double la1, double lo1, double la2, double lo2) {
        double r = Math.PI / 180, x = (lo2 - lo1) * r * Math.cos((la1 + la2) / 2 * r), y = (la2 - la1) * r;
        return Math.sqrt(x * x + y * y) * 6371;
    }

    static void canaux(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel u = new NotificationChannel("urgent", "Alertes urgentes", NotificationManager.IMPORTANCE_HIGH);
        u.setDescription("Danger immédiat pour des personnes");
        u.enableVibration(true);
        nm.createNotificationChannel(u);
        nm.createNotificationChannel(new NotificationChannel("important", "Alertes importantes", NotificationManager.IMPORTANCE_DEFAULT));
        nm.createNotificationChannel(new NotificationChannel("normal", "Autres informations", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel("concours", "Concours, recrutements et rappels", NotificationManager.IMPORTANCE_DEFAULT));
    }

    static void planifier(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js.getPendingJob(JOB) != null) return;
        JobInfo job = new JobInfo.Builder(JOB, new ComponentName(c, Veille.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(15 * 60 * 1000L)
                .setPersisted(true)
                .build();
        js.schedule(job);
    }

    static boolean autorise(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm.areNotificationsEnabled();
    }

    // À l'ouverture de l'application : on retire ses notifications (et la pastille sur l'icône).
    static void toutEffacer(Context c) {
        try { ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancelAll(); } catch (Throwable e) { }
    }

    // Éléments consultés dans l'application : on retire leur notification si elle est encore là.
    static void lus(Context c, String ids) {
        if (ids == null) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        for (String id : ids.split(",")) {
            id = id.trim();
            if (id.length() > 0) try { nm.cancel(id.hashCode()); } catch (Throwable e) { }
        }
    }

    // Ce que l'application a déjà montré n'est plus notifié ensuite.
    static void vu(Context c) {
        String m = iso(System.currentTimeMillis());
        prefs(c).edit().putString("depuis", m).putString("depuis_a", m).putString("depuis_s", m).putString("depuis_c", m).apply();
    }

    static JSONArray lire(String chemin) throws Exception {
        HttpURLConnection cx = (HttpURLConnection) new URL(URL_BASE + chemin).openConnection();
        cx.setConnectTimeout(15000);
        cx.setReadTimeout(20000);
        cx.setRequestProperty("apikey", CLE);
        cx.setRequestProperty("Accept", "application/json");
        try {
            if (cx.getResponseCode() != 200) throw new Exception("HTTP " + cx.getResponseCode());
            BufferedReader r = new BufferedReader(new InputStreamReader(cx.getInputStream(), "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String l;
            while ((l = r.readLine()) != null) sb.append(l);
            r.close();
            return new JSONArray(sb.toString());
        } finally {
            cx.disconnect();
        }
    }

    private static final class Element {
        String id, titre, cat, province, detail, date, pres;
        int niveau;
        double lat = Double.NaN, lon = Double.NaN;
    }

    // Niveau affiché et notifié : seul un modérateur, un partenaire ou un service officiel peut dire « Urgent »
    // ou « Important ». La presse non vérifiée et les signalements non confirmés restent au plus « Normal » (2).
    static int niveauAlerte(JSONObject o) {
        int n = o.optInt("niveau", 2);
        String f = o.optString("fiabilite");
        if ("presse".equals(o.optString("origine")) && !"confirme_moderation".equals(f) && !"partenaire_verifie".equals(f)) n = Math.max(2, n);
        return n;
    }

    static int niveauSignalement(JSONObject o) {
        int n = o.optInt("niveau", 2);
        return "confirme".equals(o.optString("statut")) ? n : Math.max(2, n);
    }

    // Concours tirés de la presse et pas encore vérifiés : ni affichés ni notifiés
    static boolean concoursFiable(JSONObject o) {
        return !("presse".equals(o.optString("origine")) && "a_verifier".equals(o.optString("fiabilite")));
    }

    private static String curseur(SharedPreferences p, String flux) {
        String d = p.getString("depuis_" + flux, null);
        return d != null ? d : p.getString("depuis", null);
    }

    // Enregistré tout de suite après chaque notification : une coupure réseau plus loin ne la fera pas revenir.
    private static void marquer(SharedPreferences p, StringBuilder vus, String id) {
        if (vus.length() > 0) vus.append(',');
        vus.append(id);
        String v = vus.toString();
        if (v.length() > 4000) { v = v.substring(v.length() - 4000); vus.setLength(0); vus.append(v); }
        p.edit().putString("vus", v).apply();
    }

    private static boolean dejaVu(StringBuilder vus, String id) {
        return ("," + vus + ",").contains("," + id + ",");
    }

    // synchronized : le signal Firebase et la tâche de fond peuvent arriver en même temps
    static synchronized void verifier(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        JSONObject reglages = new JSONObject(p.getString("reglages", "{}"));
        if (!reglages.optBoolean("actif", true)) return;
        if (p.getString("depuis", null) == null && p.getString("depuis_a", null) == null) {
            String d0 = iso(System.currentTimeMillis() - 5 * 60000L);
            p.edit().putString("depuis", d0).putString("depuis_a", d0).putString("depuis_s", d0).putString("depuis_c", d0).apply();
            return;
        }
        int max = reglages.optInt("niveau", 1);
        JSONArray provs = reglages.optJSONArray("provinces");
        JSONArray mesLieux = new JSONArray(p.getString("meslieux", "[]"));
        boolean presLieux = reglages.optBoolean("pres", false) && mesLieux.length() > 0;
        double rayon = reglages.optDouble("rayon", 5);
        // Près de mes lieux, tout est signalé quel que soit le niveau : on lit donc tous les niveaux quand des lieux existent
        int lu = mesLieux.length() > 0 ? 3 : max;
        StringBuilder vus = new StringBuilder(p.getString("vus", ""));

        // Un curseur par flux : chaque requête est limitée, un flux chargé ne fait plus sauter les éléments d'un autre.
        String da = curseur(p, "a"), ds = curseur(p, "s");
        JSONArray a = lire("alertes?select=id,titre,categorie,niveau,province,lat,lon,origine,fiabilite,cree_le&cree_le=gt." + URLEncoder.encode(da, "UTF-8")
                + "&niveau=lte." + lu + "&order=cree_le.asc&limit=30");
        JSONArray s = lire("signalements?select=id,titre,categorie,type_probleme,niveau,province,lat,lon,origine,statut,maj_le&maj_le=gt." + URLEncoder.encode(ds, "UTF-8")
                + "&niveau=lte." + lu + "&statut=neq.rejete&order=maj_le.asc&limit=30");

        ArrayList<Element> liste = new ArrayList<Element>();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            String d = o.optString("cree_le");
            if (d.compareTo(da) > 0) da = d;
            Element e = new Element();
            e.id = "a" + o.getLong("id"); e.titre = o.optString("titre"); e.cat = o.optString("categorie");
            e.niveau = niveauAlerte(o); e.province = o.isNull("province") ? null : o.optString("province");
            String org = o.optString("origine");
            e.detail = "presse".equals(org) ? "Alerte de presse, non vérifiée" : "meteo".equals(org) ? "Prévision météo automatique, à confirmer" : "Alerte officielle";
            if (!o.isNull("lat") && !o.isNull("lon")) { e.lat = o.optDouble("lat"); e.lon = o.optDouble("lon"); }
            liste.add(e);
        }
        for (int i = 0; i < s.length(); i++) {
            JSONObject o = s.getJSONObject(i);
            String d = o.optString("maj_le");
            if (d.compareTo(ds) > 0) ds = d;
            boolean confirme = "confirme".equals(o.optString("statut"));
            // Un signalement d'habitant n'est jamais notifié avant d'avoir été confirmé par la modération
            if (!confirme && !"presse".equals(o.optString("origine"))) continue;
            Element e = new Element();
            e.id = "s" + o.getLong("id"); e.titre = o.optString("titre"); e.cat = o.optString("categorie");
            e.niveau = niveauSignalement(o); e.province = o.isNull("province") ? null : o.optString("province");
            String type = o.isNull("type_probleme") ? "" : " (" + o.optString("type_probleme") + ")";
            e.detail = ("presse".equals(o.optString("origine")) ? "Signalement de presse" : "Signalement citoyen") + type
                    + (confirme ? ", confirmé" : ", non vérifié");
            if (!o.isNull("lat") && !o.isNull("lon")) { e.lat = o.optDouble("lat"); e.lon = o.optDouble("lon"); }
            liste.add(e);
        }

        ArrayList<Element> retenus = new ArrayList<Element>();
        for (int i = 0; i < liste.size(); i++) {
            Element e = liste.get(i);
            if (dejaVu(vus, e.id)) continue;
            // Distance au plus proche de mes lieux
            double best = 1e9; String nom = null;
            if (!Double.isNaN(e.lat)) {
                for (int j = 0; j < mesLieux.length(); j++) {
                    JSONObject m = mesLieux.optJSONObject(j);
                    if (m == null) continue;
                    double d = km(e.lat, e.lon, m.optDouble("lat"), m.optDouble("lon"));
                    if (d < best) { best = d; nom = m.optString("nom"); }
                }
            }
            boolean proche = best <= rayon;
            if (proche) e.pres = best < 1 ? "à " + nom : "à " + Math.round(best) + " km de " + nom;
            if (e.niveau > max && !proche) continue;
            if (presLieux && !Double.isNaN(e.lat)) {
                if (!proche) continue;
            } else if (presLieux && e.province != null) {
                // Alerte rattachée à une province entière : gardée si l'un de mes lieux est dans cette province
                boolean dedans = false;
                for (int j = 0; j < mesLieux.length(); j++) {
                    JSONObject m = mesLieux.optJSONObject(j);
                    if (m != null && e.province.equals(m.optString("province"))) dedans = true;
                }
                if (!dedans) continue;
            } else if (!presLieux && e.province != null && provs != null && provs.length() > 0) {
                boolean suivie = false;
                for (int j = 0; j < provs.length(); j++) if (e.province.equals(provs.optString(j))) suivie = true;
                if (!suivie) continue;
            }
            // tri par urgence (insertion)
            int k = 0;
            while (k < retenus.size() && retenus.get(k).niveau <= e.niveau) k++;
            retenus.add(k, e);
        }

        int montrees = 0;
        for (int i = 0; i < retenus.size(); i++) {
            Element e = retenus.get(i);
            if (montrees < 4 || retenus.size() <= 5) {
                String titre = NIVEAUX[Math.max(0, Math.min(3, e.niveau))] + ", " + categorie(e.cat);
                String texte = e.titre + "\n" + e.detail + ", " + (e.pres != null ? e.pres : e.province != null ? e.province : "tout le Gabon");
                notifier(c, titre, e.titre, texte, e.id, e.niveau);
                montrees++;
            }
            marquer(p, vus, e.id);
        }
        if (retenus.size() > montrees) {
            int reste = retenus.size() - montrees;
            notifier(c, reste + " autres alertes et signalements", "Ouvrez l’application pour voir le résumé.",
                    "Ouvrez l’application pour voir le résumé.", "resume", 2);
        }
        // Les alertes et signalements sont traités : leurs curseurs avancent, même si la suite échoue.
        p.edit().putString("depuis_a", da).putString("depuis_s", ds).apply();

        // Pannes et trafic déclarés par les habitants : près de mes lieux dès la première déclaration,
        // ailleurs (provinces suivies) à partir de 3 personnes. Une seule notification par épisode.
        if (reglages.optBoolean("pannes", true)) {
            try {
                JSONObject miennes = new JSONObject(p.getString("mesdeclarations", "{}"));
                JSONArray pa = lire("rpc/pannes_notif");
                for (int i = 0; i < pa.length(); i++) {
                    JSONObject o = pa.getJSONObject(i);
                    String type = o.optString("type"), lieu = o.optString("lieu_id") + (o.isNull("a_id") ? "" : "_" + o.optString("a_id"));
                    String dep = o.optString("depuis").replaceAll("[^0-9]", "");
                    String id = "p" + type + "_" + lieu + "_" + dep.substring(0, Math.min(12, dep.length()));
                    if (dejaVu(vus, id)) continue;
                    if (System.currentTimeMillis() - miennes.optLong(type + "_" + lieu, 0) < 6 * 3600000L) continue; // ma propre déclaration
                    int n = o.optInt("personnes", 1);
                    double best = 1e9; String nomL = null;
                    for (int j = 0; j < mesLieux.length(); j++) {
                        JSONObject m = mesLieux.optJSONObject(j);
                        if (m == null) continue;
                        double d = km(o.optDouble("lat"), o.optDouble("lon"), m.optDouble("lat"), m.optDouble("lon"));
                        if (d < best) { best = d; nomL = m.optString("nom"); }
                    }
                    boolean proche = best <= rayon;
                    String prov = o.optString("province");
                    boolean suivie = provs == null || provs.length() == 0;
                    if (provs != null) for (int j = 0; j < provs.length(); j++) if (prov.equals(provs.optString(j))) suivie = true;
                    if (!proche && !(n >= 3 && suivie && !presLieux)) continue;
                    boolean route = type.equals("bouchon") || type.equals("route_bloquee") || type.equals("accident") || type.equals("route_inondee");
                    String lieuTxt = o.isNull("a_nom") ? "à " + o.optString("nom") + (o.isNull("ville") ? "" : ", " + o.optString("ville"))
                            : "de " + o.optString("nom") + " vers " + o.optString("a_nom");
                    String quoi = PANNES_NOMS.containsKey(type) ? PANNES_NOMS.get(type) : type;
                    String qui = route ? "signalé par " + n + " personne" + (n > 1 ? "s" : "") : n + " habitant" + (n > 1 ? "s" : "") + " touché" + (n > 1 ? "s" : "");
                    int niv = (n >= 3 || type.equals("accident")) ? 1 : 2;
                    notifierCanal(c, CANAUX[niv], (route ? "Trafic : " : "Panne : ") + quoi, quoi + " " + lieuTxt,
                            quoi + " " + lieuTxt + ", " + qui + (proche && best >= 1 ? " (à " + Math.round(best) + " km de " + nomL + ")" : "") + ".\nDéclaré par des habitants, non vérifié.",
                            "p" + type + "_" + lieu, niv);
                    marquer(p, vus, id);
                }
            } catch (Exception e) { App.noter(c, "pannes", e); }
        }
        // Nouveaux concours et recrutements (désactivé par défaut ; la presse non vérifiée n'est jamais notifiée)
        if (reglages.optBoolean("concours", false)) {
            try {
                String dc = curseur(p, "c");
                JSONArray cc = lire("concours?select=id,intitule,type,date_limite,origine,fiabilite,cree_le&cree_le=gt." + URLEncoder.encode(dc, "UTF-8") + "&order=cree_le.asc&limit=10");
                for (int i = 0; i < cc.length(); i++) {
                    JSONObject o = cc.getJSONObject(i);
                    String id = "c" + o.getLong("id");
                    String d = o.optString("cree_le");
                    if (d.compareTo(dc) > 0) dc = d;
                    if (!concoursFiable(o) || dejaVu(vus, id)) continue;
                    String lim = o.isNull("date_limite") ? "" : "\nInscriptions jusqu’au " + jourFr(o.optString("date_limite"));
                    notifierCanal(c, "concours", "Nouveau : " + typeConcours(o.optString("type")), o.optString("intitule"), o.optString("intitule") + lim, id, 2);
                    marquer(p, vus, id);
                }
                p.edit().putString("depuis_c", dc).apply();
            } catch (Exception e) { App.noter(c, "concours", e); }
        }
        rappels(c);
    }

    static String typeConcours(String t) {
        if ("recrutement".equals(t)) return "recrutement";
        if ("examen".equals(t)) return "examen";
        if ("bourse".equals(t)) return "bourse";
        if ("formation".equals(t)) return "formation";
        if ("resultats".equals(t)) return "résultats";
        return "concours";
    }

    static long jour(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            return f.parse(iso).getTime() / 86400000L;
        } catch (Exception e) { return Long.MIN_VALUE; }
    }

    static String jourFr(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            return new SimpleDateFormat("EEEE d MMMM", Locale.FRENCH).format(f.parse(iso));
        } catch (Exception e) { return iso; }
    }

    // Rappels des concours suivis : 3 jours et 1 jour avant la date limite, la veille des épreuves
    static void rappels(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        JSONArray suivis = new JSONArray(p.getString("suivis", "[]"));
        String faits = "," + p.getString("rappels", "") + ",";
        StringBuilder nouveaux = new StringBuilder(p.getString("rappels", ""));
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        long aujourdhui = jour(f.format(new Date()));
        for (int i = 0; i < suivis.length(); i++) {
            JSONObject s = suivis.getJSONObject(i);
            String id = "c" + s.optLong("id");
            String titre = s.optString("intitule");
            String lim = s.isNull("date_limite") ? null : s.optString("date_limite", null);
            String epr = s.isNull("date_epreuve") ? null : s.optString("date_epreuve", null);
            if (lim != null) {
                long n = jour(lim) - aujourdhui;
                if (n == 3 || n == 1 || n == 0) {
                    String cle = id + ":l" + n;
                    if (!faits.contains("," + cle + ",")) {
                        String quand = n == 0 ? "aujourd’hui" : n == 1 ? "demain" : "dans 3 jours";
                        notifierCanal(c, "concours", "Fin des inscriptions " + quand, titre, titre + "\nDate limite : " + jourFr(lim), id, 1);
                        nouveaux.append(nouveaux.length() > 0 ? "," : "").append(cle);
                    }
                }
            }
            if (epr != null && jour(epr) - aujourdhui == 1) {
                String cle = id + ":e1";
                if (!faits.contains("," + cle + ",")) {
                    notifierCanal(c, "concours", "Épreuves demain", titre, titre + "\nLe " + jourFr(epr), id, 1);
                    nouveaux.append(nouveaux.length() > 0 ? "," : "").append(cle);
                }
            }
        }
        String r = nouveaux.toString();
        if (r.length() > 3000) r = r.substring(r.length() - 3000);
        p.edit().putString("rappels", r).apply();
    }

    static void notifier(Context c, String titre, String court, String long_, String focus, int niveau) {
        notifierCanal(c, CANAUX[Math.max(0, Math.min(3, niveau))], titre, court, long_, focus, niveau);
    }

    static void notifierCanal(Context c, String canal, String titre, String court, String long_, String focus, int niveau) {
        // Action MAIN : Android 16 exige qu'une intention explicite corresponde au filtre de l'activité
        // (MAIN + DEFAULT ; la catégorie LAUNCHER est portée par les icônes, voir Icone.java)
        Intent i = new Intent(Intent.ACTION_MAIN);
        i.setClass(c, MainActivity.class);
        i.putExtra("focus", focus);
        i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, focus.hashCode(), i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = new Notification.Builder(c, canal)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(niveau == 0 ? 0xFFB3261E : 0xFF1D56A5)
                .setContentTitle(titre)
                .setContentText(court)
                .setStyle(new Notification.BigTextStyle().bigText(long_))
                .setContentIntent(pi)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true);
        if (niveau == 0) b.setCategory(Notification.CATEGORY_ALARM);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.notify(focus.hashCode(), b.build());
    }
}
