import { useEffect, useRef, useState } from 'react';
import {
  getCitiesForCountry, getDialingCode, getLocationsForCountryAndCity,
  validateApplicationForm, validateContactForm,
} from './validation.js';

const inputClass = 'w-full rounded-md border border-line bg-white px-4 py-3 text-base text-ink outline-none focus:border-olive focus:ring-2 focus:ring-olive/20 disabled:bg-paper disabled:cursor-not-allowed';
const buttonClass = 'rounded-full px-6 py-3.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-olive';

function useLocalForm(initial, validate, confirmation) {
  const [values, setValues] = useState(initial);
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState('');
  const statusRef = useRef(null);
  const errors = attempted ? validate(values) : {};
  useEffect(() => { if (status === confirmation) statusRef.current?.focus(); }, [status, confirmation]);
  function change(name, value, related = {}) {
    setValues((current) => ({ ...current, ...related, [name]: value }));
    setStatus('');
  }
  function submit(event) {
    event.preventDefault();
    setAttempted(true);
    const invalid = Object.keys(validate(values));
    if (invalid.length) {
      event.currentTarget.elements.namedItem(invalid[0])?.focus();
      setStatus('Please correct the highlighted fields and try again.');
    } else setStatus(confirmation);
  }
  function reset() {
    setValues(initial);
    setAttempted(false);
    setStatus('');
  }
  return { values, errors, status, statusRef, change, submit, reset };
}

function Field({ form, name, label, prefix = '', options, children, ...props }) {
  const id = `${prefix}${name}`;
  const error = form.errors[name];
  const control = {
    ...props, id, name, value: form.values[name],
    onChange: (event) => form.change(name, event.target.value),
    'aria-invalid': Boolean(error), 'aria-describedby': `${id}-error`,
    className: `${inputClass}${error ? ' border-red-700 ring-1 ring-red-700/30' : ''}`,
  };
  return <div>
    <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}{props.required && <span className="text-flame"> *</span>}</label>
    {children}
    {options ? <select {...control}><option value="">{props.placeholder || 'Choose an option'}</option>
      {options.map(({ value, label: text }) => <option key={value} value={value}>{text}</option>)}</select>
      : props.type === 'textarea' ? <textarea {...control} type={undefined} rows={5} /> : <input {...control} />}
    <p id={`${id}-error`} className="mt-2 min-h-5 text-sm text-red-800" aria-live="polite">{error}</p>
  </div>;
}

function Actions({ form, application = false }) {
  return <div className="sm:col-span-2">
    <div className="flex flex-wrap gap-3">
      <button type="submit" className={`${buttonClass} bg-flame text-white hover:bg-[#963b25]`}>{application ? 'Join Brasa Points' : 'Send message'}</button>
      <button type="reset" className={`${buttonClass} border border-ink/30 text-ink hover:bg-ink/5`}>Clear form</button>
    </div>
    <p ref={form.statusRef} tabIndex={-1} role="status" aria-live="polite"
      className={`mt-4 min-h-6 text-sm font-semibold ${Object.keys(form.errors).length ? 'text-red-800' : 'text-olive'}`}>{form.status}</p>
  </div>;
}

export function ContactForm() {
  const form = useLocalForm({ name: '', email: '', phone: '', message: '' }, validateContactForm,
    'Thanks for reaching out. This preview does not send or store your message.');
  return <form id="contact-form" className="space-y-6" noValidate onSubmit={form.submit} onReset={form.reset}>
    <Field form={form} name="name" label="Your name" autoComplete="name" required minLength={2} maxLength={100} />
    <Field form={form} name="email" label="Email address" type="email" autoComplete="email" required maxLength={254} />
    <Field form={form} name="phone" label="Phone number (optional)" type="tel" autoComplete="tel" />
    <Field form={form} name="message" label="Your message" type="textarea" required minLength={10} maxLength={1000} />
    <Actions form={form} />
  </form>;
}

const applicationInitial = {
  name: '', email: '', country: '', city: '', favoriteLocation: '', phone: '',
  dob: '', howFound: '', terms: false, wantsOffers: false, dietaryPreferences: [],
};
function validateApplication(values) {
  return validateApplicationForm({ ...values, phoneCode: getDialingCode(values.country) });
}

export function ApplicationForm() {
  const form = useLocalForm(applicationInitial, validateApplication,
    'Thanks for trying Brasa Points. This preview does not send or store your signup details.');
  const cities = getCitiesForCountry(form.values.country);
  const locations = getLocationsForCountryAndCity(form.values.country, form.values.city);
  const fields = { form, prefix: 'application-' };
  function changeLocation(event) {
    const { name, value } = event.target;
    if (name === 'country') form.change(name, value, { city: '', favoriteLocation: '' });
    if (name === 'city') form.change(name, value, { favoriteLocation: '' });
  }
  return <form id="application-form" className="grid gap-x-5 gap-y-5 sm:grid-cols-2" noValidate onSubmit={form.submit} onReset={form.reset}
    onChange={changeLocation}>
    <Field {...fields} name="name" label="Your name" autoComplete="name" required minLength={2} maxLength={100} placeholder="Alex Rivera" />
    <Field {...fields} name="email" label="Email address" type="email" autoComplete="email" required maxLength={254} placeholder="name@email.com" />
    <Field {...fields} name="country" label="Country" required options={[{ value: 'CO', label: 'Colombia' }, { value: 'US', label: 'United States' }]} placeholder="Choose a country" />
    <Field {...fields} name="city" label="City" required options={cities} disabled={!cities.length} placeholder={cities.length ? 'Choose a city' : 'Choose a country first'} />
    <Field {...fields} name="favoriteLocation" label="Favorite Brasaland location (optional)" options={locations} disabled={!locations.length} placeholder={locations.length ? 'Choose a favorite location' : 'Choose a city first'} />
    <Field {...fields} name="phone" label="Phone number" type="tel" autoComplete="tel-national" required placeholder="300 123 4567">
      <span id="application-phone-prefix" aria-label="Country dialing code" className="block text-sm font-semibold">{getDialingCode(form.values.country) || '—'}</span>
    </Field>
    <Field {...fields} name="dob" label="Date of birth" type="date" autoComplete="bday" required />
    <Field {...fields} name="howFound" label="How did you hear about us?" required options={[
      { value: 'social-media', label: 'Social media' }, { value: 'recommendation', label: 'Recommendation' },
      { value: 'walked-by', label: 'Walked by' }, { value: 'internet-search', label: 'Internet search' }, { value: 'other', label: 'Other' },
    ]} />
    <fieldset className="sm:col-span-2"><legend className="mb-3 text-sm font-semibold">Dietary preferences (optional)</legend>
      <div className="grid gap-3 sm:grid-cols-2">{[
        ['none', 'No restrictions'], ['vegetarian', 'Vegetarian'], ['gluten-free', 'Gluten-free'], ['other', 'Other'],
      ].map(([value, label]) => <label key={value} className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="dietaryPreferences" value={value} className="size-4 accent-olive"
          checked={form.values.dietaryPreferences.includes(value)}
          onChange={(event) => form.change('dietaryPreferences', event.target.checked
            ? value === 'none' ? ['none'] : [...form.values.dietaryPreferences.filter((item) => item !== 'none'), value]
            : form.values.dietaryPreferences.filter((item) => item !== value))} />{label}
      </label>)}</div>
    </fieldset>
    <div className="sm:col-span-2">
      <label className="flex items-start gap-3 text-sm leading-6">
        <input name="terms" type="checkbox" required className="mt-1 size-4 accent-olive" checked={form.values.terms}
          aria-invalid={Boolean(form.errors.terms)} aria-describedby="application-terms-error"
          onChange={(event) => form.change('terms', event.target.checked)} />
        I agree to the Brasa Points terms and conditions. *
      </label><p id="application-terms-error" className="mt-2 min-h-5 text-sm text-red-800" aria-live="polite">{form.errors.terms}</p>
    </div>
    <label className="flex items-start gap-3 text-sm leading-6 sm:col-span-2">
      <input name="wantsOffers" type="checkbox" className="mt-1 size-4 accent-olive" checked={form.values.wantsOffers}
        onChange={(event) => form.change('wantsOffers', event.target.checked)} />I want to receive Brasa Points offers by email.
    </label>
    <Actions form={form} application />
  </form>;
}
