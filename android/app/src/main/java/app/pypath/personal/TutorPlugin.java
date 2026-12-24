package app.pypath.personal;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Keeps the owner's NVIDIA key and talks to NVIDIA.
 *
 * The key comes in once, when it is typed. It is locked with a secret that lives in Android Keystore and never leaves
 * this phone. There is no method that gives the key back to the web side. It is only ever sent to ADDRESS.
 * Never log the key, and never put it in an error message.
 */
@CapacitorPlugin(name = "Tutor")
public class TutorPlugin extends Plugin {

    private static final String ADDRESS = "https://integrate.api.nvidia.com/v1/chat/completions";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String LOCK = "pypath-tutor";
    private static final String CIPHER = "AES/GCM/NoPadding";

    private final ExecutorService workers = Executors.newCachedThreadPool();
    private final Map<String, HttpURLConnection> running = new ConcurrentHashMap<>();
    private final Set<String> stopped = ConcurrentHashMap.newKeySet();

    private SharedPreferences store() {
        return getContext().getSharedPreferences("tutor", Context.MODE_PRIVATE);
    }

    private static SecretKey lock() throws GeneralSecurityException, IOException {
        KeyStore keystore = KeyStore.getInstance(KEYSTORE);
        keystore.load(null);
        if (keystore.getKey(LOCK, null) instanceof SecretKey found) return found;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        generator.init(
            new KeyGenParameterSpec.Builder(LOCK, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return generator.generateKey();
    }

    /** The key, or null when there is none, or when this phone can no longer open it. */
    private String readKey() {
        String box = store().getString("box", null);
        String iv = store().getString("iv", null);
        if (box == null || iv == null) return null;
        try {
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.DECRYPT_MODE, lock(), new GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(box, Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            return null;
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(new JSObject().put("hasKey", readKey() != null));
    }

    @PluginMethod
    public void saveKey(PluginCall call) {
        String key = call.getString("key", "").trim();
        // Only plain visible characters. A line break here could change the request.
        if (!key.matches("[\\x21-\\x7E]{10,400}")) {
            call.reject("This does not look like a key", "BAD_KEY");
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.ENCRYPT_MODE, lock());
            byte[] box = cipher.doFinal(key.getBytes(StandardCharsets.UTF_8));
            boolean saved = store()
                .edit()
                .putString("box", Base64.encodeToString(box, Base64.NO_WRAP))
                .putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                .commit();
            if (saved) call.resolve();
            else call.reject("The key could not be saved", "NOT_SAVED");
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            call.reject("The key could not be saved", "NOT_SAVED");
        }
    }

    @PluginMethod
    public void removeKey(PluginCall call) {
        store().edit().clear().commit();
        try {
            KeyStore keystore = KeyStore.getInstance(KEYSTORE);
            keystore.load(null);
            keystore.deleteEntry(LOCK);
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            // The locked text is already gone, so the key cannot be read any more.
        }
        call.resolve();
    }

    /** Sends `body` and passes on every line of the answer as a "line" event. */
    @PluginMethod
    public void ask(PluginCall call) {
        String id = call.getString("id");
        String body = call.getString("body");
        if (id == null || body == null) {
            call.reject("Nothing to ask", "FAILED");
            return;
        }
        workers.execute(() -> {
            String key = readKey();
            if (key == null) {
                call.reject("No key", "NO_KEY");
                return;
            }
            HttpURLConnection web = null;
            try {
                web = (HttpURLConnection) new URL(ADDRESS).openConnection();
                running.put(id, web);
                web.setRequestMethod("POST");
                web.setInstanceFollowRedirects(false); // The key goes to this address and nowhere else.
                web.setUseCaches(false);
                web.setConnectTimeout(15_000);
                web.setReadTimeout(60_000);
                web.setDoOutput(true);
                web.setRequestProperty("Authorization", "Bearer " + key);
                web.setRequestProperty("Content-Type", "application/json");
                web.setRequestProperty("Accept", "text/event-stream");
                if (stopped.contains(id)) throw new IOException("Stopped");
                try (OutputStream out = web.getOutputStream()) {
                    out.write(body.getBytes(StandardCharsets.UTF_8));
                }
                int status = web.getResponseCode();
                if (status != 200) {
                    call.reject("NVIDIA answered " + status, codeFor(status));
                    return;
                }
                try (BufferedReader in = new BufferedReader(new InputStreamReader(web.getInputStream(), StandardCharsets.UTF_8))) {
                    for (String line = in.readLine(); line != null; line = in.readLine()) {
                        if (stopped.contains(id)) break;
                        if (!line.isEmpty()) notifyListeners("line", new JSObject().put("id", id).put("line", line));
                    }
                }
                call.resolve();
            } catch (SocketTimeoutException e) {
                call.reject("Too slow", "SLOW");
            } catch (IOException | RuntimeException e) {
                if (stopped.contains(id)) call.resolve();
                else call.reject("No connection", "OFFLINE");
            } finally {
                running.remove(id);
                stopped.remove(id);
                if (web != null) web.disconnect();
            }
        });
    }

    private static String codeFor(int status) {
        if (status == 401 || status == 403) return "BAD_KEY";
        if (status == 402 || status == 429) return "LIMIT";
        if (status == 404 || status == 410) return "NO_MODEL";
        if (status == 202 || status >= 500) return "BUSY";
        return "FAILED";
    }

    @PluginMethod
    public void stop(PluginCall call) {
        String id = call.getString("id");
        if (id != null) {
            stopped.add(id); // Also when the question has not left the phone yet.
            HttpURLConnection web = running.get(id);
            if (web != null) web.disconnect();
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        workers.shutdownNow();
    }
}
