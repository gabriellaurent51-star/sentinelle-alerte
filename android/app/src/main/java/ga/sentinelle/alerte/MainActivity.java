package ga.sentinelle.alerte;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import java.util.Locale;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

public class MainActivity extends Activity {
    static final int CHOIX_PHOTO = 1, PRISE_PHOTO = 3;
    static final int PERMISSION_POSITION = 2, PERMISSION_NOTIF = 4, PERMISSION_STOCKAGE = 5;
    WebView web;
    ValueCallback<Uri[]> rappelPhoto;
    GeolocationPermissions.Callback rappelPosition;
    String originePosition;
    Uri photoPrise;
    String focus;
    boolean pageChargee;
    TextToSpeech voix;
    boolean voixPrete;
    String aLire;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Plantage au lancement précédent : on affiche sa cause, avec un bouton pour l'envoyer
        String plantage = Notifs.prefs(this).getString("plantage", null);
        if (plantage != null) {
            Notifs.prefs(this).edit().remove("plantage").commit();
            afficherRapport(plantage);
            return;
        }
        try { Notifs.canaux(this); Notifs.planifier(this); } catch (Throwable t) { incident(t); }
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#EEF2F5"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setGeolocationEnabled(true);
        s.setSupportZoom(false);
        s.setSupportMultipleWindows(true);
        web.setWebViewClient(new Navigateur(this));
        web.setWebChromeClient(new Chrome(this));
        web.addJavascriptInterface(new Pont(this), "SentinelleAndroid");
        FrameLayout racine = new FrameLayout(this);
        racine.setBackgroundColor(Color.parseColor("#EEF2F5"));
        racine.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        try { racine.setOnApplyWindowInsetsListener(new Marges()); } catch (Throwable t) { incident(t); }
        setContentView(racine);
        // Android 15 et plus : l'application s'affiche sous les barres du système (bord à bord).
        // Les marges ci-dessous gardent la page hors de la barre d'état, de la barre de navigation et du clavier.
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                getWindow().setDecorFitsSystemWindows(false);
                // Après setContentView : la fenêtre a sa vue racine (Android 17 plantait si on la demandait avant)
                WindowInsetsController c = getWindow().getInsetsController();
                if (c != null) c.setSystemBarsAppearance(WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                        WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            } else {
                getWindow().setStatusBarColor(Color.parseColor("#EEF2F5"));
                getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            }
        } catch (Throwable t) { incident(t); }
        // Retour (Android 13 et plus, obligatoire pour Android 16) : ferme d'abord un menu ouvert
        try {
            if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new RetourPrevu(this));
        } catch (Throwable t) { incident(t); }
        focus = lireFocus(getIntent());
        web.loadUrl("file:///android_asset/index.html");
        // Première ouverture : demander l'autorisation d'afficher des notifications (Android 13 et plus)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !Notifs.prefs(this).getBoolean("notif_demandee", false)) {
            Notifs.prefs(this).edit().putBoolean("notif_demandee", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_NOTIF);
        }
    }

    void incident(Throwable t) {
        try { Notifs.prefs(this).edit().putString("incident", "Version " + BuildConfigInfo.version(this) + ", Android " + Build.VERSION.RELEASE + "\n\n" + App.trace(t)).apply(); } catch (Throwable ignore) { }
    }

    // Écran de secours : la cause du plantage, à partager, puis relance normale
    void afficherRapport(String texte) {
        android.widget.LinearLayout l = new android.widget.LinearLayout(this);
        l.setOrientation(android.widget.LinearLayout.VERTICAL);
        int m = (int) (16 * getResources().getDisplayMetrics().density);
        l.setPadding(m, m * 3, m, m * 2);
        l.setBackgroundColor(Color.WHITE);
        android.widget.TextView t = new android.widget.TextView(this);
        t.setText("L’application s’est fermée lors de la dernière ouverture. Envoyez ce rapport pour que le problème soit corrigé.");
        t.setTextSize(17);
        t.setTextColor(Color.parseColor("#17212F"));
        l.addView(t);
        android.widget.Button envoyer = new android.widget.Button(this);
        envoyer.setText("Envoyer le rapport");
        envoyer.setOnClickListener(new Bouton(this, texte, false));
        l.addView(envoyer);
        android.widget.Button relancer = new android.widget.Button(this);
        relancer.setText("Ouvrir l’application");
        relancer.setOnClickListener(new Bouton(this, null, true));
        l.addView(relancer);
        android.widget.ScrollView sv = new android.widget.ScrollView(this);
        android.widget.TextView d = new android.widget.TextView(this);
        d.setText(texte);
        d.setTextSize(11);
        d.setTextIsSelectable(true);
        d.setTypeface(android.graphics.Typeface.MONOSPACE);
        sv.addView(d);
        l.addView(sv);
        setContentView(l);
    }

    private static class Bouton implements View.OnClickListener {
        private final MainActivity a; private final String texte; private final boolean relancer;
        Bouton(MainActivity a, String texte, boolean relancer) { this.a = a; this.texte = texte; this.relancer = relancer; }
        @Override public void onClick(View v) {
            if (relancer) { a.recreate(); return; }
            a.partager("Rapport de plantage Sentinelle Alerte\n\n" + texte);
        }
    }

    static String lireFocus(Intent i) {
        String f = i != null ? i.getStringExtra("focus") : null;
        return f != null && f.matches("^([asc][0-9]{1,12}|resume)$") ? f : null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        focus = lireFocus(i);
        envoyerFocus();
    }

    void envoyerFocus() {
        if (focus == null || !pageChargee || web == null) return;
        String f = focus;
        focus = null;
        if ("resume".equals(f)) web.evaluateJavascript("document.getElementById('bResume').click()", null);
        else web.evaluateJavascript("window.saFocus&&saFocus('" + f + "')", null);
    }

    // Lecture à voix haute avec la voix française du téléphone
    void lire(String t) {
        if (voix == null) {
            aLire = t;
            voix = new TextToSpeech(this, new VoixPrete(this));
            return;
        }
        if (!voixPrete) { aLire = t; return; }
        voix.speak(t, TextToSpeech.QUEUE_FLUSH, null, "sa");
    }

    void partager(String t) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, t);
        try { startActivity(Intent.createChooser(i, "Partager avec")); } catch (Exception e) { }
    }

    void composer(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_DIAL, u)); } catch (Exception e) { }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.onResume(); web.resumeTimers(); }
        Icone.premierPlan = true;
        Icone.vu(this);
        Notifs.toutEffacer(this);
    }

    @Override
    protected void onPause() {
        Icone.premierPlan = false;
        // La page ne tourne plus en arrière-plan : elle ne marque plus rien comme « vu » à la place de l'utilisateur,
        // et ne consomme plus de batterie ni de data. Les notifications restent assurées par Veille et Firebase.
        if (web != null) { web.onPause(); web.pauseTimers(); }
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        Icone.enQuittant(this);
    }

    @Override
    protected void onDestroy() {
        if (voix != null) voix.shutdown();
        super.onDestroy();
    }

    void ouvrirLien(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
    }

    void prendrePhoto() {
        if (Build.VERSION.SDK_INT < 29 && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            rendrePhoto(null);
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, PERMISSION_STOCKAGE);
            return;
        }
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, "signalement_" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            if (Build.VERSION.SDK_INT >= 29) v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Sentinelle Alerte");
            photoPrise = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, photoPrise);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(i, PRISE_PHOTO);
        } catch (Exception e) {
            supprimerPhotoVide();
            choisirPhoto();
        }
    }

    void choisirPhoto() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("image/*");
        try { startActivityForResult(Intent.createChooser(i, "Choisir une photo"), CHOIX_PHOTO); }
        catch (Exception e) { rendrePhoto(null); }
    }

    void rendrePhoto(Uri u) {
        if (rappelPhoto != null) rappelPhoto.onReceiveValue(u == null ? null : new Uri[]{u});
        rappelPhoto = null;
    }

    void supprimerPhotoVide() {
        if (photoPrise != null) try { getContentResolver().delete(photoPrise, null, null); } catch (Exception e) { }
        photoPrise = null;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (code == PERMISSION_POSITION && rappelPosition != null) {
            rappelPosition.invoke(originePosition, ok, false);
            rappelPosition = null;
        } else if (code == PERMISSION_STOCKAGE && ok) {
            Toast.makeText(this, "C’est autorisé : touchez de nouveau « Prendre une photo ».", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == CHOIX_PHOTO) {
            rendrePhoto(result == RESULT_OK && data != null ? data.getData() : null);
        } else if (code == PRISE_PHOTO) {
            if (result == RESULT_OK && photoPrise != null) { rendrePhoto(photoPrise); photoPrise = null; }
            else { supprimerPhotoVide(); rendrePhoto(null); }
        }
    }

    // Retour : ferme d'abord un menu ou une fenêtre ouverte, sinon quitte l'application.
    @Override
    public void onBackPressed() { if (web == null) finish(); else retour(); }

    @SuppressWarnings("unchecked")
    void retour() {
        web.evaluateJavascript(
            "(function(){var o=!document.getElementById('fond').hidden||!document.getElementById('pop').hidden;" +
            "if(o){dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return true;}" +
            "if(window.saLoin&&saLoin()){saRevoir();return true;}return false;})()",
            new Retour(this));
    }

    // Utilisée seulement à partir d'Android 13 (voir le test de version dans onCreate)
    @android.annotation.TargetApi(33)
    private static class RetourPrevu implements OnBackInvokedCallback {
        private final MainActivity a;
        RetourPrevu(MainActivity a) { this.a = a; }
        @Override public void onBackInvoked() { a.retour(); }
    }

    // Marges égales aux barres du système et au clavier
    private static class Marges implements View.OnApplyWindowInsetsListener {
        @Override
        @SuppressWarnings("deprecation")
        public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets k = in.getInsets(WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, Math.max(b.bottom, k.bottom));
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        }
    }

    @SuppressWarnings("rawtypes")
    private static class Retour implements ValueCallback {
        private final MainActivity a;
        Retour(MainActivity a) { this.a = a; }
        @Override public void onReceiveValue(Object v) { if (!"true".equals(v)) a.finish(); }
    }

    private static class Navigateur extends WebViewClient {
        private final MainActivity a;
        Navigateur(MainActivity a) { this.a = a; }
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("http".equals(u.getScheme()) || "https".equals(u.getScheme())) { a.ouvrirLien(u); return true; }
            if ("tel".equals(u.getScheme())) { a.composer(u); return true; }
            return false;
        }
        @Override
        public void onPageFinished(WebView v, String url) {
            a.pageChargee = true;
            a.envoyerFocus();
        }
    }

    private static class Chrome extends WebChromeClient {
        private final MainActivity a;
        Chrome(MainActivity a) { this.a = a; }
        @Override
        public boolean onCreateWindow(WebView v, boolean dialog, boolean user, android.os.Message msg) {
            WebView.HitTestResult h = v.getHitTestResult();
            String url = h != null ? h.getExtra() : null;
            if (url != null) a.ouvrirLien(Uri.parse(url));
            return false;
        }
        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
            if (a.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { cb.invoke(origin, true, false); return; }
            a.rappelPosition = cb; a.originePosition = origin;
            a.requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, PERMISSION_POSITION);
        }
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (a.rappelPhoto != null) a.rappelPhoto.onReceiveValue(null);
            a.rappelPhoto = cb;
            if (p.isCaptureEnabled()) a.prendrePhoto(); else a.choisirPhoto();
            return true;
        }
    }

    // Pont entre la page et Android : réglages et autorisation des notifications.
    private static class Pont {
        private final MainActivity a;
        Pont(MainActivity a) { this.a = a; }
        @JavascriptInterface public String prefs() { return Notifs.prefs(a).getString("reglages", "{}"); }
        @JavascriptInterface public void enregistrer(String json) {
            if (json != null && json.length() < 2000) Notifs.prefs(a).edit().putString("reglages", json).apply();
        }
        @JavascriptInterface public void essai() {
            Notifs.notifier(a, "Notifications activées", "Vous serez prévenu des alertes que vous suivez.",
                    "Vous serez prévenu des alertes que vous suivez. Ceci est un essai.", "essai", 1);
        }
        @JavascriptInterface public boolean autorise() {
            boolean perm = Build.VERSION.SDK_INT < 33 || a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
            return perm && Notifs.autorise(a);
        }
        @JavascriptInterface public void demander() { a.runOnUiThread(new Demande(a)); }
        @JavascriptInterface public void vu() { Notifs.vu(a); }
        @JavascriptInterface public void partager(String t) {
            if (t != null && t.length() < 4000) a.runOnUiThread(new Partage(a, t));
        }
        @JavascriptInterface public void lire(String t) {
            if (t != null && t.length() < 4000) a.runOnUiThread(new Lecture(a, t));
        }
        // Mes propres déclarations de panne ou de trafic : pas de notification pour moi-même
        @JavascriptInterface public void jaiDeclare(String cle) {
            if (cle == null || cle.length() > 80) return;
            try {
                org.json.JSONObject o = new org.json.JSONObject(Notifs.prefs(a).getString("mesdeclarations", "{}"));
                o.put(cle, System.currentTimeMillis());
                Notifs.prefs(a).edit().putString("mesdeclarations", o.toString()).apply();
            } catch (Exception e) { }
        }
        // Mise à jour depuis GitHub (version installée hors Play Store seulement)
        @JavascriptInterface public boolean iconeVivante() { return true; }
        @JavascriptInterface public void lu(String ids) { Notifs.lus(a, ids); }
        @JavascriptInterface public String icone() { return Icone.actuelle(a); }
        @JavascriptInterface public boolean peutMettreAJour() { return MiseAJour.possible(a); }
        @JavascriptInterface public String versionCode() { return String.valueOf(MiseAJour.code(a)); }
        @JavascriptInterface public String versionNom() { return BuildConfigInfo.version(a); }
        @JavascriptInterface public boolean mettreAJour(String url, String empreinte) { return MiseAJour.possible(a) && MiseAJour.ouvrir(a, url); }
        @JavascriptInterface public String incident() { return Notifs.prefs(a).getString("incident", ""); }
        @JavascriptInterface public void oublierIncident() { Notifs.prefs(a).edit().remove("incident").apply(); }
        @JavascriptInterface public void mesLieux(String json) {
            if (json != null && json.length() < 4000) Notifs.prefs(a).edit().putString("meslieux", json).apply();
        }
        @JavascriptInterface public void suivre(String json) {
            if (json != null && json.length() < 20000) Notifs.prefs(a).edit().putString("suivis", json).apply();
        }
    }

    private static class Partage implements Runnable {
        private final MainActivity a; private final String t;
        Partage(MainActivity a, String t) { this.a = a; this.t = t; }
        @Override public void run() { a.partager(t); }
    }

    private static class Lecture implements Runnable {
        private final MainActivity a; private final String t;
        Lecture(MainActivity a, String t) { this.a = a; this.t = t; }
        @Override public void run() { a.lire(t); }
    }

    private static class VoixPrete implements TextToSpeech.OnInitListener {
        private final MainActivity a;
        VoixPrete(MainActivity a) { this.a = a; }
        @Override public void onInit(int etat) {
            if (etat != TextToSpeech.SUCCESS) {
                Toast.makeText(a, "Aucune voix de synthèse n’est installée sur ce téléphone.", Toast.LENGTH_LONG).show();
                return;
            }
            int r = a.voix.setLanguage(Locale.FRANCE);
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) a.voix.setLanguage(Locale.FRENCH);
            a.voix.setSpeechRate(0.95f);
            a.voixPrete = true;
            if (a.aLire != null) { a.voix.speak(a.aLire, TextToSpeech.QUEUE_FLUSH, null, "sa"); a.aLire = null; }
        }
    }

    private static class Demande implements Runnable {
        private final MainActivity a;
        Demande(MainActivity a) { this.a = a; }
        @Override public void run() {
            if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                    && a.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) | !Notifs.prefs(a).getBoolean("notif_refusee", false)) {
                Notifs.prefs(a).edit().putBoolean("notif_refusee", true).apply();
                a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_NOTIF);
            } else {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName());
                try { a.startActivity(i); } catch (Exception e) { }
            }
        }
    }
}
