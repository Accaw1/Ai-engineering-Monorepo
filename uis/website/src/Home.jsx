import { Link } from 'react-router-dom';

export function Home() {
  return (<main>
      <section id="home" aria-labelledby="hero-title" className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-2 md:gap-12 lg:px-12 lg:py-20">
        <div className="max-w-xl">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.16em] text-flame">Medellín roots. A table for everyone.</p>
          <h1 id="hero-title" className="font-display text-5xl leading-[1.06] sm:text-6xl lg:text-7xl">The taste of the grill, in every bite</h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-ink/75 sm:text-lg sm:leading-8">Since 2008 serving the best grilled meats in Colombia and the United States. 14 locations, one passion for quality and flavor.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link className="rounded-full bg-flame px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#963b25] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-flame" to="/application.html">Join Brasa Points</Link>
            <a className="rounded-sm px-2 py-3 text-sm font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive" href="#our-story">Get to know us</a>
          </div>
          <div className="mt-12 grid max-w-md grid-cols-3 border-t border-line pt-5">
            <div><p className="font-display text-3xl">2008</p><p className="mt-1 text-xs text-ink/65 sm:text-sm">Founded in Medellín</p></div>
            <div className="border-l border-line pl-4 sm:pl-6"><p className="font-display text-3xl">14</p><p className="mt-1 text-xs text-ink/65 sm:text-sm">Company-owned restaurants</p></div>
            <div className="border-l border-line pl-4 sm:pl-6"><p className="font-display text-3xl">2</p><p className="mt-1 text-xs text-ink/65 sm:text-sm">Countries, one standard</p></div>
          </div>
        </div>
        <figure className="relative mx-auto w-full max-w-xl md:ml-auto">
          <img className="aspect-[4/3] w-full rounded-t-[10rem] rounded-b-[2rem] object-cover shadow-xl sm:aspect-[5/4]" src="/images/brasaland-grill.webp" alt="A table of grilled food fresh from the barbecue" width="900" height="720" fetchPriority="high" />
          <figcaption className="absolute bottom-4 left-4 rounded-full bg-paper/95 px-4 py-2 text-xs font-semibold text-ink shadow sm:bottom-6 sm:left-6 sm:text-sm">Good food brings us together.</figcaption>
        </figure>
      </section>

      <section id="our-story" aria-labelledby="story-title" className="bg-olive py-14 text-white sm:py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 sm:px-8 md:grid-cols-2 md:gap-16 lg:px-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f0b999]">Our story</p>
            <h2 id="story-title" className="mt-3 font-display text-4xl leading-tight sm:text-5xl">A family dream, shared around the grill.</h2>
            <p className="mt-5 text-base leading-7 text-white/85">Founded in Medellín in 2008, Brasaland began as a family dream: sharing the authentic taste of grilled meat with consistent quality and warm service. Today we are 14 restaurants in two countries, but we maintain the same recipe for success: fresh products, traditional techniques, and passion for every dish we serve.</p>
          </div>
          <figure>
            <img className="aspect-[4/3] w-full rounded-md object-cover" src="/images/brasaland-grill.webp" alt="Freshly grilled food served for sharing" width="900" height="720" loading="lazy" />
          </figure>
        </div>
      </section>

      <section id="what-makes-us-unique" aria-labelledby="promise-title" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-flame">What makes us unique</p>
          <h2 id="promise-title" className="mt-3 font-display text-4xl leading-tight sm:text-5xl">The same care, wherever you find us.</h2>
        </div>
        <div className="mt-10 grid gap-8 border-t border-line pt-8 md:grid-cols-3 md:gap-10">
          <article>
            <p className="font-display text-2xl text-flame">01</p>
            <h3 className="mt-3 text-lg font-bold">Consistent Quality</h3>
            <p className="mt-3 text-sm leading-6 text-ink/75">Same recipes and standards in all locations.</p>
            <p className="mt-2 text-sm leading-6 text-ink/75">Fresh ingredients selected daily.</p>
          </article>
          <article className="border-t border-line pt-7 md:border-l md:border-t-0 md:pl-10 md:pt-0">
            <p className="font-display text-2xl text-flame">02</p>
            <h3 className="mt-3 text-lg font-bold">Warm Experience</h3>
            <p className="mt-3 text-sm leading-6 text-ink/75">Friendly and attentive service.</p>
            <p className="mt-2 text-sm leading-6 text-ink/75">A family atmosphere on every visit.</p>
          </article>
          <article className="border-t border-line pt-7 md:border-l md:border-t-0 md:pl-10 md:pt-0">
            <p className="font-display text-2xl text-flame">03</p>
            <h3 className="mt-3 text-lg font-bold">Speed</h3>
            <p className="mt-3 text-sm leading-6 text-ink/75">Your food ready in minutes.</p>
            <p className="mt-2 text-sm leading-6 text-ink/75">Without sacrificing flavor or quality.</p>
          </article>
        </div>
      </section>

      <section id="locations" aria-labelledby="locations-title" className="border-y border-line bg-white/60">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:items-center md:gap-16 lg:px-12 lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-flame">Find your table</p>
            <h2 id="locations-title" className="mt-3 max-w-sm font-display text-4xl leading-tight sm:text-5xl">Two markets, one familiar welcome.</h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            <article className="border-t-2 border-flame pt-5">
              <p className="text-sm font-semibold text-flame">Colombia</p>
              <h3 className="mt-2 font-display text-3xl">10 restaurants</h3>
              <p className="mt-3 text-sm leading-6 text-ink/70">Medellín, Bogotá, and Cali</p>
              <p className="mt-2 text-sm leading-6 text-ink/70">Mon-Sun, 11:00 AM-10:00 PM</p>
            </article>
            <article className="border-t-2 border-olive pt-5">
              <p className="text-sm font-semibold text-olive">United States</p>
              <h3 className="mt-2 font-display text-3xl">4 restaurants</h3>
              <p className="mt-3 text-sm leading-6 text-ink/70">Florida: Miami and Orlando</p>
              <p className="mt-2 text-sm leading-6 text-ink/70">Mon-Sun, 11:00 AM-10:00 PM</p>
            </article>
          </div>
        </div>
      </section>

      <section id="menu" aria-labelledby="ordering-title" className="bg-olive py-10 text-white sm:py-12">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f0b999]">Menu and ordering</p>
          <h2 id="ordering-title" className="mt-2 font-display text-3xl leading-tight sm:text-4xl">Want to place an order?</h2>
          <p className="mt-3 max-w-3xl text-base leading-7 text-white/90">Want to place an order? Call your favorite location or visit us directly. Online ordering coming soon!</p>
        </div>
      </section>

      <section id="brasa-points" aria-labelledby="points-title" className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:gap-16 lg:px-12 lg:py-24">
        <div className="max-w-lg">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-flame">For our regulars</p>
          <h2 id="points-title" className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Brasa Points. More flavor in every visit.</h2>
          <p className="mt-5 text-base leading-7 text-ink/75">Earn 1 point for every $10,000 COP or $5 USD you spend. Redeem points for discounts and free dishes, and enjoy exclusive offers for members.</p>
          <p className="mt-4 text-base leading-7 text-ink/75">100% digital registration means no more paper cards.</p>
          <p className="mt-5 border-l-2 border-flame pl-4 text-sm leading-6 text-ink/65">This preview does not send or store your signup details.</p>
        </div>

        <div className="border-t border-line pt-6 sm:pt-8">
          <p className="max-w-xl text-sm leading-6 text-ink/65">Choose your home country and nearest Brasaland restaurant when you apply. Applicants must be 18 or older.</p>
          <Link className="mt-6 inline-flex w-fit rounded-full bg-flame px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#963b25] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-flame" to="/application.html">Apply to Brasa Points</Link>
        </div>
      </section>

      <section id="contact" aria-labelledby="contact-title" className="border-y border-line bg-[#eee9dc]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1fr_1fr] md:items-center md:py-14 lg:px-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-flame">Pull up a chair</p>
            <h2 id="contact-title" className="mt-2 font-display text-3xl sm:text-4xl">We'd love to hear from you.</h2>
            <p className="mt-4 text-sm leading-6 text-ink/75"><a className="underline underline-offset-4 hover:text-flame" href="mailto:hello@brasaland.com">hello@brasaland.com</a></p>
          </div>
          <address className="grid gap-3 not-italic text-sm leading-6 text-ink/80">
            <p>Colombia: <a className="font-semibold underline underline-offset-4 hover:text-flame" href="tel:+5741234567">+57 4 123 4567</a></p>
            <p>Florida: <a className="font-semibold underline underline-offset-4 hover:text-flame" href="tel:+13051234567">+1 305 123 4567</a></p>
            <Link className="mt-2 inline-flex w-fit rounded-full bg-ink px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-olive" to="/contact.html">Send us a message</Link>
          </address>
        </div>
      </section>
    </main>);
}
