// The helper's home: what needs doing now, for whom, and the way to every main task. All numbers come from this phone's records.
import { t } from '../i18n.js';
import { html, bdi, medCount } from '../util.js';
import { icon } from '../icons.js';
import { listPatients } from '../model.js';
import { setActivePatient, setting, activePatientId } from '../state.js';
import { BAND } from '../time.js';
import { patientSummary, patientCard, roleHead, statItem, nextStep } from './parts.js';
import { steps3 } from './welcome.js';
import { startPatientMode } from './actions.js';
import { createDemo } from '../demo.js';
import { on, toast } from '../ui.js';

/** The one thing that matters most now, for the patient who needs it most. */
function doNow(all) {
  const btn = (href, ic, label) => html`<a class="btn btn-lg btn-light" href="${href}">${icon(ic)}<span>${label}</span></a>`;
  const draft = all.find((s) => s.drafts), now = all.find((s) => s.focus.now.length), late = all.find((s) => s.focus.late.length), next = all.find((s) => s.focus.next);
  if (now) return nextStep('clock', t('role.give', { meds: medCount(now.focus.now.length), time: BAND[now.focus.now[0].slot].label }), bdi(now.p.name), btn(`#/today/${now.p.id}`, 'hand', t('role.giveButton')));
  if (draft) return nextStep('tick', t('role.check', { meds: medCount(draft.drafts) }), t('role.checkText'), btn(`#/confirm/${draft.p.id}`, 'tick', t('role.checkButton')));
  if (late) return nextStep('warning', t('role.late', { meds: medCount(late.focus.late.length) }), bdi(late.p.name), btn(`#/today/${late.p.id}`, 'list', t('role.lateButton')));
  return nextStep('tick-circle', t('role.nothing'), next ? t('role.nextTime', { time: BAND[next.focus.next.slot].label }) : '', btn(`#/card/${all[0].p.id}`, 'cards', t('common.seeCard')));
}

export default async function home() {
  const all = [];
  for (const p of await listPatients()) all.push(await patientSummary(p));
  const real = all.filter((s) => !s.p.isDemo);
  const sum = (k) => all.reduce((n, s) => n + s[k], 0);
  const main = all.find((s) => s.p.id === activePatientId()) || all[0];
  const hasDemo = all.some((s) => s.p.isDemo);
  const demoBtn = html`<button type="button" class="btn btn-secondary" data-act="demo">${icon('play')}<span>${hasDemo ? t('home.openSampleCard') : t('home.trySampleCard')}</span></button>`;

  const todo = [
    ['g1', '#/create/1', real.length > 0],
    ['g2', real[0] ? `#/confirm/${real[0].p.id}` : '#/create/1', real.some((s) => s.active) && !real.some((s) => s.drafts)],
    ['g3', real[0] ? `#/card/${real[0].p.id}` : '#/create/1', real.some((s) => s.voiced)],
    ['g4', '#/reminders', !!setting('inAppReminders', false) || !!setting('calendarMade', false)],
    ['g5', '#/backup', !!setting('lastBackupAt', 0)],
  ];
  const open = todo.filter((x) => !x[2]).length;

  return {
    title: t('nav.home'),
    help: 'home',
    nav: 'home',
    refresh: 60,
    html: html`<section class="page wide home">
      ${roleHead()}
      ${all.length ? doNow(all) : ''}

      ${all.length ? html`<dl class="stats" data-pm="1">
          ${statItem(t('dash.patients'), all.length, '#/cards')}${statItem(t('dash.today'), sum('total'))}${statItem(t('dash.taken'), sum('done'))}
          ${statItem(t('dash.left'), sum('left'))}${statItem(t('dash.low'), sum('low'), main ? `#/stock/${main.p.id}` : '', true)}${statItem(t('dash.expiring'), sum('expiring'), '#/expiry', true)}
        </dl>
        <div class="home-grid">
          <section aria-labelledby="h-today"><h2 id="h-today" class="section-title">${icon('clock')}<span>${t('common.todaysMedicines')}</span></h2>
            ${all.map((s) => patientCard(s))}</section>
          <aside>
            <section class="card" aria-labelledby="h-want"><h2 id="h-want">${t('dash.want')}</h2>
              <ul class="want" data-pm="3,5">
                <li><a href="#/today/${main.p.id}">${icon('hand')}<span>${t('dash.w1')}</span><span class="chev">${icon('next')}</span></a></li>
                <li><a href="#/card/${main.p.id}">${icon('print')}<span>${t('dash.w2')}</span><span class="chev">${icon('next')}</span></a></li>
                <li><a href="#/report/${main.p.id}">${icon('stethoscope')}<span>${t('dash.w3')}</span><span class="chev">${icon('next')}</span></a></li>
                <li><a href="#/handover/${main.p.id}">${icon('family')}<span>${t('dash.w4')}</span><span class="chev">${icon('next')}</span></a></li>
              </ul></section>
            ${open ? html`<section class="card" aria-labelledby="h-start" data-pm="1,2"><h2 id="h-start">${t('dash.start')}</h2><p class="sub">${t('dash.startLead')}</p>
              <ol class="todo">${todo.map(([k, href, done]) => html`<li class="${done ? 'is-done' : ''}">${done
                ? html`<span class="is-done"><span class="mark">${icon('tick')}</span><span>${t(`dash.${k}`)}<span class="sr-only"> (${t('dash.done')})</span></span></span>`
                : html`<a href="${href}"><span class="mark"></span><span>${t(`dash.${k}`)}</span></a>`}</li>`)}</ol></section>` : ''}
            ${hasDemo ? '' : html`<section class="card" aria-labelledby="h-demo"><h2 id="h-demo">${t('home.sampleCard')}</h2><p class="sub">${t('land.sampleNote')}</p>${demoBtn}</section>`}
          </aside>
        </div>`
        : html`<section class="first" data-pm="1,5">
          <div class="first-head"><h2>${t('dash.emptyTitle')}</h2><p class="lead sub">${t('dash.emptyText')}</p>
            <a class="btn btn-primary btn-xl" href="#/create/1" data-pm="3">${icon('plus')}<span>${t('nav.create')}</span></a></div>
          ${steps3()}
          <div class="demo-strip"><div><strong>${t('home.sampleCard')}</strong><p class="sub">${t('land.sampleNote')}</p></div>${demoBtn}</div>
        </section>`}
    </section>`,
    mount(root) {
      const offs = [
        on(root, 'click', '[data-give]', (e, el) => startPatientMode(all.find((s) => s.p.id === el.dataset.give).p)),
        on(root, 'click', '[data-act="demo"]', async (e, el) => {
          el.disabled = true;
          try {
            const p = await createDemo();
            await setActivePatient(p.id);
            location.hash = `#/card/${p.id}`;
          } catch { toast(t('home.sampleCouldNotMade'), { kind: 'error' }); el.disabled = false; }
        }),
      ];
      return () => offs.forEach((f) => f());
    },
  };
}
