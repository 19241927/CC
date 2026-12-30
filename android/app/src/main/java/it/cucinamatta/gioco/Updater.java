package it.cucinamatta.gioco;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/** Cerca l'ultima release su GitHub e, se il giocatore vuole, la installa. */
class Updater {
    private static final String LATEST = "https://api.github.com/repos/" + BuildConfig.REPO + "/releases/latest";
    private static final String APK = "https://github.com/" + BuildConfig.REPO + "/releases/download/%s/cucina-matta.apk";
    private static final String ACTION = BuildConfig.APPLICATION_ID + ".INSTALL";

    private final Activity activity;
    private String waitingForPermission;

    private final BroadcastReceiver result = new BroadcastReceiver() {
        @SuppressWarnings("deprecation")
        @Override public void onReceive(Context context, Intent intent) {
            int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) activity.startActivity(confirm);
            } else if (status != PackageInstaller.STATUS_SUCCESS && status != PackageInstaller.STATUS_FAILURE_ABORTED) {
                Log.w("Updater", "Installazione fallita: " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                toast("Aggiornamento non riuscito");
            }
        }
    };

    Updater(Activity activity) {
        this.activity = activity;
        IntentFilter filter = new IntentFilter(ACTION);
        if (Build.VERSION.SDK_INT >= 33) activity.registerReceiver(result, filter, Context.RECEIVER_NOT_EXPORTED);
        else activity.registerReceiver(result, filter);
    }

    void close() { activity.unregisterReceiver(result); }

    void check() {
        new Thread(() -> {
            try (InputStream in = open(LATEST)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                copy(in, out);
                String tag = new JSONObject(out.toString("UTF-8")).getString("tag_name");
                if (Integer.parseInt(tag.substring(1)) > BuildConfig.VERSION_CODE) ui(() -> ask(tag));
            } catch (Exception e) {
                Log.i("Updater", "Controllo aggiornamenti saltato", e); // senza rete si gioca lo stesso
            }
        }).start();
    }

    private void ask(String tag) {
        new AlertDialog.Builder(activity)
            .setTitle("Nuova versione disponibile")
            .setMessage("Vuoi aggiornare Cucina Matta? I tuoi record restano salvati.")
            .setPositiveButton("Aggiorna", (d, w) -> install(tag))
            .setNegativeButton("Più tardi", null)
            .show();
    }

    private void install(String tag) {
        if (!activity.getPackageManager().canRequestPackageInstalls()) {
            waitingForPermission = tag;
            toast("Consenti a Cucina Matta di installare app, poi torna indietro");
            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + activity.getPackageName())));
            return;
        }
        toast("Scarico l'aggiornamento…");
        new Thread(() -> {
            try { download(tag); } catch (Exception e) {
                Log.w("Updater", "Download fallito", e);
                ui(() -> toast("Download non riuscito, riprova più tardi"));
            }
        }).start();
    }

    /** Al ritorno dalle impostazioni riprende l'installazione. */
    void resume() {
        String tag = waitingForPermission;
        waitingForPermission = null;
        if (tag != null && activity.getPackageManager().canRequestPackageInstalls()) install(tag);
    }

    private void download(String tag) throws IOException {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
            new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(activity.getPackageName());
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = open(String.format(APK, tag)); OutputStream out = session.openWrite("apk", 0, -1)) {
                copy(in, out);
                session.fsync(out);
            }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            Intent intent = new Intent(ACTION).setPackage(activity.getPackageName());
            session.commit(PendingIntent.getBroadcast(activity, id, intent, flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            try { installer.abandonSession(id); } catch (RuntimeException ignored) { /* già chiusa */ }
            throw e;
        }
    }

    private static InputStream open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "CucinaMatta");
        if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
        return c.getInputStream();
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[65536];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
    }

    private void ui(Runnable r) {
        activity.runOnUiThread(() -> { if (!activity.isFinishing() && !activity.isDestroyed()) r.run(); });
    }

    private void toast(String text) { Toast.makeText(activity, text, Toast.LENGTH_LONG).show(); }
}
