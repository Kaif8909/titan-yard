import { watchCatalogue } from './config.js';
const form=document.querySelector('#enquiry-form');
if(form){
  const params=new URLSearchParams(location.search);
  const plan=params.get('plan');
  const type=params.get('type');
  if(['membership','general','tour','personal-training'].includes(type))form.elements.enquiry.value=type;
  const billing=['monthly','annual'].includes(params.get('billing'))?params.get('billing'):'monthly';
  form.elements.billing.value=billing;
  const select = form.elements.plan;
  const defaultOption = select.options[0];
  const banner = document.querySelector('[data-selection]');
  const notice = document.querySelector('#contact-plan-notice');
  let requestedPlan = plan;
  function updateBanner() {
    const selected = select.selectedOptions[0];
    banner.hidden = !select.value;
    if (select.value) banner.querySelector('span').textContent = selected.textContent + ' · ' + billing + ' billing selected';
  }
  select.addEventListener('change', () => {
    requestedPlan = select.value;
    notice.textContent = '';
    updateBanner();
  });
  watchCatalogue(({ status, plans }) => {
    select.replaceChildren(defaultOption, ...plans.map(item => new Option(item.name, item.id)));
    select.disabled = plans.length === 0;
    const match = plans.some(item => item.id === requestedPlan);
    select.value = match ? requestedPlan : '';
    if (match && !type && !form.elements.enquiry.value) form.elements.enquiry.value = 'membership';
    notice.textContent = status === 'ready' && requestedPlan && !match ? 'The selected membership is no longer available.' : '';
    updateBanner();
  });
  const fields=[...form.querySelectorAll('[data-validate]')];
  const status=document.querySelector('#form-status');
  function validate(field){
    const value=field.value.trim();
    let error='';
    if(field.required && !value)error=field.dataset.requiredMessage || 'Please complete this field.';
    else if(field.type==='email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))error='Enter an email address such as name@example.com.';
    else if(field.name==='name' && value.length<2)error='Please enter at least 2 characters for your name.';
    else if(field.name==='phone' && value && !/^[+()\d\s.-]{7,25}$/.test(value))error='Use 7–25 characters: numbers, spaces, +, parentheses or dashes.';
    else if(field.name==='message' && value && value.length<10)error='Please add a little more detail (at least 10 characters).';
    field.setAttribute('aria-invalid',String(Boolean(error)));
    document.querySelector(`#${field.id}-error`).textContent=error;
    return !error;
  }
  fields.forEach(field=>{field.addEventListener('blur',()=>validate(field));field.addEventListener('input',()=>{if(field.getAttribute('aria-invalid')==='true')validate(field);status.textContent='';});});
  form.querySelector('[type=submit]').disabled = false;
  form.addEventListener('submit',e=>{
    e.preventDefault();
    status.classList.remove('is-success');
    const invalid=fields.filter(field=>!validate(field));
    if(invalid.length){status.textContent='Please check the highlighted fields.';invalid[0].focus();return;}
    status.textContent='Demo complete — your enquiry passes validation. Nothing has been sent or stored. A submission service is not connected.';
    status.classList.add('is-success');
    status.focus();
  });
}
