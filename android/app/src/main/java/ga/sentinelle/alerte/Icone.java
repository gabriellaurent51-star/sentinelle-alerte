package ga.sentinelle.alerte;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import org.json.JSONArray;
import org.json.JSONObject;

// Icône du lanceur qui change pendant une alerte, comme le fait Duolingo : trois icônes dessinées
// à l'avance, chacune déclarée comme une « porte d'entrée » (activity-alias) dans le manifeste.
// On active celle qui convient et on désactive les autres.
//   normale : épingle sur fond bleu
//   alerte  : fond rouge, point d'exclamation (alerte urgente en cours près de mes lieux)
//   meteo   : nuage et pluie (alerte de fortes pluies ou de vents violents près de mes lieux)
// Le changement ne se fait que lorsque l'application n'est pas à l'écran, et au plus une fois
// toutes les 45 minutes, car certains lanceurs retirent l'icône des favoris à chaque changement.
final class Icone {
    static final String NORMALE = "normale", ALERTE = "alerte", METEO = "meteo";
    private static final String[] ETATS = {NORMALE, ALERTE, METEO};
    private static final String[] ALIAS = {".IconeNormale", ".IconeAlerte", ".IconeMeteo"};
    private static final long ECART_MIN = 45 * 60000L;

    // Vrai pendant que l'application est à l'écran (MainActivity entre onResume et onPause)
    static volatile boolean premierPlan;

    private Icone() { }

    private static ComponentName composant(Context c, int i) {
        return new ComponentName(c.getPackageName(), c.getPackageName() + ALIAS[i]);
    }

    static String actuelle(Context c) {
        PackageManager pm = c.getPackageManager();
        for (int i = 1; i < ETATS.length; i++) {
            if (pm.getComponentEnabledSetting(composant(c, i)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return ETATS[i];
        }
        return NORMALE;
    }

    static boolean active(Context c) {
        try {
            return new JSONObject(Notifs.prefs(c).getString("reglages", "{}")).optBoolean("icone", true);
        } catch (Exception e) { return true; }
    }

    // Change l'icône. forcer : sans attendre le délai minimum (retour à l'icône normale demandé par l'utilisateur).
    static synchronized void appliquer(Context c, String voulue, boolean forcer) {
        if (voulue.equals(actuelle(c))) return;
        SharedPreferences p = Notifs.prefs(c);
        long maintenant = System.currentTimeMillis();
        // Le délai minimum ne vaut qu'entre deux changements automatiques
        if (!forcer && maintenant - p.getLong("icone_auto_le", 0) < ECART_MIN) return;
        PackageManager pm = c.getPackageManager();
        int cible = 0;
        for (int i = 0; i < ETATS.length; i++) if (ETATS[i].equals(voulue)) cible = i;
        // D'abord activer la nouvelle porte d'entrée, puis désactiver les autres : il y a toujours une icône.
        pm.setComponentEnabledSetting(composant(c, cible),
                cible == 0 ? PackageManager.COMPONENT_ENABLED_STATE_DEFAULT : PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP);
        for (int i = 0; i < ETATS.length; i++) {
            if (i == cible) continue;
            pm.setComponentEnabledSetting(composant(c, i),
                    i == 0 ? PackageManager.COMPONENT_ENABLED_STATE_DISABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT,
                    PackageManager.DONT_KILL_APP);
        }
        SharedPreferences.Editor e = p.edit().putLong("icone_le", maintenant);
        if (!forcer) e.putLong("icone_auto_le", maintenant);
        e.apply();
    }

    // À l'ouverture de l'application : les alertes en cours sont vues.
    static void vu(Context c) {
        Notifs.prefs(c).edit().putLong("icone_vu_le", System.currentTimeMillis()).apply();
    }

    // Quand l'application passe en arrière-plan : l'utilisateur a vu les alertes (ou a désactivé le réglage),
    // l'icône redevient normale. Elle ne changera de nouveau que pour une alerte arrivée après cette visite.
    static void enQuittant(Context c) {
        try {
            SharedPreferences p = Notifs.prefs(c);
            if (!active(c) || p.getLong("icone_vu_le", 0) >= p.getLong("icone_le", 0)) appliquer(c, NORMALE, true);
        } catch (Throwable e) { }
    }

    // Appelé par la tâche de fond et par le signal Firebase, hors du fil principal.
    static void mettreAJour(Context c) {
        try {
            String voulue = active(c) ? calculer(c) : NORMALE;
            Notifs.prefs(c).edit().putString("icone_voulue", voulue).apply();
            if (!premierPlan) appliquer(c, voulue, !active(c));
        } catch (Throwable e) { }
    }

    private static String calculer(Context c) throws Exception {
        SharedPreferences p = Notifs.prefs(c);
        JSONObject reglages = new JSONObject(p.getString("reglages", "{}"));
        JSONArray provs = reglages.optJSONArray("provinces");
        JSONArray mesLieux = new JSONArray(p.getString("meslieux", "[]"));
        double rayon = reglages.optDouble("rayon", 5);
        // Seulement ce qui est arrivé depuis la dernière ouverture de l'application : ce qui a été vu ne compte plus.
        String depuis = Notifs.iso(p.getLong("icone_vu_le", 0));
        // Le serveur ne renvoie que les alertes encore en cours (visibles et non expirées)
        JSONArray a = Notifs.lire("alertes?select=categorie,niveau,province,lat,lon,origine,fiabilite&niveau=lte.1&categorie=neq.int&cree_le=gt." + depuis + "&limit=200");
        // Signalements urgents encore affichés dans l'application (le serveur écarte les rejetés et les anciens)
        // Seuls les signalements confirmés par la modération peuvent rendre l'icône rouge
        JSONArray s = Notifs.lire("signalements?select=categorie,niveau,province,lat,lon&niveau=eq.0&statut=eq.confirme&cree_le=gt." + depuis + "&limit=100");
        boolean alerte = false, meteo = false;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            boolean estMeteo = "meteo".equals(o.optString("origine")) || "met".equals(o.optString("categorie"));
            if (estMeteo) {
                if (!meteo && concerne(o, mesLieux, provs, Math.max(rayon, 30))) meteo = true;
            } else if (Notifs.niveauAlerte(o) == 0 && concerne(o, mesLieux, provs, rayon)) {
                alerte = true;
            }
        }
        for (int i = 0; i < s.length() && !alerte; i++) {
            JSONObject o = s.getJSONObject(i);
            if (!"met".equals(o.optString("categorie")) && concerne(o, mesLieux, provs, rayon)) alerte = true;
        }
        return alerte ? ALERTE : meteo ? METEO : NORMALE;
    }

    // Même logique que les notifications : près de mes lieux s'il y en a, sinon dans mes provinces suivies,
    // sinon tout le Gabon. Une alerte sans lieu ni province concerne tout le pays.
    private static boolean concerne(JSONObject o, JSONArray mesLieux, JSONArray provs, double rayon) {
        String province = o.isNull("province") ? null : o.optString("province");
        boolean point = !o.isNull("lat") && !o.isNull("lon");
        if (mesLieux.length() > 0) {
            if (point) {
                for (int j = 0; j < mesLieux.length(); j++) {
                    JSONObject m = mesLieux.optJSONObject(j);
                    if (m != null && Notifs.km(o.optDouble("lat"), o.optDouble("lon"), m.optDouble("lat"), m.optDouble("lon")) <= rayon) return true;
                }
                return false;
            }
            if (province == null) return true;
            for (int j = 0; j < mesLieux.length(); j++) {
                JSONObject m = mesLieux.optJSONObject(j);
                if (m != null && province.equals(m.optString("province"))) return true;
            }
            return false;
        }
        if (province == null || provs == null || provs.length() == 0) return true;
        for (int j = 0; j < provs.length(); j++) if (province.equals(provs.optString(j))) return true;
        return false;
    }
}
