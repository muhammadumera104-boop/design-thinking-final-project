// The helper's home: what needs doing now, for whom, and the way to every main task. All numbers come from this phone's records.
import { t } from '../i18n.js';
import { html, bdi } from '../util.js';
import { icon } from '../icons.js';
import { listPatients } from '../model.js';
import { recorderName, setActivePatient, setting, activePatientId } from '../state.js';
import { personName } from '../accounts.js';
import { careDay, fmtDate } from '../time.js';
import { patientSummary, patientCard } from './parts.js';
import { steps3 } from './welcome.js';
import { startPatientMode } from './actions.js';
import { createDemo } from '../demo.js';
import { on, toast } from '../ui.js';

const stat = (label, n, href = '', warn = false) => {
  const inner = html`<dt>${label}</dt><dd>${n}</dd>`;
  return href ? html`<a class="stat ${warn && n ? 'is-warn' : ''}" href="${href}">${inner}</a>` : html`<div class="stat ${warn && n ? 'is-warn' : ''}">${inner}</div>`;
};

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
      <div class="home-top"><div>
        <h1>${recorderName() ? t('dash.hello', { name: bdi(personName(recorderName())) }) : t('nav.home')}</h1>
        <p class="sub">${fmtDate(careDay(), { weekday: true })}</p></div>
        ${all.length ? html`<a class="btn btn-primary btn-lg" href="#/create/1" data-pm="1,3">${icon('plus')}<span>${t('nav.create')}</span></a>` : ''}</div>

      ${all.length ? html`<dl class="stats" data-pm="1">
          ${stat(t('dash.patients'), all.length, '#/cards')}${stat(t('dash.today'), sum('total'))}${stat(t('dash.taken'), sum('done'))}
          ${stat(t('dash.left'), sum('left'))}${stat(t('dash.low'), sum('low'), main ? `#/stock/${main.p.id}` : '', true)}${stat(t('dash.expiring'), sum('expiring'), '#/expiry', true)}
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
