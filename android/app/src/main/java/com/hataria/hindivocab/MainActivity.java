package com.hataria.hindivocab;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.pm.ApplicationInfo;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class MainActivity extends ComponentActivity {
    private static final String APP_ORIGIN = "appassets.androidplatform.net";
    private static final String HOME_URL = "https://" + APP_ORIGIN + "/assets/web/index.html";
    private static final int FILE_CHOOSER_REQUEST = 1001;
    private static final int EXPORT_REQUEST = 1002;
    private static final int MAX_SPEECH_CHARS = 240;
    private static final int MAX_EXPORT_CHARS = 12_000_000;

    private WebView webView;
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady;
    private Handler mainHandler;
    private ValueCallback<Uri[]> filePathCallback;
    private String pendingExportJson;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mainHandler = new Handler(Looper.getMainLooper());
        webView = new WebView(this);
        setContentView(webView);
        webView.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(
                    insets.getSystemWindowInsetLeft(),
                    insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(),
                    insets.getSystemWindowInsetBottom());
            return insets;
        });
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        configureWebView();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView != null && webView.canGoBack()) {
                    webView.goBack();
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
            }
        });
        textToSpeech = new TextToSpeech(getApplicationContext(), status ->
                textToSpeechReady = status == TextToSpeech.SUCCESS);
        webView.addJavascriptInterface(new AndroidTtsBridge(), "AndroidTTS");
        webView.addJavascriptInterface(new AndroidExportBridge(), "AndroidExport");

        if (savedInstanceState == null) {
            webView.loadUrl(HOME_URL);
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setOffscreenPreRaster(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse response = assetLoader.shouldInterceptRequest(request.getUrl());
                if (response != null) {
                    return response;
                }
                if (APP_ORIGIN.equals(request.getUrl().getHost())) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null,
                            new ByteArrayInputStream(new byte[0]));
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !APP_ORIGIN.equals(request.getUrl().getHost());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException exception) {
                    filePathCallback = null;
                    return false;
                }
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback == null) {
                return;
            }
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }

        if (requestCode == EXPORT_REQUEST) {
            String json = pendingExportJson;
            pendingExportJson = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null || json == null) {
                return;
            }
            writeExport(data.getData(), json);
        }
    }

    private void writeExport(Uri uri, String json) {
        try (OutputStream outputStream = getContentResolver().openOutputStream(uri, "w");
             OutputStreamWriter writer = new OutputStreamWriter(outputStream, StandardCharsets.UTF_8)) {
            writer.write(json);
            writer.flush();
            Toast.makeText(this, "Backup saved", Toast.LENGTH_SHORT).show();
        } catch (IOException | NullPointerException exception) {
            Toast.makeText(this, "Could not save backup", Toast.LENGTH_LONG).show();
        }
    }

    private void startExport(String json, String filename) {
        String safeName = filename == null || filename.trim().isEmpty()
                ? "hindi-flashcards-backup.json"
                : filename.replaceAll("[^A-Za-z0-9._-]", "_");
        pendingExportJson = json;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, safeName);
        try {
            startActivityForResult(intent, EXPORT_REQUEST);
        } catch (ActivityNotFoundException exception) {
            pendingExportJson = null;
            Toast.makeText(this, "No file saver is available", Toast.LENGTH_LONG).show();
        }
    }

    private void speakInternal(String text, String languageTag, float rate) {
        if (!textToSpeechReady || textToSpeech == null || text == null) {
            return;
        }
        String value = text.trim();
        if (value.isEmpty()) {
            return;
        }
        if (value.length() > MAX_SPEECH_CHARS) {
            value = value.substring(0, MAX_SPEECH_CHARS);
        }

        Locale requestedLocale = Locale.forLanguageTag(languageTag == null ? "en-US" : languageTag);
        int availability = textToSpeech.setLanguage(requestedLocale);
        if (availability == TextToSpeech.LANG_MISSING_DATA || availability == TextToSpeech.LANG_NOT_SUPPORTED) {
            return;
        }
        textToSpeech.setSpeechRate(Math.max(0.5f, Math.min(1.5f, rate)));
        textToSpeech.setPitch(languageTag != null && languageTag.startsWith("hi") ? 1.05f : 1.0f);
        textToSpeech.speak(value, TextToSpeech.QUEUE_FLUSH, null,
                "hindi-vocab-" + SystemClock.uptimeMillis());
    }

    public class AndroidExportBridge {
        @JavascriptInterface
        public void saveJson(String json, String filename) {
            if (json == null || json.isEmpty() || json.length() > MAX_EXPORT_CHARS) {
                mainHandler.post(() -> Toast.makeText(MainActivity.this, "Backup is empty or too large", Toast.LENGTH_LONG).show());
                return;
            }
            mainHandler.post(() -> startExport(json, filename));
        }
    }

    public class AndroidTtsBridge {
        @JavascriptInterface
        public void speak(String text, String languageTag, float rate) {
            mainHandler.post(() -> speakInternal(text, languageTag, rate));
        }

        @JavascriptInterface
        public void stop() {
            mainHandler.post(() -> {
                if (textToSpeech != null) {
                    textToSpeech.stop();
                }
            });
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (textToSpeech != null) {
            textToSpeech.stop();
        }
        if (webView != null) {
            webView.onPause();
            webView.pauseTimers();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (filePathCallback != null) {
            filePathCallback.onReceiveValue(null);
            filePathCallback = null;
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
        }
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidTTS");
            webView.removeJavascriptInterface("AndroidExport");
            webView.destroy();
        }
        super.onDestroy();
    }
}
