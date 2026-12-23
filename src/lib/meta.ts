import type { Product } from './products';

export const SITE_NAME = 'Gummy';
export const SITE_LINE =
  'Five small tools for working with AI coding agents. Each does one job, and its page says what it does today.';

const id = (site: URL, name: string) => new URL(`/#${name}`, site).href;

/** Structured data every indexable page carries (ADR-017). */
export const siteGraph = (site: URL) => [
  {
    '@type': 'Organization',
    '@id': id(site, 'organization'),
    name: SITE_NAME,
    url: new URL('/', site).href,
    logo: new URL('/apple-touch-icon.png', site).href,
  },
  {
    '@type': 'WebSite',
    '@id': id(site, 'website'),
    name: SITE_NAME,
    url: new URL('/', site).href,
    description: SITE_LINE,
    inLanguage: 'en',
    publisher: { '@id': id(site, 'organization') },
  },
];

/** A tool. SoftwareSourceCode, because Google's SoftwareApplication result demands ratings we do not have. */
export function productNode(site: URL, p: Product) {
  return {
    '@type': 'SoftwareSourceCode',
    '@id': new URL(`/${p.slug}/#tool`, site).href,
    name: p.name,
    url: new URL(`/${p.slug}/`, site).href,
    description: p.summary,
    creativeWorkStatus: p.status,
    // A private repository is never named (check-links enforces it for links too).
    ...(p.repoPublic ? { codeRepository: p.repo } : {}),
    author: { '@id': id(site, 'organization') },
  };
}

export const breadcrumbs = (site: URL, ...trail: [name: string, path: string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: ([['Gummy', '/'], ...trail] as [string, string][]).map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: new URL(path, site).href,
  })),
});

const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

/** A visitor can install it today: it is released and its repository is public. */
export const installable = (p: Product) => p.stage === 'released' && p.repoPublic;

export const installSummary = (p: Product) =>
  installable(p)
    ? `Install ${p.name}: what it needs, the steps and the commands. Runs on: ${sentence(p.where)}`
    : `Install status of ${p.name}: ${sentence(p.status)} ${sentence(p.where)}`;

export const changelogSummary = (p: Product) =>
  `What changed in recent releases of ${p.name}: new features, fixes and breaking changes. Current version: ${sentence(p.status)}`;

/** Every indexable page: path and link text. check-site compares this with the built pages. */
export const pages = (products: Product[]) => [
  { path: '/', name: 'Home' },
  { path: '/why-gummy/', name: 'Why Gummy: how the tools fit together' },
  { path: '/about/', name: 'About: who makes the tools, contact and licenses' },
  { path: '/privacy/', name: 'Privacy' },
  { path: '/accessibility/', name: 'Accessibility' },
  ...products.flatMap((p) => [
    { path: `/${p.slug}/`, name: p.name },
    { path: `/${p.slug}/install/`, name: `Install ${p.name}` },
    ...(p.changelogPage ? [{ path: `/${p.slug}/changelog/`, name: `${p.name} changelog` }] : []),
  ]),
];
