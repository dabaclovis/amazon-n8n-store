// Netlify build step: turns site/posts.json into crawlable pages.
// Writes site/story/<slug>/index.html for every post, plus sitemap.xml and feed.xml.
// Runs on every deploy, so each n8n commit to posts.json regenerates everything.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { marked } from 'marked';

const SITE = 'Newsroos';
const ORIGIN = 'https://newsroos.brotherfall.com';
const DIR = new URL('./site/', import.meta.url).pathname;
const CATS = ['World', 'US', 'Politics', 'Business', 'Tech', 'Science', 'Health', 'Sports', 'Entertainment'];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '#';
const safeImg = u => /^https:\/\//i.test(u || '') ? u : '';
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };
const iso = d => { const t = new Date(d); return isNaN(t) ? new Date().toISOString() : t.toISOString(); };
const day = d => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
const slugOk = s => /^[a-z0-9][a-z0-9-]{0,200}$/.test(s || '');

// Post bodies come from an AI model fed by news headlines: never pass raw HTML through
marked.use({ renderer: { html: t => esc(typeof t === 'string' ? t : t.text) } });

const template = readFileSync(DIR + 'index.html', 'utf8');
if (!template.includes('<!--seo-->') || !template.includes('<main id="main" class="wrap">')) throw new Error('index.html is missing the build markers');

let posts = [];
try { posts = JSON.parse(readFileSync(DIR + 'posts.json', 'utf8')); } catch (e) { console.warn('posts.json unreadable, building with no stories:', e.message); }
posts = (Array.isArray(posts) ? posts : [])
  .filter(p => slugOk(p.slug) && !p.sample)
  .map(p => ({ ...p, cat: CATS.includes(p.category) ? p.category : 'World' }))
  .sort((a, b) => new Date(b.date) - new Date(a.date));

const meta = p => `<div class="meta"><span>${esc(day(p.date))}</span><span>${esc(p.readMinutes || 1)} min read</span><span>${esc(p.sourceName || '')}</span></div>`;
const TINT = { World: '#1f5f8b', US: '#2b3a67', Politics: '#d4111e', Business: '#0f7b5f', Tech: '#5b3fc4', Science: '#0b7a8a', Health: '#c2410c', Sports: '#1d7f2a', Entertainment: '#b0237a' };
const pic = (p, lazy = true) => safeImg(p.image) ? `<img src="${esc(safeImg(p.image))}" alt="${esc(p.imageAlt || p.title)}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} referrerpolicy="no-referrer">` : `<span class="tile" style="background:${TINT[p.cat]}">${esc(p.cat)}</span>`;
const item = p => `<div class="item"><a class="thumb" href="/story/${esc(p.slug)}/" tabindex="-1" aria-hidden="true">${pic(p)}</a><div><p class="kicker">${esc(p.cat)}</p><h3><a href="/story/${esc(p.slug)}/">${esc(p.title)}</a></h3><p>${esc(p.excerpt)}</p>${meta(p)}</div></div>`;

function article(p) {
  const more = posts.filter(x => x.cat === p.cat && x !== p).slice(0, 3);
  return `<article><a class="back" href="/#${p.cat.toLowerCase()}">← ${esc(p.cat)}</a>
      <p class="kicker">${esc(p.cat)}</p><h1>${esc(p.title)}</h1><p class="dek">${esc(p.excerpt)}</p>${meta(p)}
      <div class="tags">${(p.tags || []).map(t => `<span>${esc(t)}</span>`).join('')}</div>
      ${safeImg(p.image) ? `<figure class="hero">${pic(p, false)}<figcaption class="credit">${p.imageCredit ? 'Image: <a href="' + esc(safeUrl(p.imagePage)) + '" target="_blank" rel="noopener">' + esc(p.imageCredit) + '</a>' : ''}</figcaption></figure>` : ''}
      <div class="body">${marked.parse(String(p.body || ''))}</div>
      <div class="src">Trending story: <a href="${esc(safeUrl(p.sourceUrl))}" rel="noopener" target="_blank">${esc(p.sourceTitle)}</a> · ${esc(p.sourceName)}${(p.sources || []).length ? `<br><b>Sources</b><ol>${p.sources.map(s => `<li><a href="${esc(safeUrl(s.url))}" rel="noopener nofollow" target="_blank">${esc(s.title || s.url)}</a></li>`).join('')}</ol>` : ''}</div>
      <p class="disclosure">${p.reviewed ? 'Drafted with AI from the sources above and checked by an editor before publishing.' : 'Drafted with AI from trending news. It may contain errors.'} <a href="/about.html">How we work</a> · <a href="/contact.html">Report an error</a></p>
      ${more.length ? `<div class="more"><div class="sechead"><h2>More in ${esc(p.cat)}</h2></div>${more.map(item).join('')}</div>` : ''}</article>`;
}

function head(p, url) {
  const title = `${clip(p.title, 70)} · ${SITE}`;
  const desc = clip(p.excerpt || p.title, 160);
  const img = safeImg(p.image) || `${ORIGIN}/og-image.png`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle',
    headline: clip(p.title, 110), description: desc, image: [img],
    datePublished: iso(p.date), dateModified: iso(p.date),
    articleSection: p.cat, keywords: (p.tags || []).join(', '),
    mainEntityOfPage: url,
    author: { '@type': 'Organization', name: SITE, url: ORIGIN + '/about.html' },
    publisher: { '@type': 'Organization', name: SITE, logo: { '@type': 'ImageObject', url: `${ORIGIN}/icon-512.png` } }
  };
  return `<!--seo-->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${SITE}">
<meta property="og:title" content="${esc(clip(p.title, 90))}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="article:published_time" content="${iso(p.date)}">
<meta property="article:section" content="${esc(p.cat)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<!--/seo-->`;
}

// Story pages
rmSync(DIR + 'story', { recursive: true, force: true });
for (const p of posts) {
  const url = `${ORIGIN}/story/${p.slug}/`;
  const html = template
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, () => head(p, url))
    .replace('<body>', `<body data-slug="${esc(p.slug)}">`)
    .replace(/<main id="main" class="wrap">[\s\S]*?<\/main>/, () => `<main id="main" class="wrap">${article(p)}</main>`);
  mkdirSync(`${DIR}story/${p.slug}`, { recursive: true });
  writeFileSync(`${DIR}story/${p.slug}/index.html`, html);
}

// sitemap.xml
const newest = posts[0] ? iso(posts[0].date) : new Date().toISOString();
const urls = [
  { loc: `${ORIGIN}/`, lastmod: newest },
  ...posts.map(p => ({ loc: `${ORIGIN}/story/${p.slug}/`, lastmod: iso(p.date) })),
  ...['about', 'contact', 'privacy'].map(n => ({ loc: `${ORIGIN}/${n}.html` }))
];
writeFileSync(DIR + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);

// feed.xml (RSS 2.0)
writeFileSync(DIR + 'feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${SITE}</title>
  <link>${ORIGIN}/</link>
  <description>Today's trending news, explained.</description>
  <language>en</language>
  <atom:link href="${ORIGIN}/feed.xml" rel="self" type="application/rss+xml"/>
  <lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>
${posts.slice(0, 30).map(p => `  <item>
    <title>${esc(p.title)}</title>
    <link>${ORIGIN}/story/${p.slug}/</link>
    <guid isPermaLink="true">${ORIGIN}/story/${p.slug}/</guid>
    <pubDate>${new Date(iso(p.date)).toUTCString()}</pubDate>
    <category>${esc(p.cat)}</category>
    <description>${esc(p.excerpt)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`);

console.log(`Built ${posts.length} story pages, sitemap.xml (${urls.length} URLs) and feed.xml`);
