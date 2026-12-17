// Smoke test: every page renders without crashing, with the navbar and footer.
// Rendered to HTML on the server (no browser needed), at a real URL so routing works.
import { existsSync } from 'node:fs';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Navbar from '../src/components/Navbar.jsx';
import Footer from '../src/components/Footer.jsx';
import Home from '../src/pages/Home.jsx';
import Scholarships, { stillOpen } from '../src/pages/Scholarships.jsx';
import Programs from '../src/pages/Programs.jsx';
import ApplyDirect from '../src/pages/ApplyDirect.jsx';
import Universities from '../src/pages/Universities.jsx';
import Erasmus from '../src/pages/Erasmus.jsx';
import Guide from '../src/pages/Guide.jsx';
import Resources from '../src/pages/Resources.jsx';
import Contact from '../src/pages/Contact.jsx';
import NotFound from '../src/pages/NotFound.jsx';
import { GUIDE_NAV, LINKS } from '../src/lib/links.js';

const render = (url, path, element) =>
  renderToString(
    <MemoryRouter initialEntries={[url]}>
      <Navbar />
      <Routes>
        <Route path={path} element={element} />
      </Routes>
      <Footer />
    </MemoryRouter>
  );

const pages = [
  ['/', '/', <Home />],
  ['/scholarships', '/scholarships', <Scholarships />],
  ['/programs', '/programs', <Programs />],
  ['/apply-direct', '/apply-direct', <ApplyDirect />],
  ['/apply-direct?when=open', '/apply-direct', <ApplyDirect />],
  ['/universities', '/universities', <Universities />],
  ['/erasmus', '/erasmus', <Erasmus />],
  ['/programs?view=mundus', '/programs', <Programs />],
  ['/resources', '/resources', <Resources />],
  ['/contact', '/contact', <Contact />],
  ['/no-such-page', '*', <NotFound />],
  ...GUIDE_NAV.map(g => [`/guide/${g.slug}`, '/guide/:slug', <Guide />])
];

describe('pages', () => {
  // React Router's links use useLayoutEffect, which only warns on the server. Hide that
  // one warning so real errors stay visible.
  let spy;
  beforeAll(() => {
    const original = console.error;
    spy = vi.spyOn(console, 'error').mockImplementation((msg, ...rest) => {
      if (String(msg).includes('useLayoutEffect does nothing on the server')) return;
      original(msg, ...rest);
    });
  });
  afterAll(() => spy.mockRestore());

  it.each(pages)('%s renders', (url, path, element) => {
    const html = render(url, path, element);
    expect(html).toContain('Scholarships'); // navbar link
    expect(html.includes('Erasmus+ platforms and organisations')).toBe(path === '/erasmus'); // footer
    expect(html.length).toBeGreaterThan(1000);
  });

  it('shows the guide title for /guide/visa', () => {
    const html = render('/guide/visa', '/guide/:slug', <Guide />);
    expect(html.toLowerCase()).toContain('visa');
  });

  it('shows Baltee Records on the home page, with its image and download', () => {
    const html = render('/', '/', <Home />);
    expect(html).toContain('src="/baltee-records.webp"');
    expect(existsSync('public/baltee-records.webp')).toBe(true);
    expect(html).toContain(`href="${LINKS.balteeRecordsDownload}"`);
  });

  it('lists IP Paris on the apply-directly page and links it from the home page', () => {
    expect(render('/apply-direct', '/apply-direct', <ApplyDirect />)).toContain('Institut Polytechnique de Paris');
    expect(render('/', '/', <Home />)).toContain('href="/apply-direct"');
  });

  it('shows a home page tile for the under-€1,000 fee guide', () => {
    const html = render('/', '/', <Home />);
    // The footer lists every guide too, so check the tile's own text.
    expect(html).toMatch(/href="\/guide\/low-fees"[^>]*>(?:(?!<\/a>).)*fees are still €255/s);
  });

  it('shows KaamDhoondo on the home page, with its image and link', () => {
    const html = render('/', '/', <Home />);
    expect(html).toContain('src="/kaamdhoondo.webp"');
    expect(existsSync('public/kaamdhoondo.webp')).toBe(true);
    expect(html).toContain('Open KaamDhoondo');
  });

  it('hides a scholarship the day after its deadline', () => {
    const s = { deadlineDate: '2026-12-15' };
    expect(stillOpen(s, '2026-12-14')).toBe(true);
    expect(stillOpen(s, '2026-12-15')).toBe(true); // last day
    expect(stillOpen(s, '2026-12-16')).toBe(false);
    expect(stillOpen({ deadline: 'Usually winter' }, '2030-01-01')).toBe(true); // no date: always shown
  });

  it('keeps search filters from the URL', () => {
    const html = render('/scholarships?q=eiffel', '/scholarships', <Scholarships />);
    expect(html).toContain('value="eiffel"');
  });
});
