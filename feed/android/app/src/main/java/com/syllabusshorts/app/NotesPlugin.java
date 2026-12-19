package com.syllabusshorts.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.MimeTypeMap;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/** Opens an e-note kept on the phone (files/notes/...) in the phone's own PDF or slides app. */
@CapacitorPlugin(name = "Notes")
public class NotesPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        try {
            File root = new File(getContext().getFilesDir(), "notes").getCanonicalFile();
            File f = new File(root, call.getString("path", "")).getCanonicalFile();
            if (!f.getPath().startsWith(root.getPath() + File.separator) || !f.isFile()) {
                call.reject("This file is not on the phone yet");
                return;
            }
            String name = f.getName(), ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
            String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, mime == null ? "application/octet-stream" : mime);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No app on this phone opens this kind of file");
        } catch (Exception e) {
            call.reject("Could not open it: " + e.getMessage());
        }
    }
}
