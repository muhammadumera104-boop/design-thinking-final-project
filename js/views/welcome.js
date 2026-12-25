// The public first page: what the app is, what is in it and what it solves. Nothing here needs a login.
import { t } from '../i18n.js';
import { html, FOOD, doseText, bdi } from '../util.js';
import { icon } from '../icons.js';
import { ART } from '../art.js';
import { BANDS, BAND, dayPart, hm } from '../time.js';
import { SAFETY } from '../strings.js';
import { medName, blobUrl } from '../model.js';
import { demoMeds } from '../demo.js';
import { getSession } from '../state.js';
import { on, languageSeg, safety } from '../ui.js';
import { TOP_PROBLEMS, PROBLEMS, problemText, problemFix } from '../problems.js';

export const steps3 = () => html`<ol class="steps3">
  <li>${ART.photo()}<h3>1. ${t('land.s1')}</h3><p>${t('land.s1t')}</p></li>
  <li>${ART.copy()}<h3>2. ${t('land.s2')}</h3><p>${t('land.s2t')}</p></li>
  <li>${ART.give()}<h3>3. ${t('land.s3')}</h3><p>${t('land.s3t')}</p></li>
</ol>`;
export const problemItem = (key, open = '') => {
  const [, ic] = PROBLEMS.find((p) => p[0] === key);
  return html`<li class="prob">${icon(ic)}<strong>${problemText(key)}</strong><p>${problemFix(key)}</p>${open}</li>`;
};

const FEATURES = [
  ['land.groupMake', 'plus', [['common.makeCard', 'create'], ['common.print', 'print'], ['common.stickersBoxes', 'stickers'], ['common.pictureLockScreen', 'wallpaper']]],
  ['land.groupTake', 'clock', [['common.todaysMedicines', 'today'], ['common.reminders', 'reminders'], ['common.stock', 'stock'], ['common.handOver', 'handover']]],
  ['common.doctor', 'stethoscope', [['common.reportDoctor', 'report'], ['common.newPrescriptionCome', 'rxnew'], ['common.weeklyChart', 'weekly'], ['common.healthNotes', 'symptoms']]],
  ['more.safety', 'shield', [['more.expiry', 'expiry'], ['more.emergency1122', 'emergency'], ['more.whereVerifyMedicine', 'verify'], ['common.backup', 'backup']]],
];

async function demoCard(slot) {
  const med = demoMeds().find((m) => m.schedule.slots[slot].on);
  const url = await blobUrl(med.photos.box);
  return html`<img src="${url}" alt="" width="260" height="260">
    <div class="dc-text"><p class="dc-dose">${doseText(med.schedule.slots[slot])}</p>
      <p class="med-food">${icon(FOOD[med.food].icon)}<span>${FOOD[med.food].label}</span></p>
      <p class="med-label">${bdi(medName(med))}</p></div>`;
}

export default async function welcome() {
  const now = BANDS.find((b) => b.label === dayPart(hm()))?.key;
  const inside = getSession();
  const cards = Object.fromEntries(await Promise.all(BANDS.map(async (b) => [b.key, String(await demoCard(b.key))])));
  const start = now || 'morning';
  return {
    title: t('common.dawaiCard'),
    help: 'home',
    nav: 'home',
    html: html`<div class="land">
      <section class="hero">
        <div class="hero-text">
          <h1>${t('land.h1')}</h1>
          <p class="lead">${t('land.lead')}</p>
          <div class="hero-cta" data-pm="1,3">
            <a class="btn btn-primary btn-lg" href="#/create/1">${icon('plus')}<span>${t('nav.create')}</span></a>
            <a class="btn btn-secondary btn-lg" href="#/patient">${icon('hand')}<span>${t('land.ctaPatient')}</span></a>
          </div>
          <p class="hero-links"><a href="#/cards">${icon('cards')}<span>${t('land.ctaCards')}</span></a><a href="#/problems">${icon('tick-circle')}<span>${t('problem.short')}</span></a></p>
          <div class="hero-lang">${languageSeg()}</div>
        </div>
        <div class="stage" data-pm="1,4" style="--stage:${BAND[start].color};--stage-ink:${BAND[start].ink}">
          <div class="stage-tabs" role="tablist" aria-label="${t('land.tryIt')}">
            <svg class="stage-arc" viewBox="0 0 300 60" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M2 48C70 4 230 4 298 48" stroke="currentColor" stroke-width="2.500" stroke-dasharray="2 8" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
            ${BANDS.map((b) => html`<button type="button" class="stage-tab" role="tab" id="st-${b.key}" aria-controls="demo-card" aria-selected="${String(b.key === start)}" tabindex="${b.key === start ? 0 : -1}" data-slot="${b.key}" style="--band:${b.color};--band-ink:${b.ink}">${icon(b.icon)}<span>${b.label}</span></button>`)}
          </div>
          <article class="demo-card" id="demo-card" role="tabpanel" aria-live="polite" aria-labelledby="st-${start}"></article>
          <p class="stage-note">${t('land.sampleNote')}</p>
        </div>
      </section>

      <section aria-labelledby="l-steps"><div class="land-h"><h2 id="l-steps">${t('land.stepsTitle')}</h2></div>${steps3()}</section>

      <section class="four" aria-labelledby="l-four" data-pm="5">
        <div><h2 id="l-four">${t('land.forPatient')}</h2><p class="lead">${t('land.forPatientText')}</p></div>
        <ul class="four-grid">
          <li class="is-take">${icon('tick')}<strong>${t('common.taken')}</strong><span>${t('land.bTaken')}</span></li>
          <li>${icon('pause')}<strong>${t('common.notNow')}</strong><span>${t('land.bNotNow')}</span></li>
          <li>${icon('speaker')}<strong>${t('common.listen')}</strong><span>${t('land.bListen')}</span></li>
          <li>${icon('help')}<strong>${t('sign.help')}</strong><span>${t('land.bHelp')}</span></li>
        </ul>
      </section>

      <section aria-labelledby="l-prob"><div class="land-h"><h2 id="l-prob">${t('problem.title')}</h2><p class="sub">${t('problem.lead')}</p></div>
        <ul class="prob-list three">${TOP_PROBLEMS.map((k) => problemItem(k))}</ul>
        <p class="row center" style="margin-top:20px"><a class="btn btn-secondary btn-lg" href="#/problems"><span>${t('land.seeAll')}</span>${icon('next')}</a></p></section>

      <section aria-labelledby="l-in"><div class="land-h"><h2 id="l-in">${t('land.inside')}</h2><p class="sub">${t('land.insideLead')}</p></div>
        <div class="feat-groups">${FEATURES.map(([title, ic, items]) => html`<div class="feat"><h3>${icon(ic)}<span>${t(title)}</span></h3><ul>${items.map(([label, f]) => html`<li><strong>${t(label)}</strong><span>${t(`feature.${f}`)}</span></li>`)}</ul></div>`)}</div></section>

      <section aria-labelledby="l-safe"><div class="land-h"><h2 id="l-safe">${t('land.safeTitle')}</h2></div>
        <div class="stack">${safety(SAFETY.notDoctor)}${safety(SAFETY.noGuess)}${safety(SAFETY.privacy)}</div></section>

      <footer class="land-foot"><span>${t('land.footer')}</span><span class="hero-links"><a href="#/about">${t('common.aboutApp')}</a>${inside ? '' : html`<a href="#/login">${t('land.login')}</a>`}</span></footer>
    </div>`,
    mount(root) {
      const stage = root.querySelector('.stage');
      const show = (slot, focus) => {
        stage.style.setProperty('--stage', BAND[slot].color);
        stage.style.setProperty('--stage-ink', BAND[slot].ink);
        for (const b of stage.querySelectorAll('.stage-tab')) { const me = b.dataset.slot === slot; b.setAttribute('aria-selected', String(me)); b.tabIndex = me ? 0 : -1; if (me && focus) b.focus(); }
        const card = root.querySelector('#demo-card');
        card.innerHTML = cards[slot];
        card.setAttribute('aria-labelledby', `st-${slot}`);
      };
      show(start);
      const offs = [
        on(root, 'click', '[data-slot]', (e, el) => show(el.dataset.slot)),
        on(root, 'keydown', '[data-slot]', (e, el) => {
          const rtl = document.documentElement.dir === 'rtl';
          const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
          if (!step) return;
          e.preventDefault();
          const i = BANDS.findIndex((b) => b.key === el.dataset.slot);
          show(BANDS[(i + step + 4) % 4].key, true);
        }),
      ];
      return () => offs.forEach((f) => f());
    },
  };
}

