package ga.sentinelle.alerte;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

// Mise à jour de la version installée hors Play Store, depuis le dépôt GitHub du projet.
// La version Play Store ne déclare pas l'autorisation d'installer : elle se met à jour par le Play Store.
final class MiseAJour {
    private MiseAJour() { }

    // Seules ces adresses sont acceptées pour télécharger une mise à jour
    static final String DEPOT = "https://raw.githubusercontent.com/gabriellaurent51-star/sentinelle-alerte/";
    static final String DEPOT2 = "https://github.com/gabriellaurent51-star/sentinelle-alerte/";

    static boolean possible(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), PackageManager.GET_PERMISSIONS);
            if (p.requestedPermissions != null)
                for (String s : p.requestedPermissions) if ("android.permission.REQUEST_INSTALL_PACKAGES".equals(s)) return true;
        } catch (Exception e) { }
        return false;
    }

    @SuppressWarnings("deprecation")
    static long code(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        } catch (Exception e) { return 0; }
    }

    static void signaler(final MainActivity a, final String js) {
        a.runOnUiThread(new Runnable() { @Override public void run() {
            try { if (a.web != null) a.web.evaluateJavascript(js, null); } catch (Throwable t) { }
        } });
    }

    // Télécharge l'APK, vérifie son empreinte SHA-256, puis demande au système de l'installer
    static void installer(final MainActivity a, final String url, final String empreinte) {
        if (url == null || !(url.startsWith(DEPOT) || url.startsWith(DEPOT2)) || empreinte == null || !empreinte.matches("[0-9a-fA-F]{64}")) {
            signaler(a, "window.saMaj&&saMaj('erreur','Adresse de mise à jour refusée.')");
            return;
        }
        new Thread(new Runnable() { @Override public void run() {
            File f = new File(a.getCacheDir(), "mise-a-jour.apk");
            try {
                HttpURLConnection cx = (HttpURLConnection) new URL(url).openConnection();
                cx.setInstanceFollowRedirects(true);
                cx.setConnectTimeout(20000); cx.setReadTimeout(30000);
                cx.setRequestProperty("User-Agent", "SentinelleAlerte");
                int code = cx.getResponseCode();
                if (code != 200) throw new Exception("le serveur a répondu " + code);
                long total = cx.getContentLengthLong();
                MessageDigest sha = MessageDigest.getInstance("SHA-256");
                InputStream in = cx.getInputStream();
                OutputStream out = new FileOutputStream(f);
                byte[] b = new byte[65536]; long lu = 0; int n, dernier = -1;
                while ((n = in.read(b)) > 0) {
                    out.write(b, 0, n); sha.update(b, 0, n); lu += n;
                    int p = total > 0 ? (int) (lu * 100 / total) : -1;
                    if (p != dernier && (p % 5 == 0)) { dernier = p; signaler(a, "window.saMaj&&saMaj('progres'," + p + ")"); }
                }
                out.close(); in.close();
                StringBuilder h = new StringBuilder();
                for (byte x : sha.digest()) h.append(String.format("%02x", x));
                if (!h.toString().equalsIgnoreCase(empreinte)) { f.delete(); throw new Exception("fichier abîmé ou modifié (empreinte différente)"); }
                a.runOnUiThread(new Runnable() { @Override public void run() { lancer(a, f); } });
            } catch (Throwable t) {
                f.delete();
                signaler(a, "window.saMaj&&saMaj('erreur'," + org.json.JSONObject.quote("Téléchargement impossible : " + t.getMessage()) + ")");
            }
        } }).start();
    }

    static void lancer(MainActivity a, File f) {
        // Android 8 et plus : l'utilisateur doit autoriser Sentinelle à installer des applications (une seule fois)
        if (Build.VERSION.SDK_INT >= 26 && !a.getPackageManager().canRequestPackageInstalls()) {
            signaler(a, "window.saMaj&&saMaj('autoriser')");
            try {
                a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
            } catch (Throwable t) { }
            return;
        }
        try {
            PackageInstaller pi = a.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            sp.setAppPackageName(a.getPackageName());
            if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            int id = pi.createSession(sp);
            PackageInstaller.Session s = pi.openSession(id);
            OutputStream out = s.openWrite("sentinelle.apk", 0, f.length());
            InputStream in = new FileInputStream(f);
            byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            s.fsync(out); in.close(); out.close();
            Intent retour = new Intent(a, Recepteur.class).setAction("ga.sentinelle.alerte.MAJ");
            int drapeaux = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(a, id, retour, drapeaux).getIntentSender());
            s.close();
            signaler(a, "window.saMaj&&saMaj('installation')");
        } catch (Throwable t) {
            signaler(a, "window.saMaj&&saMaj('erreur'," + org.json.JSONObject.quote("Installation impossible : " + t.getMessage()) + ")");
        }
    }

    // Réponse du système : confirmation à afficher, succès ou échec
    public static class Recepteur extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            int etat = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (etat == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirmer = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirmer != null) { confirmer.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); c.startActivity(confirmer); }
            } else if (etat != PackageInstaller.STATUS_SUCCESS) {
                String m = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                Toast.makeText(c, "Mise à jour non installée" + (m != null ? " : " + m : "."), Toast.LENGTH_LONG).show();
            }
            new File(c.getCacheDir(), "mise-a-jour.apk").delete();
        }
    }
}
