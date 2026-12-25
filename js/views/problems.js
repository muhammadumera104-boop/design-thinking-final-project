// All the daily problems the app helps with, and what it cannot do. Open to everyone.
import { t } from '../i18n.js';
import { html } from '../util.js';
import { icon } from '../icons.js';
import { listPatients } from '../model.js';
import { activePatientId, isHelper, role, getSession } from '../state.js';
import { PROBLEM_GROUPS } from '../problems.js';
import { problemItem } from './welcome.js';

export default async function problems() {
  const helper = isHelper();
  const patients = helper ? await listPatients() : [];
  const pid = patients.some((p) => p.id === activePatientId()) ? activePatientId() : patients[0]?.id;
  // A tool that needs a patient is only linked when there is one.
  const link = (route) => (!helper || !route || (route.includes(':p') && !pid) ? '' : html`<a class="link" href="#/${route.replace(':p', pid)}">${t('problem.open')}</a>`);
  return {
    title: t('problem.short'),
    help: 'more',
    nav: getSession() && role() !== 'patient' ? 'more' : false,
    back: getSession() ? (helper ? '#/more' : '#/about') : '#/welcome',
    html: html`<section class="page wide">
      <div class="page-head"><h1>${t('problem.title')}</h1><p class="lead sub">${t('problem.lead')}</p></div>
      ${PROBLEM_GROUPS.map((g) => html`<section class="more-group" aria-labelledby="pg-${g.key}">
        <h2 id="pg-${g.key}" class="section-title">${icon(g.icon)}<span>${t(`problem.${g.key}`)}</span></h2>
        <ul class="prob-list">${g.items.map(([k, , route]) => problemItem(k, link(route)))}</ul></section>`)}
      <section class="card" aria-labelledby="pg-cannot"><h2 id="pg-cannot">${icon('warning')}<span>${t('problem.cannotTitle')}</span></h2>
        <ul class="cannot">${[1, 2, 3, 4, 5, 6].map((n) => html`<li>${icon('close')}<span>${t(`problem.cannot${n}`)}</span></li>`)}</ul></section>
    </section>`,
  };
}
