const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.remove('reveal-pending');
    observer.unobserve(entry.target);
  }
}, { threshold: 0.08 }) : null;

export function observeReveals(root = document) {
  if (reduced.matches || !observer) return;
  for (const item of root.querySelectorAll('[data-reveal]')) {
    if (item.getBoundingClientRect().top <= window.innerHeight) continue;
    item.classList.add('reveal-pending');
    observer.observe(item);
  }
}

observeReveals();
reduced.addEventListener('change', event => {
  if (!event.matches) return;
  document.querySelectorAll('.reveal-pending').forEach(item => item.classList.remove('reveal-pending'));
  observer?.disconnect();
});
