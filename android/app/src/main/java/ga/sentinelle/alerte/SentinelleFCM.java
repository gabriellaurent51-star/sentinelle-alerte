package ga.sentinelle.alerte;

import android.content.Context;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

// Notifications instantanées : dès qu'il y a du nouveau, le serveur envoie un signal par Firebase
// à tous les téléphones abonnés au sujet « maj ». Le téléphone fait alors tout de suite la même
// vérification que la tâche de fond (réglages, mes lieux, niveaux) et affiche ce qui le concerne.
// Sans Google Play Services ou sans réseau, la vérification toutes les 15 minutes continue.
public class SentinelleFCM extends FirebaseMessagingService {
    static final String SUJET = "maj";

    static void abonner(Context c) {
        try { FirebaseMessaging.getInstance().subscribeToTopic(SUJET); } catch (Throwable e) { }
    }

    @Override
    public void onMessageReceived(RemoteMessage m) {
        // Appelé hors du fil principal : la vérification peut faire ses requêtes ici
        try { Notifs.verifier(this); } catch (Throwable e) { }
        Icone.mettreAJour(this);
    }

    @Override
    public void onNewToken(String jeton) {
        abonner(this);
    }
}
