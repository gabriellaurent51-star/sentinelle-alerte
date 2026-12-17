package ga.sentinelle.alerte;

import android.app.job.JobParameters;
import android.app.job.JobService;

// Tâche de fond lancée par Android environ toutes les 15 minutes, même application fermée.
public class Veille extends JobService {
    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(new Tache(this, p)).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }

    private static class Tache implements Runnable {
        private final Veille service;
        private final JobParameters params;
        Tache(Veille service, JobParameters params) { this.service = service; this.params = params; }
        @Override public void run() {
            try { Notifs.verifier(service); } catch (Exception e) { }
            Icone.mettreAJour(service);
            service.jobFinished(params, false);
        }
    }
}
