'use strict';

/**
 * Lapisan jaringan P2P (WebRTC lewat PeerJS).
 * Server perantara PeerJS hanya dipakai untuk "berkenalan" (signaling);
 * setelah tersambung, data game mengalir langsung antar browser.
 * Game PIN = bagian dari ID peer host: "kuisseru-<PIN>".
 *
 * Format pesan: { e: "nama-event", d: payload }
 */

const KQ_PEER_PREFIX = 'kuisseru-';
const KQ_CONNECT_TIMEOUT_MS = 15000;

/** Pesan error yang ramah untuk ditampilkan ke pengguna. */
function kqNetError(err) {
  const t = err && err.type;
  if (t === 'peer-unavailable') return 'Game PIN tidak ditemukan. Cek lagi angkanya ya!';
  if (t === 'unavailable-id') return 'Gagal membuat PIN, coba lagi.';
  if (t === 'timeout') return 'Terlalu lama menyambung ke host. Cek internet kalian berdua.';
  if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'].includes(t)) {
    return 'Tidak bisa terhubung ke server perantara. Cek koneksi internet, lalu coba lagi.';
  }
  return 'Koneksi bermasalah. Coba lagi.';
}

/** Buka peer milik host dengan PIN 6 digit acak (ulang jika PIN bentrok). */
function kqOpenHostPeer(tries = 6) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      const pin = String(Math.floor(100000 + Math.random() * 900000));
      const peer = new Peer(KQ_PEER_PREFIX + pin);
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        peer.destroy();
        reject({ type: 'timeout' });
      }, KQ_CONNECT_TIMEOUT_MS);

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ peer, pin });
      });
      peer.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        peer.destroy();
        if (err.type === 'unavailable-id' && left > 1) return attempt(left - 1);
        reject(err);
      });
    };
    attempt(tries);
  });
}

/**
 * Pemain menyambung ke host.
 * cb = { onOpen(), onData(event, payload), onClose(), onError(err) }
 *  - onError: gagal sebelum tersambung (PIN salah, timeout, dsb.)
 *  - onClose: tersambung lalu putus
 */
function kqConnectToHost(pin, cb) {
  const peer = new Peer();
  let conn = null;
  let opened = false;
  let finished = false;

  const finish = (err) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    peer.destroy();
    if (opened) cb.onClose();
    else cb.onError(err || { type: 'unknown' });
  };
  const timer = setTimeout(() => finish({ type: 'timeout' }), KQ_CONNECT_TIMEOUT_MS);

  peer.on('error', finish);
  peer.on('open', () => {
    conn = peer.connect(KQ_PEER_PREFIX + pin, { reliable: true });
    conn.on('open', () => {
      opened = true;
      clearTimeout(timer);
      cb.onOpen();
    });
    conn.on('data', (m) => {
      if (m && typeof m.e === 'string') cb.onData(m.e, m.d);
    });
    conn.on('close', () => finish());
    conn.on('error', finish);
  });

  return {
    send(e, d) {
      if (conn && conn.open) conn.send({ e, d });
    },
    /** Tutup tanpa memicu callback. */
    close() {
      finished = true;
      clearTimeout(timer);
      peer.destroy();
    },
  };
}
