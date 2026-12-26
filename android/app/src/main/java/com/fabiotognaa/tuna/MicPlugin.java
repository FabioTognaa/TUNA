package com.fabiotognaa.tuna;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Base64;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Streams raw microphone audio, bypassing the voice processing used for calls. */
@CapacitorPlugin(
    name = "Mic",
    permissions = @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
)
public class MicPlugin extends Plugin {

    private static final int RATE = 48000;
    private static final int BLOCK = 1024;

    private AudioRecord record;
    private Thread thread;
    private volatile boolean running;

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            open(call);
        } else {
            requestPermissionForAlias("microphone", call, "onPermission");
        }
    }

    @PermissionCallback
    private void onPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            open(call);
        } else {
            call.reject("Microphone permission denied");
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        close();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        close();
    }

    @SuppressLint("MissingPermission") // checked in start()
    private synchronized void open(PluginCall call) {
        close();
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        int size = Math.max(min, BLOCK * 2 * 4);
        AudioRecord candidate = null;
        try {
            candidate = new AudioRecord(source(), RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
            candidate.startRecording();
            if (candidate.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
                throw new IllegalStateException("Microphone is busy");
            }
        } catch (IllegalArgumentException | IllegalStateException e) {
            if (candidate != null) candidate.release();
            call.reject("Cannot open the microphone", e);
            return;
        }
        record = candidate;
        running = true;
        thread = new Thread(this::loop, "mic");
        thread.start();
        keepScreenOn(true);
        call.resolve();
    }

    private synchronized void close() {
        if (record == null) return;
        running = false;
        record.stop(); // unblocks read()
        try {
            thread.join(500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        record.release();
        record = null;
        thread = null;
        keepScreenOn(false);
    }

    private void loop() {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO);
        AudioRecord source = record;
        byte[] block = new byte[BLOCK * 2]; // little endian on every Android ABI
        int filled = 0;
        while (running) {
            int read = source.read(block, filled, block.length - filled);
            if (read < 0) return;
            filled += read;
            if (filled < block.length) continue;
            filled = 0;
            JSObject event = new JSObject();
            event.put("data", Base64.encodeToString(block, Base64.NO_WRAP));
            event.put("sampleRate", RATE);
            notifyListeners("audio", event);
        }
    }

    private int source() {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        boolean raw = "true".equals(audio.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED));
        // VOICE_RECOGNITION is the least processed source every device has.
        return raw ? MediaRecorder.AudioSource.UNPROCESSED : MediaRecorder.AudioSource.VOICE_RECOGNITION;
    }

    private void keepScreenOn(boolean on) {
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }
}
