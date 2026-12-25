// Pictures drawn on canvas, shown with print and share buttons: stickers, wallpaper, emergency card, QR, weekly chart.
import { t, iso } from '../i18n.js';
import { html, AppError } from '../util.js';
import { icon } from '../icons.js';
import { toast, on, confirmSheet, shareFile, busy } from '../ui.js';
import { printImages } from '../canvas.js';
import { errorText } from '../strings.js';

/**
 * makeBlobs: returns the pictures, one per page ([] when nothing is chosen).
 * guard: asked before print and share; false stops it. zoom: adds a "bigger" button (paper-sized pictures). wide, wallet: see printImages.
 */
export function imageTools(root, makeBlobs, { title, file, shareText, alt, guard = null, zoom = false, wide = false, wallet = false, none = t('photo.noMedicineChosen') }) {
  let blobs = [], urls = [], seq = 0;
  const box = root.querySelector('.img-box');
  const btns = root.querySelectorAll('[data-img]');
  const draw = async () => {
    const mine = ++seq; // quick taps start several drawings; only the last one may be shown
    box.setAttribute('aria-busy', 'true');
    box.classList.remove('zoomed');
    box.innerHTML = String(html`<p class="hint">${t('photo.pictureBeingMade')}</p>`);
    btns.forEach((b) => { b.disabled = true; });
    try {
      const made = await makeBlobs();
      if (mine !== seq) return;
      blobs = made;
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = blobs.map((b) => URL.createObjectURL(b));
      box.innerHTML = String(urls.length
        ? html`<div class="img-scroll" tabindex="0" role="group" aria-label="${alt}">${urls.map((u, i) => html`<img class="gen-img" src="${u}" alt="${alt}${urls.length > 1 ? ` ${t('photo.page', { x: i + 1 })}` : ''}">`)}</div>
          ${zoom ? html`<button type="button" class="btn btn-ghost btn-sm" data-zoom aria-pressed="false">${icon('eye')}<span>${t('photo.seeLarger')}</span></button>` : ''}`
        : html`<p class="hint">${none}</p>`);
      btns.forEach((b) => { b.disabled = !urls.length; });
    } catch (e) {
      if (mine !== seq) return;
      if (!(e instanceof AppError)) console.error(e);
      blobs = [];
      box.innerHTML = String(html`<p class="err">${e instanceof AppError ? errorText(e) : t('photo.pictureCouldNotMadeTry')}</p>`);
    }
    box.removeAttribute('aria-busy');
  };
  const off = on(root, 'click', '[data-img], [data-zoom]', async (e, el) => {
    if ('zoom' in el.dataset) {
      const big = box.classList.toggle('zoomed');
      el.setAttribute('aria-pressed', String(big));
      el.querySelector('span').textContent = big ? t('photo.makeSmaller') : t('photo.seeLarger');
      return;
    }
    if (!blobs.length || (guard && !(await guard()))) return;
    if (el.dataset.img === 'print') printImages(blobs, title, { wide, wallet });
    if (el.dataset.img === 'share') {
      if (!(await confirmSheet({ title: t('photo.sendSave'), text: shareText, ok: t('photo.yes'), okIcon: 'share' }))) return;
      busy(el, true);
      try { if ((await shareFile(blobs, file, title)) === 'downloaded') toast(t('photo.pictureSavedPhone'), { kind: 'ok' }); }
      catch (err) { toast(errorText(err), { kind: 'error' }); }
      finally { busy(el, false); }
    }
  });
  draw();
  return { redraw: draw, cleanup: () => { off(); urls.forEach((u) => URL.revokeObjectURL(u)); } };
}
export const imgButtons = (printLabel = t('common.print')) => html`<div class="row wrap">
  <button type="button" class="btn btn-primary" data-img="print" disabled>${icon('print')}<span>${printLabel}</span></button>
  <button type="button" class="btn btn-secondary" data-img="share" disabled>${icon('share')}<span>${t('photo.sendSave2')}</span></button></div>`;
