package com.syllabusshorts.app;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;

/** The phone's own IPv4 addresses (Wi-Fi, hotspot), so the app can look for the Mac on the same subnet. */
@CapacitorPlugin(name = "Lan")
public class LanPlugin extends Plugin {
    @PluginMethod
    public void addresses(PluginCall call) {
        JSArray ips = new JSArray();
        try {
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!nif.isUp() || nif.isLoopback()) continue;
                for (InetAddress a : Collections.list(nif.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress() || a.isLinkLocalAddress()) continue;
                    JSObject o = new JSObject();
                    o.put("ip", a.getHostAddress());
                    o.put("name", nif.getName());
                    ips.put(o);
                }
            }
        } catch (Exception e) {
            // no addresses: the app falls back to the saved ones
        }
        JSObject ret = new JSObject();
        ret.put("ips", ips);
        call.resolve(ret);
    }
}
