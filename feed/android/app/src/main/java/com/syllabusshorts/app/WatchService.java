package com.syllabusshorts.app;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.WearableListenerService;
import java.io.File;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Answers the watch app (android/wear, Net.java). Android starts it for a question and stops it after; nothing keeps running. */
public class WatchService extends WearableListenerService {
    private static final ExecutorService EX = Executors.newSingleThreadExecutor();
    private static WatchFiles files;

    private synchronized WatchFiles files() { if (files == null) files = new WatchFiles(new File(getFilesDir(), "watch")); return files; }

    @Override public Task<byte[]> onRequest(String node, String path, byte[] q) {
        WatchFiles f = files();
        if ("/ss/get".equals(path) && q != null && q.length > 8) {
            ByteBuffer b = ByteBuffer.wrap(q);
            int at = b.getInt(), len = b.getInt();
            String name = new String(q, 8, q.length - 8, StandardCharsets.UTF_8);
            return Tasks.call(EX, () -> f.piece(name, at, len));
        }
        if ("/ss/task".equals(path) && q != null) return Tasks.call(EX, () -> f.task(q));
        return Tasks.forResult(new byte[]{WatchFiles.MISSING, 0, 0, 0, 0});
    }
}
