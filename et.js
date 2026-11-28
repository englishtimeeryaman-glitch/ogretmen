/* English Time uygulaması — ortak katman: kayıt (telefon + Google E-Tablo), PIN, PDF paylaşma */
(() => {
  const CFG_KEY = 'et-config', OUT_KEY = 'et-outbox', CACHE_KEY = k => 'et-cache-' + k;
  const URL_ = (window.ET_SHEET_URL || '').trim();
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const listeners = {};
  let syncState = 'local', lastErr = '';

  const cfg = () => rd(CFG_KEY, {});
  const setCfg = p => wr(CFG_KEY, { ...cfg(), ...p });

  async function call(body) {
    if (!URL_) throw Object.assign(new Error('no-url'), { code: 'no-url' });
    const r = await fetch(URL_, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, pin: cfg().pin || '' }) });
    const j = await r.json();
    if (!j.ok) throw Object.assign(new Error(j.error || 'hata'), { code: j.error || 'hata' });
    return j;
  }

  const all = kind => rd(CACHE_KEY(kind), {});
  const emit = kind => (listeners[kind] || []).forEach(f => { try { f(all(kind)); } catch (e) {} });
  const setStatus = (s, err) => { syncState = s; lastErr = err || ''; paintPill(); };

  function save(kind, rec) {
    const r = { ...rec, updated: new Date().toISOString() };
    const m = all(kind); m[r.id] = r;
    if (!wr(CACHE_KEY(kind), m)) return false;
    const out = rd(OUT_KEY, []).filter(x => !(x.kind === kind && x.rec.id === r.id));
    out.push({ kind, rec: r }); wr(OUT_KEY, out);
    emit(kind); flush();
    return true;
  }

  let flushing = false;
  async function flush() {
    if (!URL_) { setStatus('local'); return; }
    if (flushing) return; flushing = true;
    try {
      let out = rd(OUT_KEY, []);
      if (!out.length) { setStatus('ok'); return; }
      if (!navigator.onLine) { setStatus('wait'); return; }
      setStatus('busy');
      while (out.length) {
        await call({ action: 'save', kind: out[0].kind, rec: out[0].rec });
        out = rd(OUT_KEY, []).slice(1); wr(OUT_KEY, out);
      }
      setStatus('ok');
    } catch (e) { setStatus(e.code === 'pin' ? 'pin' : 'wait', e.code); }
    finally { flushing = false; }
  }

  async function pull(kind) {
    if (!URL_ || !cfg().pin || !navigator.onLine) return;
    try {
      const j = await call({ action: 'list', kind });
      const m = all(kind), pending = new Set(rd(OUT_KEY, []).filter(x => x.kind === kind).map(x => x.rec.id));
      (j.records || []).forEach(r => { if (!pending.has(r.id) && (!m[r.id] || (m[r.id].updated || '') <= (r.updated || ''))) m[r.id] = r; });
      wr(CACHE_KEY(kind), m); emit(kind);
      if (!rd(OUT_KEY, []).length) setStatus('ok');
    } catch (e) { setStatus(e.code === 'pin' ? 'pin' : 'wait', e.code); }
  }

  function watch(kind, fn) { (listeners[kind] = listeners[kind] || []).push(fn); fn(all(kind)); pull(kind); }

  async function checkPin(pin) {
    const old = cfg().pin; setCfg({ pin });
    try { await call({ action: 'ping' }); return true; }
    catch (e) { setCfg({ pin: old || '' }); if (e.code === 'pin') return false; throw e; }
  }

  /* PDF: Android'de paylaş menüsü (Yazdır / WhatsApp / Drive), olmazsa indir */
  async function deliverPdf(blob, name) {
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return 'downloaded';
  }

  /* üst şerit: menüye dönüş + kayıt durumu */
  const LABEL = { local: 'Kayıt: bu telefonda', ok: 'Kayıtlar eşitlendi', busy: 'Gönderiliyor…', wait: 'İnternet gelince gönderilecek', pin: 'PIN gerekli' };
  function paintPill() {
    const p = document.getElementById('et-pill'); if (!p) return;
    p.textContent = LABEL[syncState] || ''; p.dataset.s = syncState;
  }
  function mountNav() {
    const host = document.querySelector('header.top .in'); if (!host || document.getElementById('et-nav')) return;
    const nav = document.createElement('div'); nav.id = 'et-nav';
    nav.innerHTML = '<a href="./" class="et-back">‹ Menü</a><span id="et-pill"></span>';
    host.prepend(nav); paintPill();
    document.getElementById('et-pill').addEventListener('click', () => { if (syncState === 'pin') location.href = './?pin=1'; else flush(); });
  }

  // "PDF aç" linki PIN'siz bir cihazda açılırsa önce PIN iste
  if (URL_ && !cfg().pin && new URLSearchParams(location.search).get('kayit')) location.replace('./?pin=1&next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));

  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) flush(); });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

  window.ET = { hasSheet: !!URL_, cfg, setCfg, all, save, watch, pull, flush, checkPin, deliverPdf, mountNav, newId: p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { mountNav(); flush(); }); else { mountNav(); flush(); }
})();
