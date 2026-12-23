import { ContactForm } from './PublicForms.jsx';
import { SectionEyebrow } from './SectionEyebrow.jsx';

export function Contact() {
  return (<main className="mx-auto grid max-w-7xl gap-12 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[0.8fr_1.2fr] md:gap-16 lg:px-12 lg:py-20">
      <section aria-labelledby="contact-title" className="max-w-lg">
        <SectionEyebrow>A note to Brasaland</SectionEyebrow>
        <h1 id="contact-title" className="mt-3 font-display text-5xl leading-tight sm:text-6xl">Let's start with hello.</h1>
        <p className="mt-5 text-lg leading-8 text-ink/75">Questions, kind words, or something you'd like us to know? Send our team a message.</p>
        <p className="mt-8 border-l-2 border-flame pl-4 text-sm leading-6 text-ink/70">This website preview does not send or store messages. Submitting the form will show a local confirmation only.</p>
      </section>

      <section aria-label="Contact form" className="max-w-2xl">
        <ContactForm />
      </section>
    </main>);
}
