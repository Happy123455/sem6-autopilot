// Phone-as-gun: a tiny WebSocket relay at /pad (no library). The phone (role=pad) sends its aim and shots,
// the game on the Mac (role=game) gets them and sends back hits for the phone to buzz. Over the USB cable
// (adb reverse) the round trip is a few milliseconds.
import crypto from "node:crypto";

export function setupPad(server) {
  const peers = new Set();
  server.on("upgrade", (req, sock) => {
    const u = new URL(req.url, "http://x");
    if (u.pathname !== "/pad") return sock.destroy();
    const key = req.headers["sec-websocket-key"];
    if (!key) return sock.destroy();
    const acc = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`);
    sock.setNoDelay(true);
    const peer = {sock, role: u.searchParams.get("role") === "game" ? "game" : "pad", buf: Buffer.alloc(0)};
    peers.add(peer);
    const status = () => { const n = {pad: 0, game: 0}; for (const p of peers) n[p.role]++; for (const p of peers) send(p, JSON.stringify({t: "peers", ...n})); };
    status();
    sock.on("data", (d) => {
      peer.buf = Buffer.concat([peer.buf, d]);
      for (;;) {
        const b = peer.buf;
        if (b.length < 2) return;
        const op = b[0] & 15, masked = b[1] & 128;
        let len = b[1] & 127, off = 2;
        if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
        if (b.length < off + (masked ? 4 : 0) + len) return;
        let data = b.subarray(off + (masked ? 4 : 0), off + (masked ? 4 : 0) + len);
        if (masked) { const m = b.subarray(off, off + 4); data = Buffer.from(data); for (let i = 0; i < data.length; i++) data[i] ^= m[i & 3]; }
        peer.buf = b.subarray(off + (masked ? 4 : 0) + len);
        if (op === 8) return sock.end();
        if (op === 9) { frame(sock, data, 10); continue; }
        if (op !== 1) continue;
        const msg = data.toString();
        for (const p of peers) if (p.role !== peer.role) send(p, msg);
      }
    });
    const bye = () => { if (peers.delete(peer)) status(); };
    sock.on("close", bye); sock.on("error", bye);
  });
  function send(p, s) { if (!p.sock.destroyed) frame(p.sock, Buffer.from(s), 1); }
  function frame(sock, data, op) {
    const n = data.length, h = n < 126 ? Buffer.from([128 | op, n]) : Buffer.from([128 | op, 126, n >> 8, n & 255]);
    sock.write(Buffer.concat([h, data]));
  }
}
