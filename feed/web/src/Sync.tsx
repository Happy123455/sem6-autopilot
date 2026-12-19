// Where the phone and the Mac stand: a small status chip, and the "Phone and Mac" card on the You tab.
import {useEffect, useState} from "react";
import {Data} from "./model";
import {fmtAge} from "./catalog";
import {Icon} from "./icons";
import {NetState, findMac, flushRequests, isApp, netState, onNet} from "./net";
import {MediaProgress, clearMedia, mediaProgress, offlineWanted, onMedia, setOfflineWanted, syncMedia} from "./media";
import {pendingCount} from "./tracker";

export function useNet() {
  const [s, setS] = useState<NetState>(netState);
  useEffect(() => onNet(setS), []);
  return s;
}
function useMediaProgress() {
  const [p, setP] = useState<MediaProgress>(mediaProgress);
  useEffect(() => onMedia(setP), []);
  return p;
}

/** A small chip: "Mac" (green) when connected, "Offline" otherwise. Only in the app, or when something waits to sync. */
export function SyncChip({onClick}: {onClick?: () => void}) {
  const s = useNet();
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    const f = () => pendingCount().then((n) => setWaiting(n + s.pending));
    f();
    const t = setInterval(f, 10000);
    return () => clearInterval(t);
  }, [s.pending]);
  if (!isApp && !waiting) return null;
  const label = s.mac ? (waiting ? `Syncing ${waiting}` : "Synced") : s.searching ? "Looking for Mac…" : "Offline";
  return (
    <button className={`syncchip${s.mac ? " on" : ""}`} onClick={onClick} title={s.mac ? `Connected to ${s.host}` : "Works offline; syncs when the Mac is on the same Wi-Fi"}>
      <i />{label}
    </button>
  );
}

export function SyncCard({data}: {data: Data}) {
  const s = useNet();
  const m = useMediaProgress();
  const [want, setWant] = useState(offlineWanted());
  const [waiting, setWaiting] = useState(0);
  useEffect(() => { pendingCount().then((n) => setWaiting(n + s.pending)); }, [s]);
  if (!isApp) {
    return (
      <section className="synccard">
        <h3><Icon name="phone" size={20} /> Phone app</h3>
        <p>The Android app keeps everything on the phone and syncs with this Mac whenever both are on the same Wi-Fi (or the USB cable is in).
          What you watch, answer, approve or mark on either one shows up on the other.</p>
        {waiting > 0 && <p>{waiting} change{waiting === 1 ? "" : "s"} waiting to reach the server.</p>}
      </section>
    );
  }
  return (
    <section className="synccard">
      <h3><Icon name="sync" size={20} /> Phone and Mac</h3>
      <div className={`syncstate${s.mac ? " on" : ""}`}>
        <i />
        {s.mac ? <>Connected to <b>{s.host || "the Mac"}</b></> : s.searching ? "Looking for the Mac on this Wi-Fi…" : "Mac not found: working offline"}
      </div>
      <p className="syncsub">
        {s.lastSync ? `Last synced ${fmtAge(s.lastSync) === "today" ? new Date(s.lastSync).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"}) : fmtAge(s.lastSync)}` : "Not synced yet"}
        {waiting ? ` · ${waiting} change${waiting === 1 ? "" : "s"} waiting` : " · nothing waiting"}
        {s.base ? ` · ${s.base.replace(/^http:\/\//, "")}` : ""}
      </p>
      <div className="syncbtns">
        <button className="chip small" onClick={() => { findMac().then(() => { flushRequests(); syncMedia(data); }); }}>Find the Mac now</button>
      </div>
      <label className="synctoggle">
        <input type="checkbox" checked={want} onChange={(e) => { setOfflineWanted(e.target.checked); setWant(e.target.checked); if (e.target.checked) syncMedia(data); }} />
        <span>Keep my videos on the phone, to watch with no Mac (about 800 MB)</span>
      </label>
      <p className="syncsub">
        {m.running ? `Copying ${m.file} (${m.done + 1} of ${m.total})…` : `${m.savedMB} MB saved on the phone`}
        {m.error ? ` · ${m.error}` : ""}
      </p>
      {!want && m.savedMB > 0 && <button className="linkbtn" onClick={() => clearMedia()}>Delete the copies on the phone</button>}
      <p className="syncsub">YouTube shorts and news need the internet (mobile data is fine). Search and the AI check run on the Mac.</p>
    </section>
  );
}
