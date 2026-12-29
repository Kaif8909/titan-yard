const listeners = new Set();
let state = { status: 'idle', plans: [], settings: null };

async function json(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('Unable to load the catalogue.');
  return response.json();
}

function publish(next) {
  state = next;
  for (const listener of listeners) listener(state);
}

async function load() {
  if (state.status === 'loading') return;
  publish({ status: 'loading', plans: [], settings: null });

  let catalogue;
  try {
    const { siteMode, previewCatalogUrl, settingsUrl, plansUrl } = document.documentElement.dataset;
    if (siteMode === 'preview') {
      catalogue = await json(previewCatalogUrl);
    } else {
      const [settings, { plans }] = await Promise.all([json(settingsUrl), json(plansUrl)]);
      catalogue = { settings, plans };
    }
    const { settings, plans } = catalogue;
    if (!settings || typeof settings.demo !== 'boolean' || typeof settings.locale !== 'string' ||
        !/^[A-Z]{3}$/.test(settings.currency) || !Array.isArray(plans)) {
      throw new Error('Catalogue format is invalid.');
    }
    // Reject inconsistent currency rather than relabeling amounts from another currency.
    new Intl.NumberFormat(settings.locale, { style: 'currency', currency: settings.currency });
    if (plans.some(plan => plan.currency !== settings.currency ||
        !/^[a-z0-9][a-z0-9-]{0,39}$/.test(plan.id) ||
        !Number.isSafeInteger(plan.monthlyMinor) || plan.monthlyMinor <= 0 ||
        !Number.isSafeInteger(plan.annualMinor) || plan.annualMinor <= 0 ||
        !Number.isInteger(plan.minorUnit) || plan.minorUnit < 0 || plan.minorUnit > 3 ||
        !Array.isArray(plan.features) || !Array.isArray(plan.comparison))) {
      throw new Error('Published plans are incomplete or use a different currency.');
    }
  } catch {
    publish({ status: 'error', plans: [], settings: null });
    return;
  }
  publish({ status: 'ready', ...catalogue });
}

export function watchCatalogue(listener) {
  listeners.add(listener);
  listener(state);
  if (state.status === 'idle') void load();
}

export function enquiryLink(id, billing = 'monthly') {
  const params = new URLSearchParams({ plan: id, billing, type: 'membership' });
  return document.documentElement.dataset.contactUrl + '?' + params;
}

for (const button of document.querySelectorAll('[data-catalog-retry]')) {
  button.addEventListener('click', () => {
    const status = button.parentElement.querySelector('[data-catalog-status]');
    status.tabIndex = -1;
    status.focus();
    void load();
  });
}
