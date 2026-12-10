/**
 * Fullscreen is gated by a trusted user gesture. iPhone Safari does not expose
 * element fullscreen; installing the standalone web app removes browser chrome.
 * This module never claims to enter fullscreen when the browser rejects it.
 */
type VendorDocument = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type VendorElement = HTMLElement & { webkitRequestFullscreen?: () => void };
export function setupAppDisplay(): void {
  const d = document as VendorDocument;
  const root = document.documentElement as VendorElement;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches && !full() || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const full = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const supported = () => !!((d.fullscreenEnabled && root.requestFullscreen) || (d.webkitFullscreenEnabled && root.webkitRequestFullscreen));
  const mobile = () => matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  let autoAttempted = false;
  let dialog: HTMLDialogElement | null = null;
  const refresh = () => {
    const label = full() ? 'Salir de pantalla completa' : standalone() ? 'Modo aplicación' : 'Instalar / pantalla completa';
    for (const b of document.querySelectorAll<HTMLElement>('[data-app-display]')) {
      if (b.textContent !== label) b.textContent = label;
    }
  };
  const showGuide = (afterClose?: () => void) => {
    if (dialog?.open) return;
    dialog = document.createElement('dialog');
    dialog.className = 'app-install-dialog';
    dialog.innerHTML = standalone()
      ? '<h2>Modo aplicación</h2><p>Ya estás jugando en modo aplicación, sin las barras de navegación. Para minimizarlo, utiliza el gesto de inicio o el selector de aplicaciones de tu dispositivo.</p><form method="dialog"><button class="btn primary">Cerrar</button></form>'
      : '<h2>Jugar a pantalla completa</h2><p>Si tu navegador no permite la pantalla completa de páginas web, puedes instalar el juego como aplicación:</p><ol><li>En iPhone, abre Compartir. En otros dispositivos, abre el menú del navegador.</li><li>Elige Añadir a pantalla de inicio o Instalar aplicación. Activa Abrir como app web si aparece.</li><li>Abre el icono Diego FIFA Cup para jugar en modo aplicación.</li></ol><form method="dialog"><button class="btn primary">'+(afterClose?'Continuar en el navegador':'Cerrar')+'</button></form>';
    const el = dialog;
    document.body.append(el);
    el.addEventListener('close', () => { el.remove(); dialog=null; afterClose?.(); }, { once: true });
    el.showModal();
  };
  const enter = async () => {
    root.dataset.fullscreenState = 'requesting';
    try {
      if (d.fullscreenEnabled && root.requestFullscreen) await root.requestFullscreen();
      else if (d.webkitFullscreenEnabled && root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      else { root.dataset.fullscreenState = 'unavailable'; return false; }
      root.dataset.fullscreenState = 'granted';
      refresh(); return true;
    } catch (error) { root.dataset.fullscreenState = 'denied'; console.warn('Fullscreen unavailable:', error); refresh(); return false; }
  };
  const exit = async () => {
    try {
      if (d.fullscreenElement && d.exitFullscreen) await d.exitFullscreen();
      else if (d.webkitFullscreenElement && d.webkitExitFullscreen) d.webkitExitFullscreen();
    } catch { /* OS controls remain available */ }
    refresh();
  };
  for (const ev of ['fullscreenchange','webkitfullscreenchange']) d.addEventListener(ev,refresh);
  matchMedia('(display-mode: standalone)').addEventListener?.('change',refresh);
  new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n instanceof Element && (n.matches('[data-app-display]')||n.querySelector('[data-app-display]'))))) refresh();}).observe(document.body,{childList:true,subtree:true});
  refresh();
  document.addEventListener('click', event => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button.hasAttribute('data-app-display')) {
      event.preventDefault(); event.stopImmediatePropagation(); autoAttempted=true;
      if (full()) { void exit(); return; }
      if (standalone() || !supported()) { showGuide(); return; }
      void enter().then(ok=>{if(!ok)showGuide();});
      return;
    }
    const action = button.dataset.action;
    if (!event.isTrusted || autoAttempted || standalone() || full() || !action || !['play','practice','penalties','tutorial','cupPlay'].includes(action)) return;
    autoAttempted=true;
    if (supported()) { void enter().then(ok=>{if(!ok && mobile()) showGuide();}); return; }
    if (mobile()) {
      // Offer the only actual fullscreen path once, before a match begins.
      event.preventDefault(); event.stopImmediatePropagation();
      showGuide(()=>{if(button.isConnected)button.click();});
    }
  },true);
}
