import { enquiryLink, watchCatalogue } from './config.js';
const header=document.querySelector('[data-header]');
const updateHeader=()=>header?.classList.toggle('is-scrolled',window.scrollY>24);
updateHeader();
window.addEventListener('scroll',updateHeader,{passive:true});

const menu=document.querySelector('#mobile-menu');
const toggle=document.querySelector('[data-menu-toggle]');
if(menu && toggle){
  let previous;
  const close=()=>{ menu.classList.add('is-closing'); toggle.setAttribute('aria-expanded','false'); document.body.classList.remove('menu-open'); const done=()=>{menu.close();menu.classList.remove('is-closing'); previous?.focus();}; matchMedia('(prefers-reduced-motion: reduce)').matches?done():setTimeout(done,200); };
  toggle.addEventListener('click',()=>{previous=document.activeElement;menu.showModal();toggle.setAttribute('aria-expanded','true');document.body.classList.add('menu-open');menu.querySelector('[data-menu-close]').focus();});
  menu.querySelector('[data-menu-close]').addEventListener('click',close);
  menu.addEventListener('cancel',e=>{e.preventDefault();close();});
  menu.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const focusable=[...menu.querySelectorAll('a[href],button:not(:disabled),[tabindex="0"]')];
    const first=focusable[0],last=focusable.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
  menu.addEventListener('click',e=>{if(e.target===menu)close();});
  matchMedia('(min-width: 768px)').addEventListener('change',e=>{if(e.matches && menu.open)close();});
}

document.querySelectorAll('[data-faq]').forEach(button=>{
  button.addEventListener('click',()=>{
    const expanded=button.getAttribute('aria-expanded')==='true';
    button.setAttribute('aria-expanded',String(!expanded));
    const panel=document.getElementById(button.getAttribute('aria-controls'));
    panel.classList.toggle('is-open',!expanded);
    panel.inert=expanded;
    panel.setAttribute('aria-hidden',String(expanded));
  });
});

const businessFields = [...document.querySelectorAll('[data-business]')].map(element => ({
  element,
  placeholder: element.textContent,
}));
watchCatalogue(({ status, plans, settings }) => {
  for (const { element, placeholder } of businessFields) {
    element.textContent = settings?.[element.dataset.business]?.trim() || placeholder;
  }
  for (const group of document.querySelectorAll('[data-plan-links]')) {
    const links = plans.map(plan => {
      const link = document.createElement('a');
      link.className = 'flex min-h-9 items-center hover:text-titan';
      link.href = enquiryLink(plan.id);
      link.textContent = plan.name;
      return link;
    });
    group.replaceChildren(...links);
  }
  for (const message of document.querySelectorAll('[data-catalog-status]')) {
    if (status === 'ready') {
      message.textContent = plans.length ? '' : 'No membership plans are published yet.';
    } else {
      message.textContent = status === 'error' ? 'Membership details are temporarily unavailable.' : 'Loading membership plans…';
    }
    message.hidden = status === 'ready' && plans.length > 0;
    message.parentElement.querySelector('[data-catalog-retry]').hidden = status !== 'error';
  }
});
