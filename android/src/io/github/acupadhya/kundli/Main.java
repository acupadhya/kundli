package io.github.acupadhya.kundli;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.MediaStore;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import org.json.JSONObject;

/**
 * Shows the published app. Its service worker keeps a copy on the phone, so it works offline after
 * the first start, and publishing the site also updates this app.
 */
public class Main extends Activity {
    private static final String HOME = "https://acupadhya.github.io/kundli/";
    private static final int PHOTO = 1, LOCATION = 2, CONTACT = 3;

    // The entries in the manifest that carry the icons, in the order of THEMES.
    private static final List<String> THEMES = Arrays.asList("sky", "amber", "midnight", "knight", "white", "cream");
    private static final String[] ENTRIES = {"MainActivity", "Amber", "Midnight", "Knight", "White", "Cream"};
    private static final int[] ICONS = {R.mipmap.icon, R.mipmap.icon_amber, R.mipmap.icon_midnight, R.mipmap.icon_knight, R.mipmap.icon_white, R.mipmap.icon_cream};

    private volatile int icon = -1; // the theme the page last named
    private WebView web;
    private ValueCallback<Uri[]> photo;
    private GeolocationPermissions.Callback location;
    private String locationOrigin;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#06101f"));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        web.addJavascriptInterface(this, "KundliApp");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Prompts());
        setContentView(web);
        if (isNewVersion() || state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    /** True once after each install. The page takes over its own new version only on Home, so the app then starts there. */
    private boolean isNewVersion() {
        try {
            long now = getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime;
            SharedPreferences kept = getPreferences(MODE_PRIVATE);
            if (kept.getLong("installed", 0) == now) return false;
            kept.edit().putLong("installed", now).apply();
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    /** The page calls this with its theme colour. */
    @JavascriptInterface public void bars(String colour) {
        int c = Color.parseColor(colour);
        runOnUiThread(() -> {
            getWindow().setStatusBarColor(c);
            getWindow().setNavigationBarColor(c);
            boolean light = Color.luminance(c) > 0.5;
            getWindow().getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        });
    }

    /** The page calls this with its theme. The home screen gets the icon once the app is left, as some phones close an app whose entry changes. */
    @SuppressWarnings("deprecation")
    @JavascriptInterface public void icon(String theme) {
        int i = THEMES.indexOf(theme);
        if (i < 0) return;
        icon = i;
        if (Build.VERSION.SDK_INT >= 28) runOnUiThread(() -> setTaskDescription(new ActivityManager.TaskDescription("LokaYantra", ICONS[i])));
    }

    @Override protected void onStop() {
        super.onStop();
        if (icon < 0) return;
        turn(icon, true); // first, so that there is always one
        for (int i = 0; i < ENTRIES.length; i++) if (i != icon) turn(i, false);
    }

    private void turn(int i, boolean on) {
        PackageManager all = getPackageManager();
        ComponentName entry = new ComponentName(this, Main.class.getPackage().getName() + "." + ENTRIES[i]);
        int now = all.getComponentEnabledSetting(entry);
        boolean is = now == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT ? i == 0 : now == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
        if (is != on) all.setComponentEnabledSetting(entry, on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
    }

    /** Opens the phone's own contact list. It hands over the one number picked, so the app needs no access to the rest. */
    @JavascriptInterface public void pickContact() {
        runOnUiThread(() -> {
            try {
                startActivityForResult(new Intent(Intent.ACTION_PICK, Phone.CONTENT_URI), CONTACT);
            } catch (ActivityNotFoundException e) { /* no contacts app */ }
        });
    }

    @JavascriptInterface public void share(String text) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
        runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
    }

    private void contactPicked(Uri uri) {
        try (Cursor row = getContentResolver().query(uri, new String[] {Phone.DISPLAY_NAME, Phone.NUMBER}, null, null, null)) {
            if (row == null || !row.moveToFirst()) return;
            String name = row.isNull(0) ? "" : row.getString(0), number = row.isNull(1) ? "" : row.getString(1);
            web.evaluateJavascript("window.contactPicked?.(" + JSONObject.quote(name) + "," + JSONObject.quote(number) + ")", null);
        }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(() => { const d = document.querySelector('dialog[open]'); d?.close(''); return !!d; })()", (closed) -> {
            if ("true".equals(closed)) return;
            if (web.canGoBack()) web.goBack();
            else moveTaskToBack(true);
        });
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == CONTACT && result == RESULT_OK && data != null && data.getData() != null) contactPicked(data.getData());
        if (request != PHOTO || photo == null) return;
        Uri[] picked = null;
        if (result == RESULT_OK) {
            if (data != null && data.getData() != null) picked = new Uri[] {data.getData()};
            else if (PhotoProvider.file(this).length() > 0) picked = new Uri[] {PhotoProvider.uri(this)};
        }
        photo.onReceiveValue(picked);
        photo = null;
    }

    @Override public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        if (request != LOCATION || location == null) return;
        location.invoke(locationOrigin, mayLocate(), false);
        location = null;
    }

    private boolean mayLocate() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private class Pages extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request.getUrl().toString().startsWith(HOME)) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException e) { /* nothing on the phone opens this link */ }
            return true;
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            view.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#06101f;color:#f3f8ff;font:18px sans-serif;padding:32px'>"
                + "<h1 style='font-size:24px'>No connection</h1><p>LokaYantra needs the internet the first time it starts. After that it works offline.</p>"
                + "<p><a style='color:#ffc107' href='" + HOME + "'>Try again</a></p>", "text/html", "utf-8", null);
        }
    }

    private class Prompts extends WebChromeClient {
        @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (mayLocate()) { callback.invoke(origin, true, false); return; }
            location = callback;
            locationOrigin = origin;
            requestPermissions(new String[] {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION);
        }

        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (photo != null) photo.onReceiveValue(null);
            photo = callback;
            Intent chooser = Intent.createChooser(params.createIntent(), "Palm photo");
            try {
                File file = PhotoProvider.file(Main.this);
                file.delete(); // so an old photo is never taken for a new one
                file.createNewFile();
                Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, PhotoProvider.uri(Main.this));
                camera.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] {camera});
            } catch (IOException e) { /* no room for a photo: choosing one still works */ }
            startActivityForResult(chooser, PHOTO);
            return true;
        }
    }
}
