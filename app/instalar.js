// Lo que hace falta fuera de Claude para usarlo como app: guardar el sitio en el teléfono y compartir las fotos.
if (!window.claude) {
  if ('serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  const bajar = { async save({ filename, data }) {
    const f = new File([data], filename, { type: data.type || 'image/jpeg' });
    if (navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') throw Object.assign(new Error('cancelado'), { code: 'cancelled' }); } }
    const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9000);
  } };
  if (window.atlas) window.atlas.bajar = bajar;
}
