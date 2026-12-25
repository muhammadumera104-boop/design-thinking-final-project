// Card actions shared by several screens: give to patient, print, WhatsApp share, listen.
import { t, LANG } from '../i18n.js';
import { html, bdi } from '../util.js';
import { setSetting, getSession, clearSession } from '../state.js';
import { currentMeds, medsOf, waitingMeds, changeState, medName } from '../model.js';
import { drawCard, toBlob, printImages } from '../canvas.js';
import { confirmSheet, openSheet, note, toast, shareFile, openExternal, busy } from '../ui.js';
import { today } from '../time.js';
import { speakItems, stopAll } from '../audio.js';
import { cardGroups } from '../carddata.js';
import { errorText } from '../strings.js';

/** A card without a current medicine has nothing to print, send, speak or hand over. Says so instead of doing nothing. */
async function hasMeds(patient) {
  if ((await currentMeds(patient.id)).length) return true;
  toast(t('actions.cardNoConfirmedMedicineYet'), { kind: 'error' });
  return false;
}

/** Every page with a "Log out" button uses this. The data stays on the phone. */
export async function logOut() {
  if (!(await confirmSheet({ title: t('settings.logOut'), text: t('settings.dataStaysPhoneOpenLogging'), ok: t('common.logOut'), okIcon: 'logout' }))) return;
  await setSetting('patientMode', { active: false });
  await clearSession();
  location.hash = '#/login';
}

export async function startPatientMode(patient) {
  if (!(await hasMeds(patient))) return;
  const waiting = waitingMeds(await medsOf(patient.id, { all: true }));
  const ok = await confirmSheet({
    title: t('common.givePatient'),
    body: html`<p class="lead">${t('actions.phoneNowGoSimplePatient')}</p>
      ${waiting.length ? note(html`${t('actions.notConfirmedYetNotAppear', { names: names(waiting) })}`, 'warn') : ''}
      ${note(t('actions.comeBackHoldExitButton'))}`,
    ok: t('common.givePatient'),
    okIcon: 'hand',
    cancel: t('common.notNow'),
  });
  if (!ok) return;
  await setSetting('patientMode', { active: true, patientId: patient.id, lang: LANG, startedBy: getSession()?.email || '', at: Date.now() });
  location.hash = '#/patient';
}

const names = (list) => html`<strong>${list.map((m, i) => html`${i ? t('common.comma') + ' ' : ''}${bdi(medName(m))}`)}</strong>`;

/**
 * Asked before anything leaves the phone on paper or as a picture. The card itself is made only when every medicine is confirmed (strict).
 * Stickers, charts and the like may still go out after a clear warning.
 */
export async function cardReady(patient, { strict = false } = {}) {
  const waiting = waitingMeds(await medsOf(patient.id, { all: true }));
  const changing = (await currentMeds(patient.id)).filter(changeState);
  if (!waiting.length && !changing.length) return true;
  const answer = await openSheet({
    title: strict ? t('actions.cardNotCompleteYet') : t('actions.notCompleteYet'),
    body: html`${waiting.length ? note(html`${t('actions.notConfirmedYetNotIncluded', { names: names(waiting) })}`, 'warn') : ''}
      ${changing.length ? note(html`${t('actions.instructionChangingNewOneNot', { names: names(changing) })}`, 'danger') : ''}
      <p>${strict ? t('actions.printSendCardAfterEvery') : t('actions.betterFinishConfirmingFirst')}</p>`,
    actions: [
      { label: t('actions.finishConfirmingFirst'), value: 'go', kind: 'primary', icon: 'tick' },
      ...(strict ? [] : [{ label: t('actions.continueAnyway'), value: 'anyway', kind: 'danger' }]),
      { label: t('common.back'), value: '', kind: 'secondary' },
    ],
  });
  if (answer === 'go') {
    // A change that nobody has written yet is dealt with on the medicine's own page; everything else on the confirmation screen.
    const open = waiting.length || changing.some((m) => m.pending);
    location.hash = open ? `#/confirm/${patient.id}` : `#/med/${changing[0].id}`;
  }
  return answer === 'anyway';
}

/** The card as pictures, one per page. The same pictures are printed and shared. */
export async function cardBlobs(patient) {
  const meds = await currentMeds(patient.id);
  return Promise.all((await drawCard({ patient, meds })).map(toBlob));
}

export async function printCard(patient, btn) {
  if (!(await hasMeds(patient)) || !(await cardReady(patient, { strict: true }))) return;
  busy(btn, true);
  try { await printImages(await cardBlobs(patient), t('actions.dawaiCard', { name: patient.name })); }
  catch (e) { toast(errorText(e), { kind: 'error' }); }
  finally { busy(btn, false); }
}

export async function shareCard(patient, btn) {
  if (!(await hasMeds(patient)) || !(await cardReady(patient, { strict: true }))) return;
  const ok = await confirmSheet({
    title: t('actions.sendWhatsapp'),
    body: html`<p class="lead">${t('actions.pictureCardSentPatientsName')}</p>${note(t('actions.sendOnlySomeoneTrustApp'), 'warn')}`,
    ok: t('common.yesSend'),
    okIcon: 'share',
    cancel: t('common.no'),
  });
  if (!ok) return;
  busy(btn, true);
  try {
    const r = await shareFile(await cardBlobs(patient), `dawai-card-${today()}.png`, t('common.dawaiCard'));
    if (r === 'downloaded') toast(t('actions.pictureSavedPhoneNowOpen'), { action: t('actions.openWhatsapp'), onAction: () => openExternal('https://wa.me/'), timeout: 12000 });
    else if (r === 'shared') toast(t('actions.openedSending'), { kind: 'ok' });
  } catch (e) { toast(errorText(e), { kind: 'error' }); }
  finally { busy(btn, false); }
}

/** Plays the whole card in order and highlights the row being spoken. */
export function listenCard(root, meds, btn) {
  if (btn.dataset.playing === '1') { stopAll(); return; }
  const rows = cardGroups(meds).flatMap((g) => g.rows).map((r) => ({ ...r, v: r.med, key: `${r.med.id}|${r.slot}` }));
  if (!rows.length) { toast(t('common.cardNoConfirmedMedicineYet'), { kind: 'error' }); return; }
  const label = btn.querySelector('span');
  const old = label.textContent;
  btn.dataset.playing = '1';
  label.textContent = t('actions.stop');
  btn.setAttribute('aria-pressed', 'true');
  speakItems(rows, (it) => {
    root.querySelectorAll('.speaking').forEach((el) => el.classList.remove('speaking'));
    if (!it) return;
    const el = root.querySelector(`.med-row[data-key="${it.key}"]`);
    if (el) { el.classList.add('speaking'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }).then((r) => {
    btn.dataset.playing = '0';
    label.textContent = old;
    btn.setAttribute('aria-pressed', 'false');
    if (r === 'none') toast(t('actions.phoneNoUrduVoiceMedicine'), { kind: 'error', timeout: 9000 });
  });
}
