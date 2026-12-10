/*
 * Copyright (c) 2026 Christopher Guindon
 *
 * This program and the accompanying materials are made available
 * under the terms of the Eclipse Public License 2.0,
 * which is available at https://www.eclipse.org/legal/epl-2.0/.
 *
 * SPDX-License-Identifier: EPL-2.0
 */

// Entry point: loads the font and styles, then hands the two page elements (#stage for the 3D view,
// #ui for menus and the HUD) to Game, which owns everything else. Kept tiny on purpose: start reading
// at src/game/game.ts.

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/inter/wght-italic.css';
import './ui/styles.css';
import { Game } from './game/game';
import { localizeSpanish } from './ui/es';

const stage = document.getElementById('stage');
const ui = document.getElementById('ui');
if (!stage || !ui) throw new Error('Missing #stage or #ui');

localizeSpanish(document.body);
const game = new Game(stage, ui);
void game.init();

/** Fullscreen when supported; iOS Safari uses an installed standalone web app instead. */
document.addEventListener('click', async (event) => {
  const button = (event.target as Element | null)?.closest('[data-app-display]');
  if (!button) return;
  event.preventDefault();
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  if (standalone) return;
  if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
  const isiOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isiOS && document.documentElement.requestFullscreen) {
    try { await document.documentElement.requestFullscreen(); return; } catch { /* installation instructions below */ }
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'app-install-dialog';
  dialog.innerHTML = '<h2>Jugar como aplicación</h2><p>En Safari del iPhone, instala el juego para que no aparezcan las barras de navegación:</p><ol><li>Pulsa Compartir.</li><li>Elige Añadir a pantalla de inicio y activa Abrir como app web si aparece.</li><li>Abre el icono FIFA Diego 2027 y gira el dispositivo.</li></ol><p>En otros navegadores, utiliza su opción de instalar aplicación si está disponible.</p><form method="dialog"><button class="btn primary">Cerrar</button></form>';
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
});
