package ga.sentinelle.alerte;

import android.app.Application;
import java.io.PrintWriter;
import java.io.StringWriter;

// Enregistre la cause d'un éventuel plantage, pour l'afficher au lancement suivant.
public class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Thread.setDefaultUncaughtExceptionHandler(new Gardien(this, Thread.getDefaultUncaughtExceptionHandler()));
        SentinelleFCM.abonner(this);
    }

    static String trace(Throwable t) {
        StringWriter w = new StringWriter();
        t.printStackTrace(new PrintWriter(w));
        String s = w.toString();
        return s.length() > 6000 ? s.substring(0, 6000) : s;
    }

    private static class Gardien implements Thread.UncaughtExceptionHandler {
        private final App app;
        private final Thread.UncaughtExceptionHandler suite;
        Gardien(App app, Thread.UncaughtExceptionHandler suite) { this.app = app; this.suite = suite; }
        @Override public void uncaughtException(Thread th, Throwable e) {
            try {
                Notifs.prefs(app).edit().putString("plantage", "Version " + BuildConfigInfo.version(app) + ", Android " + android.os.Build.VERSION.RELEASE
                        + " (" + android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL + ")\n\n" + trace(e)).commit();
            } catch (Throwable ignore) { }
            if (suite != null) suite.uncaughtException(th, e);
        }
    }
}
