import { enquiryLink, watchCatalogue } from './config.js';
import { observeReveals } from './animations.js';

const toggle = document.querySelector('[data-billing]');
const cards = document.querySelector('[data-plan-cards]');
const comparison = document.querySelector('[data-plan-comparison]');
let billing = 'monthly';
let current = null;

function money(amountMinor, plan, locale) {
  const amount = amountMinor / 10 ** plan.minorUnit;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: plan.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : plan.minorUnit,
    maximumFractionDigits: plan.minorUnit,
  }).format(amount);
}

function showPrices() {
  if (!current) return;
  const { plans, settings } = current;
  const annual = billing === 'annual';
  for (const card of cards.children) {
    const plan = plans.find(item => item.id === card.dataset.plan);
    const total = annual ? plan.annualMinor : plan.monthlyMinor;
    card.querySelector('[data-price]').textContent = money(annual ? Math.round(total / 12) : total, plan, settings.locale);
    card.querySelector('[data-billing-description]').textContent =
      money(total, plan, settings.locale) + (annual ? ' billed yearly · ' : ' billed monthly · ') + plan.currency;
    card.querySelector('[data-plan-link]').href = enquiryLink(plan.id, billing);
  }
  if (!toggle) return;
  toggle.dataset.selected = billing;
  for (const button of toggle.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.value === billing));
  }
  document.querySelector('[data-price-status]').textContent = annual
    ? 'Annual prices shown as a monthly equivalent. The full year is billed upfront.'
    : 'Monthly prices shown. Billed each month.';
}

function renderCard(plan, demo) {
  const card = document.querySelector('#plan-card').content.firstElementChild.cloneNode(true);
  card.dataset.plan = plan.id;
  card.classList.toggle('featured', plan.recommended);
  card.querySelector('[data-plan-accent]').hidden = !plan.recommended;
  card.querySelector('[data-recommended]').hidden = !plan.recommended;
  card.querySelector('[data-demo-label]').hidden = !demo;
  card.querySelector('[data-plan-number]').textContent = 'TY / ' + plan.number;
  card.querySelector('[data-plan-name]').textContent = plan.name;
  card.querySelector('[data-plan-description]').textContent = plan.description;
  const link = card.querySelector('[data-plan-link]');
  link.classList.add(plan.recommended ? 'btn-primary' : 'btn-outline');
  link.querySelector('span').textContent = 'EXPLORE ' + plan.name.toUpperCase();
  for (const label of plan.features) {
    const feature = document.querySelector('#plan-feature').content.firstElementChild.cloneNode(true);
    feature.querySelector('span').textContent = label;
    card.querySelector('[data-plan-features]').append(feature);
  }
  return card;
}

function renderComparison(plans) {
  const headers = comparison.tHead.rows[0];
  while (headers.cells.length > 1) headers.deleteCell(1);
  const body = comparison.tBodies[0];
  body.replaceChildren();
  const rows = new Map();

  for (const plan of plans) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.className = 'px-4 py-6 font-display text-2xl';
    cell.classList.toggle('bg-carbon/5', plan.recommended);
    cell.textContent = plan.name;
    headers.append(cell);
    for (const feature of plan.comparison) {
      if (!rows.has(feature.id)) rows.set(feature.id, feature);
    }
  }

  for (const feature of [...rows.values()].sort((a, b) => a.order - b.order)) {
    const row = body.insertRow();
    row.className = 'border-t border-carbon/15';
    const label = document.createElement('th');
    label.scope = 'row';
    label.className = 'py-5 pr-6 font-medium';
    label.textContent = feature.label;
    row.append(label);
    for (const plan of plans) {
      const cell = row.insertCell();
      cell.className = 'px-4 py-5';
      cell.classList.toggle('bg-carbon/5', plan.recommended);
      const entry = plan.comparison.find(item => item.id === feature.id);
      cell.textContent = entry?.value ?? '—';
      if (entry?.value == null) cell.setAttribute('aria-label', entry ? 'Not included' : 'Not listed');
    }
  }
  comparison.hidden = rows.size === 0;
}

toggle?.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || !current) return;
  billing = button.dataset.value;
  showPrices();
});

watchCatalogue(state => {
  const { plans, settings } = state;
  const available = state.status === 'ready' && plans.length > 0;
  current = available ? state : null;
  cards.replaceChildren(...plans.map(plan => renderCard(plan, settings.demo)));
  observeReveals(cards);
  if (comparison) renderComparison(plans);
  for (const note of document.querySelectorAll('[data-demo-summary]')) note.hidden = !available || !settings.demo;

  if (toggle) {
    for (const button of toggle.querySelectorAll('button')) button.disabled = !available;
    const summary = document.querySelector('[data-plan-summary]');
    summary.textContent = available ? (settings.demo ? 'Demonstration plans · ' : '') + settings.currency : '';
    if (!available) document.querySelector('[data-price-status]').textContent = '';
    const recommended = plans.find(plan => plan.recommended);
    const saving = recommended ? (1 - recommended.annualMinor / (12 * recommended.monthlyMinor)) * 100 : 0;
    document.querySelector('[data-annual-saving]').textContent = saving >= 0.05 ? '−' + saving.toFixed(1) + '%' : '';
  }
  showPrices();
});
