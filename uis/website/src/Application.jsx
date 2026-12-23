import { ApplicationForm } from './PublicForms.jsx';
import { SectionEyebrow } from './SectionEyebrow.jsx';

export function Application() {
  return (<main className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[0.8fr_1.2fr] md:gap-16 lg:px-12 lg:py-20">
      <section aria-labelledby="application-title" className="max-w-lg">
        <SectionEyebrow>The Brasaland loyalty program</SectionEyebrow>
        <h1 id="application-title" className="mt-3 font-display text-5xl leading-tight sm:text-6xl">A little more love for your regular order.</h1>
        <p className="mt-5 text-lg leading-8 text-ink/75">Join Brasa Points and stay close to the food, people, and places you already love.</p>
        <p className="mt-8 border-l-2 border-flame pl-4 text-sm leading-6 text-ink/70">You must be 18 or older to join. This preview does not send or store your information.</p>
      </section>

      <section aria-label="Brasa Points application" className="max-w-2xl">
        <ApplicationForm />
      </section>
    </main>);
}
