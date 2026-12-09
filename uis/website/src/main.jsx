import { Component, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Home } from './Home.jsx';
import { Application } from './Application.jsx';
import { Contact } from './Contact.jsx';
import './styles.css';

class RenderBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <main className="mx-auto max-w-7xl p-8" role="alert">
        <h1>We couldn't display this page</h1>
        <p>Please try again, or return to the home page.</p>
        <button type="button" onClick={() => window.location.reload()}>Try again</button>{' '}
        <a href="/">Back to home</a>
      </main>;
    }
    return this.props.children;
  }
}

function Website() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title = pathname === '/application.html' ? 'Join Brasa Points | Brasaland'
      : pathname === '/contact.html' ? 'Get in touch | Brasaland' : 'Brasaland | Fire, flavor, and a feeling of home';
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return <>
    <header className="border-b border-line/80">
      <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <Link to="/" aria-label="Brasaland home" className="inline-flex items-center gap-3">
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-flame font-display text-xl text-white">B</span>
          <span className="font-display text-2xl">brasaland</span>
        </Link>
        <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
          <NavLink end to="/" className={({ isActive }) => isActive ? 'text-flame underline underline-offset-4' : 'hover:text-flame'}>Home</NavLink>
          <Link to="/#locations" className="hover:text-flame">Locations</Link>
          <Link to="/#menu" className="hover:text-flame">Menu</Link>
          <Link to="/#brasa-points" className="hover:text-flame">Brasa Points</Link>
          <NavLink to="/contact.html" className={({ isActive }) => isActive ? 'text-flame underline underline-offset-4' : 'hover:text-flame'}>Contact</NavLink>
          <NavLink to="/application.html" className="rounded-full bg-ink px-5 py-3 text-white hover:bg-olive">Join Brasa Points</NavLink>
        </div>
      </nav>
    </header>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/index.html" element={<Home />} />
      <Route path="/application.html" element={<Application />} />
      <Route path="/contact.html" element={<Contact />} />
      <Route path="*" element={<main className="mx-auto max-w-7xl p-8"><h1>Page not found</h1><Link to="/">Back to home</Link></main>} />
    </Routes>
    <footer className="bg-ink text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 py-8 sm:px-8 lg:px-12">
        <Link to="/" className="font-display text-2xl" aria-label="Brasaland home">brasaland</Link>
        <p className="text-sm text-white/70">Family-founded in Medellín. Sharing the table since 2008.</p>
        <div className="flex gap-5 text-sm font-semibold">
          <a href="https://instagram.com/brasaland" target="_blank" rel="noreferrer">Instagram</a>
          <a href="https://facebook.com/brasaland" target="_blank" rel="noreferrer">Facebook</a>
        </div>
      </div>
    </footer>
  </>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Website root is missing.');
const reactRoot = createRoot(root, {
  onCaughtError: () => console.error('The website could not display a page.'),
});
reactRoot.render(<RenderBoundary><BrowserRouter><Website /></BrowserRouter></RenderBoundary>);
if (import.meta.hot) import.meta.hot.dispose(() => reactRoot.unmount());
