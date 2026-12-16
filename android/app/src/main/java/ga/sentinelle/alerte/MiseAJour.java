package ga.sentinelle.alerte;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

// Mise à jour de la version installée hors Play Store, depuis le dépôt GitHub du projet.
// L'application n'installe rien elle-même (pas d'autorisation « installer des applications »,
// que Google Play Protect bloque) : elle ouvre le téléchargement dans le navigateur, puis
// Android installe la mise à jour par sa procédure habituelle. Android refuse toute mise à jour
// qui ne serait pas signée avec la même clé que l'application installée.
final class MiseAJour {
    private MiseAJour() { }

    // Seules ces adresses sont acceptées
    static final String DEPOT = "https://raw.githubusercontent.com/gabriellaurent51-star/sentinelle-alerte/";
    static final String DEPOT2 = "https://github.com/gabriellaurent51-star/sentinelle-alerte/";

    // Vrai pour la version « github » (indiquée dans son manifeste), faux pour la version Play Store
    static boolean possible(Context c) {
        try {
            ApplicationInfo ai = c.getPackageManager().getApplicationInfo(c.getPackageName(), PackageManager.GET_META_DATA);
            return ai.metaData != null && "github".equals(ai.metaData.getString("sa.canal"));
        } catch (Exception e) { return false; }
    }

    @SuppressWarnings("deprecation")
    static long code(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        } catch (Exception e) { return 0; }
    }

    static boolean ouvrir(Context c, String url) {
        if (url == null || !(url.startsWith(DEPOT) || url.startsWith(DEPOT2))) return false;
        try {
            c.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Throwable t) { return false; }
    }
}
