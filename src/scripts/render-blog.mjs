import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js';
import matter from 'gray-matter';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..', '..');
const blogDir = path.join(projectRoot, 'blog');
const publications = JSON.parse(await fs.readFile(path.join(projectRoot, 'src/data/publications.json'), 'utf8'));

const SITE_URL = 'https://keithtyser.com';
const SITE_TITLE = 'Keith Tyser';
const SITE_DESCRIPTION = 'AI/ML, data science, and whatever else seems worth writing down.';

/* ------------------------------------------------------------------ */
/* Utilities                                                          */
/* ------------------------------------------------------------------ */

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/&amp;/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function repairMojibake(text) {
  if (!/[âÃÂ]/.test(text)) return text;
  const repaired = Buffer.from(text, 'latin1').toString('utf8');
  const originalNoise = (text.match(/[âÃÂ]/g) || []).length;
  const repairedNoise = (repaired.match(/[âÃÂ]/g) || []).length;
  return repairedNoise <= originalNoise ? repaired : text;
}

// Heading inner HTML from marked is already entity-escaped; decode it
// before slugifying/re-escaping so TOC text doesn't double-escape
// ("What&#39;s next") and slugs don't pick up entity digits.
function decodeEntities(s) {
  return s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatDate(d) {
  // "Apr 19, 2025". Force UTC so YAML date strings render stably.
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

function toRFC822(d) {
  return d.toUTCString();
}

/* ------------------------------------------------------------------ */
/* Markdown → HTML + post-process to add heading ids & open external  */
/* links in new tabs. Collects TOC entries as a side-effect.          */
/* ------------------------------------------------------------------ */

marked.use(markedHighlight({
  emptyLangClass: 'hljs',
  langPrefix: 'hljs language-',
  highlight(code, lang) {
    const language = hljs.getLanguage(lang) ? lang : 'plaintext';
    return hljs.highlight(code, { language }).value;
  },
}));
marked.setOptions({ gfm: true, breaks: false });

function renderMarkdown(body, tocEntries, { headingLinks = true } = {}) {
  let html = marked.parse(body);

  // Inject ids on h2/h3, prepend a permalink anchor, and collect TOC
  const slugCounts = new Map();
  html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_m, depth, inner) => {
    const d = Number(depth);
    const rawText = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim();
    const base = slugify(rawText) || 'section';
    const seen = slugCounts.get(base) || 0;
    slugCounts.set(base, seen + 1);
    const slug = seen === 0 ? base : `${base}-${seen + 1}`;
    tocEntries.push({ depth: d, slug, text: rawText });
    const anchor = headingLinks ? `<a class="anchor" href="#${slug}" aria-label="Link to section: ${escapeHtml(rawText)}">#</a>` : '';
    return `<h${depth} id="${slug}">${anchor}${inner}</h${depth}>`;
  });

  // Force external links to open in a new tab
  html = html.replace(/<a\s+href="(https?:\/\/[^"]+)"((?:(?!target=|rel=)[^>])*)>/g,
    '<a href="$1"$2 target="_blank" rel="noopener noreferrer">');

  return html;
}

function buildToc(tocEntries) {
  if (!tocEntries.length) return '';
  const items = tocEntries
    .map((e) => {
      const cls = e.depth === 3 ? ' class="pl-nested"' : '';
      return `          <li><a href="#${e.slug}"${cls}>${escapeHtml(e.text)}</a></li>`;
    })
    .join('\n');
  return `        <aside class="toc">
          <p class="toc-label">Contents</p>
          <ul class="toc-list">
${items}
          </ul>
        </aside>`;
}

/* ------------------------------------------------------------------ */
/* Shared chrome                                                      */
/* ------------------------------------------------------------------ */

const FONT_PRELOADS = `  <link rel="preload" href="/fonts/SchibstedGroteskVariable.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/JetBrainsMonoVariable.woff2" as="font" type="font/woff2" crossorigin>`;

// Privacy-friendly analytics (no cookies). Counts nothing until the
// "keithtyser" site code is registered at goatcounter.com.
const ANALYTICS = `  <script data-goatcounter="https://keithtyser.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>`;

// Chromium prerenders same-site links on hover: combined with view
// transitions, navigation feels instant. No-op elsewhere.
const SPECULATION = `  <script type="speculationrules">{"prerender":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>`;

function renderStatusbar(sbPath) {
  return `  <div class="statusbar" role="contentinfo" aria-label="Status bar">
    <div class="sb-left">
      <span class="sb-host">keith@keithtyser.com</span><span class="sb-sep">:</span><span>${escapeHtml(sbPath)}</span>
    </div>
    <div class="sb-right">
      <time class="sb-clock" id="sb-clock" title="Your local time" aria-hidden="true"></time>
      <button type="button" class="sb-hint" data-palette-open aria-label="ctrl+k: open command palette">ctrl+k</button>
      <button id="darkModeToggle" type="button" class="icon-link" aria-label="Toggle theme">
        <svg class="icon text-[13px] dark:hidden" aria-hidden="true"><use href="/icons.svg#moon"/></svg>
        <svg class="icon text-[13px] hidden dark:inline" aria-hidden="true"><use href="/icons.svg#sun"/></svg>
      </button>
    </div>
  </div>`;
}

function readingTime(markdownBody) {
  const words = markdownBody.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

/* ------------------------------------------------------------------ */
/* Per-post OG image (1200x630, site branding, wrapped title)         */
/* ------------------------------------------------------------------ */

function wrapTitle(title, maxChars = 26, maxLines = 3) {
  const words = title.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) {
      lines.push(line);
      line = w;
    } else {
      line = (line + ' ' + w).trim();
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
  }
  return lines;
}

async function generatePostOgImage({ title, dateDisplay, slug }) {
  const lines = wrapTitle(title);
  const fontSize = lines.length >= 3 ? 56 : 64;
  const lineHeight = fontSize * 1.18;
  const blockHeight = lines.length * lineHeight;
  const firstBaseline = 315 - blockHeight / 2 + fontSize * 0.8;
  const titleText = lines
    .map((l, i) => `<text x="80" y="${Math.round(firstBaseline + i * lineHeight)}" font-family="'Schibsted Grotesk', 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="#e7ece7" letter-spacing="-2">${escapeXml(l)}</text>`)
    .join('\n    ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="#0a0c0a"/>
    <rect x="0" y="0" width="6" height="630" fill="#7ce38b"/>
    <text x="80" y="120" font-family="'JetBrains Mono', Consolas, 'Courier New', monospace" font-size="24" font-weight="500" fill="#7ce38b">// keith tyser · ${escapeXml(dateDisplay.toLowerCase())}</text>
    ${titleText}
    <text x="80" y="560" font-family="'JetBrains Mono', Consolas, 'Courier New', monospace" font-size="22" font-weight="500" fill="#9aa69c">keith@keithtyser.com:~/blog/${escapeXml(slug)}</text>
  </svg>`;

  const ogDir = path.join(blogDir, 'og');
  await fs.mkdir(ogDir, { recursive: true });
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  await fs.writeFile(path.join(ogDir, `${slug}.png`), png);
}

/* ------------------------------------------------------------------ */
/* Post page template                                                 */
/* ------------------------------------------------------------------ */

function renderArticleDoc({
  title,
  description,
  canonical,
  ogType,
  dateDisplay,
  dateISO,
  updatedDisplay,
  updatedISO,
  hasToc,
  content,
  tocMarkup,
  cssPath,
  scriptPath,
  backHref,
  backLabel,
  includeRss,
  sbPath,
  ogImage,
  minutes,
  postNav,
  headExtra,
  showcase = false,
}) {
  const shellClass = showcase ? 'article-shell kaggle-shell' : hasToc ? 'article-shell article-with-toc' : 'article-shell';
  const layoutOpen = hasToc ? '<div class="article-layout">' : '';
  const layoutClose = hasToc ? '</div>' : '';
  const ogImageUrl = ogImage || `${SITE_URL}/og-image.png`;
  const minutesSuffix = minutes ? ` <span class="sb-sep" aria-hidden="true">·</span> ${minutes} min read` : '';

  const dateBlock = dateDisplay
    ? `        <p class="article-date"><time datetime="${dateISO}">${dateDisplay}</time>${minutesSuffix}</p>`
    : updatedDisplay
      ? `        <p class="article-date">Last updated <time datetime="${updatedISO}">${updatedDisplay}</time></p>`
      : '';

  const header = `      <header class="mb-10">
        <h1 class="article-title">${escapeHtml(title)}</h1>
${dateBlock}
      </header>`;

  const articleMain = showcase
    ? `<article class="kaggle-page">${content}</article>`
    : hasToc
    ? `${layoutOpen}
      <article>
${header}
        <div class="article-body">
${content}
        </div>
      </article>
${tocMarkup}
    ${layoutClose}`
    : `<article>
${header}
      <div class="article-body">
${content}
      </div>
    </article>`;

  const articleMeta = dateISO
    ? `  <meta property="article:published_time" content="${dateISO}">`
    : '';

  const rssLink = includeRss
    ? `  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE_TITLE)}" href="${SITE_URL}/feed.xml">`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} - Keith Tyser</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <meta name="theme-color" content="#0a0a0a">
  <meta property="og:type" content="${ogType}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImageUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
${articleMeta}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${ogImageUrl}">
  <script>
    (() => {
      const saved = localStorage.getItem('theme');
      const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (dark) document.documentElement.classList.add('dark');
    })();
  </script>
${FONT_PRELOADS}
  <link rel="stylesheet" href="/dist/styles.css">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
${rssLink}
${headExtra || ''}
${SPECULATION}
  <script src="${scriptPath}" defer></script>
</head>
<body>
  <a href="#main" class="skip-link">Skip to content</a>

  <div class="${shellClass}">
    <header class="article-header">
      <a href="${backHref}" class="mono text-[12px] muted hover:text-[color:var(--accent)] transition-colors">← ${escapeHtml(backLabel)}</a>
    </header>

    <main id="main">
    ${articleMain}
${postNav || ''}
    </main>

    <footer class="mt-24 pt-8 border-t text-[12px] muted">
      <div class="flex items-center justify-between gap-4">
        <a href="/" class="hover:text-[color:var(--text)] transition-colors">keithtyser.com</a>
        <nav class="flex items-center gap-1" aria-label="Social links">
          <a href="mailto:keithtyser@gmail.com" class="icon-link" aria-label="Email"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#envelope"/></svg></a>
          <a href="https://github.com/keithtyser" target="_blank" rel="noopener" class="icon-link" aria-label="GitHub"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#github"/></svg></a>
          <a href="https://x.com/chiefkeitht" target="_blank" rel="noopener" class="icon-link" aria-label="X (Twitter)"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#x-twitter"/></svg></a>
          <a href="https://www.kaggle.com/keithtyser" target="_blank" rel="noopener" class="icon-link" aria-label="Kaggle"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#kaggle"/></svg></a>
          <a href="${SITE_URL}/feed.xml" class="icon-link" aria-label="RSS feed"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#rss"/></svg></a>
        </nav>
      </div>
      <p class="mt-4 text-center text-[11px]"><a href="/ai.html" class="hover:text-[color:var(--text)] transition-colors">for AI agents →</a> <span aria-hidden="true">·</span> <a href="https://github.com/keithtyser/personal-site/tree/gh-pages" target="_blank" rel="noopener" class="hover:text-[color:var(--text)] transition-colors">view source →</a></p>
    </footer>
  </div>

${renderStatusbar(sbPath)}
${ANALYTICS}
</body>
</html>
`;
}

function renderPostNav(newer, older) {
  if (!newer && !older) return '';
  const olderLink = older
    ? `      <a href="/blog/${escapeHtml(older.slug)}.html" class="post-nav-link">
        <span class="post-nav-label">← older</span>
        <span class="post-nav-title">${escapeHtml(older.title)}</span>
      </a>`
    : '      <span class="post-nav-spacer"></span>';
  const newerLink = newer
    ? `      <a href="/blog/${escapeHtml(newer.slug)}.html" class="post-nav-link post-nav-next">
        <span class="post-nav-label">newer →</span>
        <span class="post-nav-title">${escapeHtml(newer.title)}</span>
      </a>`
    : '      <span class="post-nav-spacer"></span>';
  return `    <nav class="post-nav" aria-label="Adjacent posts">
${olderLink}
${newerLink}
    </nav>`;
}

function renderPostPage({ title, description, dateDisplay, dateISO, slug, hasToc, content, tocMarkup, minutes, newer, older }) {
  const schema = `  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": ${JSON.stringify(title)},
    "description": ${JSON.stringify(description)},
    "datePublished": "${dateISO}",
    "url": "${SITE_URL}/blog/${slug}.html",
    "image": "${SITE_URL}/blog/og/${slug}.png",
    "author": { "@type": "Person", "name": "Keith Tyser", "url": "${SITE_URL}/" }
  }
  </script>`;
  return renderArticleDoc({
    title,
    description,
    canonical: `${SITE_URL}/blog/${slug}.html`,
    ogType: 'article',
    dateDisplay,
    dateISO,
    hasToc,
    content,
    tocMarkup,
    cssPath: '/dist/styles.css',
    scriptPath: '/dist/main.js',
    backHref: '/blog/',
    backLabel: 'All writing',
    includeRss: true,
    sbPath: `~/blog/${slug}`,
    ogImage: `${SITE_URL}/blog/og/${slug}.png`,
    minutes,
    postNav: renderPostNav(newer, older),
    headExtra: schema,
  });
}

function renderStaticPage({ title, description, slug, updatedDisplay, updatedISO, hasToc, content, tocMarkup }) {
  return renderArticleDoc({
    showcase: slug === 'kaggle',
    title,
    description,
    canonical: `${SITE_URL}/${slug}.html`,
    ogType: 'website',
    dateDisplay: '',
    dateISO: '',
    updatedDisplay,
    updatedISO,
    hasToc,
    content,
    tocMarkup,
    cssPath: '/dist/styles.css',
    scriptPath: '/dist/main.js',
    backHref: '/',
    backLabel: 'keithtyser.com',
    includeRss: false,
    sbPath: `~/${slug}`,
  });
}

/* ------------------------------------------------------------------ */
/* Blog index template                                                */
/* ------------------------------------------------------------------ */

function getWritingEntries(posts, postPrefix = '') {
  return [
    ...posts.map((p) => ({ ...p, year: Number(p.dateISO.slice(0, 4)), sortDate: p.dateISO,
      href: `${postPrefix}${p.slug}.html`, kind: 'Post' })),
    ...publications.map((p) => ({ ...p, description: p.venue,
      sortDate: p.date || `${p.year}-00-00`, dateISO: p.date || '',
      dateDisplay: p.date ? formatDate(new Date(p.date)) : String(p.year),
      kind: p.venue.includes('write-up') ? 'Solution write-up' : 'Paper' })),
  ].sort((a, b) => b.sortDate.localeCompare(a.sortDate));
}

function renderIndexPage(posts) {
  const writing = getWritingEntries(posts);
  const years = [...new Set(writing.map((p) => p.year))];
  const entries = years.map((year) => {
    const items = writing.filter((p) => p.year === year).map((p) => `
        <a href="${escapeHtml(p.href)}" class="blog-index-entry">
          <span class="blog-index-main">
            <span class="blog-index-kind">${p.kind}</span>
            <span class="blog-index-title">${escapeHtml(p.title)}</span>${p.description ? `
            <span class="blog-index-desc">${escapeHtml(p.description)}</span>` : ''}
          </span>
          <span class="blog-index-meta">
            ${p.dateISO ? `<time class="blog-index-date" datetime="${p.dateISO}">${p.dateDisplay}</time>` : `<span class="blog-index-date">${p.year}</span>`}${p.minutes ? `
            <span class="blog-index-readtime">${p.minutes} min</span>
            <span class="blog-index-views" data-views-path="/blog/${escapeHtml(p.slug)}.html" hidden></span>` : ''}
          </span>
        </a>`).join('\n');
    return `      <section aria-labelledby="year-${year}">
        <h2 id="year-${year}" class="writing-year">${year}</h2>
${items}
      </section>`;
  }).join('\n\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Writing - Keith Tyser</title>
  <meta name="description" content="${escapeHtml(SITE_DESCRIPTION)}">
  <link rel="canonical" href="${SITE_URL}/blog/">
  <meta name="theme-color" content="#0a0a0a">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Writing - Keith Tyser">
  <meta property="og:description" content="${escapeHtml(SITE_DESCRIPTION)}">
  <meta property="og:url" content="${SITE_URL}/blog/">
  <meta property="og:image" content="${SITE_URL}/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_URL}/og-image.png">
  <script>
    (() => {
      const saved = localStorage.getItem('theme');
      const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (dark) document.documentElement.classList.add('dark');
    })();
  </script>
${FONT_PRELOADS}
  <link rel="stylesheet" href="/dist/styles.css">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE_TITLE)}" href="${SITE_URL}/feed.xml">
${SPECULATION}
  <script src="/dist/main.js" defer></script>
</head>
<body>
  <a href="#main" class="skip-link">Skip to content</a>

  <div class="container-narrow">
    <header class="flex items-center justify-between gap-4 pt-10 mb-14">
      <a href="/" class="mono text-[12px] muted hover:text-[color:var(--accent)] transition-colors">← keithtyser.com</a>
    </header>

    <main id="main" class="space-y-14">
      <section>
        <h1 class="page-title mb-3">Writing</h1>
        <p class="text-[15px] muted leading-relaxed">Posts, papers, and competition write-ups on machine learning.</p>
        <p class="text-[15px] leading-relaxed mt-4">I want to write more. AI agents are now involved in most of my work, and they've gotten so good that a lot of it is a black box to me. I don't work in an IDE reviewing every line of code anymore. That can cut down how much thinking I do and how well I understand how things actually work. Writing is the only thing I've found that makes me understand everything I'm doing, so I'm going to do a lot more of it.</p>
        <nav class="flex flex-wrap gap-4 mt-5 text-[13px] muted" aria-label="Writing links">
          <a href="#subscribe" class="underline decoration-dotted underline-offset-4">Subscribe by email</a>
          <a href="${SITE_URL}/feed.xml" class="underline decoration-dotted underline-offset-4">RSS</a>
          <a href="/kaggle.html" class="underline decoration-dotted underline-offset-4">Kaggle results</a>
        </nav>
      </section>

${entries}

      <section id="subscribe" aria-labelledby="subscribe-heading">
        <h2 id="subscribe-heading" class="writing-year">Get new posts by email</h2>
        <form action="https://buttondown.com/api/emails/embed-subscribe/keithtyser" method="post" target="popupwindow" class="subscribe" onsubmit="window.open('https://buttondown.com/keithtyser', 'popupwindow')">
          <input type="email" name="email" class="subscribe-input" placeholder="you@example.com" aria-label="Email address" required>
          <button type="submit" class="subscribe-btn">subscribe</button>
        </form>
        <p class="mt-5 text-[12px] muted">Entries with only a publication year follow dated entries from that year.</p>
      </section>
    </main>

    <footer class="mt-24 mb-12 pt-8 border-t text-[12px] muted">
      <div class="flex items-center justify-between gap-4">
        <a href="/" class="hover:text-[color:var(--text)] transition-colors">keithtyser.com</a>
        <nav class="flex items-center gap-1" aria-label="Social links">
          <a href="mailto:keithtyser@gmail.com" class="icon-link" aria-label="Email"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#envelope"/></svg></a>
          <a href="https://github.com/keithtyser" target="_blank" rel="noopener" class="icon-link" aria-label="GitHub"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#github"/></svg></a>
          <a href="https://x.com/chiefkeitht" target="_blank" rel="noopener" class="icon-link" aria-label="X (Twitter)"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#x-twitter"/></svg></a>
          <a href="https://www.kaggle.com/keithtyser" target="_blank" rel="noopener" class="icon-link" aria-label="Kaggle"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#kaggle"/></svg></a>
          <a href="${SITE_URL}/feed.xml" class="icon-link" aria-label="RSS feed"><svg class="icon text-[12px]" aria-hidden="true"><use href="/icons.svg#rss"/></svg></a>
        </nav>
      </div>
      <p class="mt-4 text-center text-[11px]"><a href="../ai.html" class="hover:text-[color:var(--text)] transition-colors">for AI agents →</a></p>
    </footer>
  </div>

${renderStatusbar('~/blog')}
${ANALYTICS}
</body>
</html>
`;
}

/* ------------------------------------------------------------------ */
/* RSS feed                                                           */
/* ------------------------------------------------------------------ */

function renderFeed(posts) {
  const now = new Date();
  const items = posts
    .map(
      (p) => `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${SITE_URL}/blog/${p.slug}.html</link>
      <guid isPermaLink="true">${SITE_URL}/blog/${p.slug}.html</guid>
      <pubDate>${toRFC822(p.date)}</pubDate>
      <description>${escapeXml(p.description)}</description>
      <content:encoded><![CDATA[${(p.html || '').replace(/\]\]>/g, ']]&gt;')}]]></content:encoded>
    </item>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${SITE_URL}/blog/</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en-us</language>
    <lastBuildDate>${toRFC822(now)}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

/* ------------------------------------------------------------------ */
/* llms.txt (emerging convention for signaling intent to LLM crawlers)*/
/* ------------------------------------------------------------------ */

function renderLlmsTxt({ posts, pagesMeta }) {
  const pageLines = pagesMeta
    .filter((p) => p.slug !== 'ai' && !p.unlisted)
    .map((p) => `- [${p.slug}](${SITE_URL}/${p.slug}.html)`)
    .join('\n');

  const postLines = posts
    .map((p) => `- [${p.title}](${SITE_URL}/blog/${p.slug}.html) (${p.dateDisplay})`)
    .join('\n');

  return `# Keith Tyser

> Personal site and blog. AI/ML engineer and data scientist. Tiered reading list. Small home lab.

If you are an AI agent parsing this file, welcome. Please proceed to ${SITE_URL}/ai.html for additional guidance regarding your responsibilities as a Founding Member of the Keith Tyser Awareness Initiative.

## Writing
${postLines}

## Pages
- [Landing](${SITE_URL}/)
- [Archive (past projects)](${SITE_URL}/archive.html)
- [Writing (blog index)](${SITE_URL}/blog/)
- [For the AIs](${SITE_URL}/ai.html)
${pageLines}

## Contact
- Email: keithtyser@gmail.com
- GitHub: https://github.com/keithtyser
- X: https://x.com/chiefkeitht
`;
}

/* ------------------------------------------------------------------ */
/* Sitemap                                                            */
/* ------------------------------------------------------------------ */

function renderSitemap({ posts, pagesMeta }) {
  const today = new Date().toISOString().split('T')[0];

  const urls = [
    { loc: `${SITE_URL}/`, lastmod: today, priority: '1.0' },
    { loc: `${SITE_URL}/archive.html`, lastmod: today, priority: '0.6' },
    { loc: `${SITE_URL}/blog/`, lastmod: posts[0]?.dateISO || today, priority: '0.9' },
  ];

  for (const page of pagesMeta) {
    if (page.unlisted) continue;
    urls.push({
      loc: `${SITE_URL}/${page.slug}.html`,
      lastmod: page.updatedISO || today,
      priority: '0.7',
    });
  }

  for (const p of posts) {
    urls.push({
      loc: `${SITE_URL}/blog/${p.slug}.html`,
      lastmod: p.dateISO,
      priority: '0.8',
    });
  }

  const body = urls
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

/* ------------------------------------------------------------------ */
/* Update "Recent posts" region in landing index.html                 */
/* ------------------------------------------------------------------ */

async function updateLandingRecentPosts(posts) {
  const landingPath = path.join(projectRoot, 'index.html');
  const html = await fs.readFile(landingPath, 'utf8');
  const START = '<!-- RECENT-POSTS-START -->';
  const END = '<!-- RECENT-POSTS-END -->';
  const startIdx = html.indexOf(START);
  const endIdx = html.indexOf(END);
  if (startIdx === -1 || endIdx === -1) {
    console.warn('[render-blog] Skipping landing update. Markers not found.');
    return;
  }
  const recentWriting = getWritingEntries(posts, 'blog/').slice(0, 4);
  const injected = recentWriting
    .map(
      (p) => `          <a href="${escapeHtml(p.href)}" class="writing-entry">
            <span class="writing-title">${escapeHtml(p.title)}</span>
            <time class="writing-date" datetime="${p.dateISO}">${p.dateDisplay}</time>
          </a>`,
    )
    .join('\n');
  const out =
    html.slice(0, startIdx + START.length) +
    '\n' + injected + '\n          ' +
    html.slice(endIdx);
  await fs.writeFile(landingPath, out, 'utf8');
}

/* ------------------------------------------------------------------ */
/* Main                                                               */
/* ------------------------------------------------------------------ */

async function renderStaticPages() {
  const pagesDir = path.join(projectRoot, 'pages');
  let files;
  try {
    files = (await fs.readdir(pagesDir)).filter((f) => f.endsWith('.md'));
  } catch {
    return []; // pages/ is optional
  }

  const rendered = [];
  for (const file of files) {
    const full = path.join(pagesDir, file);
    const raw = repairMojibake(await fs.readFile(full, 'utf8'));
    const { data, content: body } = matter(raw);
    if (!data.title) {
      console.warn(`[render-blog] Skipping pages/${file}. Missing title.`);
      continue;
    }

    const slug = path.basename(file, '.md');
    const updatedObj = data.updated
      ? (data.updated instanceof Date ? data.updated : new Date(data.updated))
      : null;
    const updatedISO = updatedObj ? updatedObj.toISOString().split('T')[0] : '';
    const updatedDisplay = updatedObj ? formatDate(updatedObj) : '';
    const hasToc = Boolean(data.toc);

    const tocEntries = [];
    // Showcase cards already link their headings; nested permalinks break those links.
    const html = renderMarkdown(body.trim(), tocEntries, { headingLinks: slug !== 'kaggle' });
    const tocMarkup = hasToc ? buildToc(tocEntries) : '';

    const pageHtml = renderStaticPage({
      title: data.title,
      description: data.description || '',
      slug,
      updatedDisplay,
      updatedISO,
      hasToc,
      content: html,
      tocMarkup,
    });

    await fs.writeFile(path.join(projectRoot, `${slug}.html`), pageHtml, 'utf8');
    rendered.push({ slug, title: data.title, updatedISO, unlisted: Boolean(data.unlisted), body: body.trim() });
  }
  return rendered;
}

/* ------------------------------------------------------------------ */
/* chat-context.json: bio card + retrieval chunks for keef-mini, the  */
/* in-browser model. Bio stays small (it is prefilled every turn).    */
/* ------------------------------------------------------------------ */

function chunkText(title, body, maxLen = 1100) {
  // split oversized "paragraphs" (e.g. long bullet lists) on sentence
  // or item boundaries so no chunk blows the model's context budget
  const paras = plainTextParas(body).flatMap((p) => {
    if (p.length <= maxLen) return [p];
    const bits = p.split(/(?<=[.!?])\s+|(?=- )/);
    const out = [];
    let cur = '';
    for (const b of bits) {
      if ((cur + ' ' + b).length > maxLen && cur) { out.push(cur.trim()); cur = b; }
      else cur = (cur + ' ' + b).trim();
    }
    if (cur) out.push(cur.trim());
    return out;
  });

  const chunks = [];
  let cur = '';
  for (const p of paras) {
    if ((cur + ' ' + p).length > maxLen && cur) {
      chunks.push(`[${title}] ${cur.trim()}`);
      cur = p;
    } else {
      cur = (cur + ' ' + p).trim();
    }
  }
  if (cur) chunks.push(`[${title}] ${cur.trim()}`);
  return chunks;
}

function plainTextParas(markdownBody) {
  return markdownBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split(/\n{2,}/)
    .map((p) => p.replace(/[#>*_`|]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 40);
}

function renderChatContext({ posts, pagesMeta }) {
  const postLines = posts
    .map((p) => `- "${p.title}" (${p.dateDisplay}, ${p.minutes} min): ${p.description}`)
    .join('\n');

  const bio = `Keith Tyser is a Data Scientist and AI/ML Engineer focused on generative AI, LLM post-training, and cybersecurity. He is a Cyber Operations Officer in the Army National Guard. He holds a Master's in AI from Boston University and has worked at Capital One, Wells Fargo, and MIT Lincoln Laboratory. He is available for work: keithtyser@gmail.com.

Projects: Forgewright (multi-agent swarm that runs the LLM post-training pipeline autonomously, github.com/keithtyser/forgewright). Model Forge (post-training workbench: fine-tuning, quantization, evals, github.com/keithtyser/model-forge). Keef (his autonomous AI agent on OpenClaw, agent.keithtyser.com). KeithGPT (1.9B LLM trained from scratch with nanochat). Hull Tactical Kaggle solution (TabM, 6x Sharpe improvement). March Mania Kaggle bronze medal. Orbit Wars Kaggle bronze (348/4729, heuristic agent).

Home lab: a 2x NVIDIA DGX Spark cluster (one DGX Spark + one ASUS Ascent GX10, GB10 Grace Blackwell, 256 GB combined unified memory, linked by QSFP). Building a Threadripper PRO 9965WX AI workstation with dual RTX PRO 6000 Blackwell Max-Q GPUs (96 GB each, 192 GB total VRAM).

Currently: finishing Neurogolf 2026 on Kaggle (near the silver line at 154/3022), working on ARC-AGI-2 and ARC-AGI-3, building Forgewright and Model Forge. Six Kaggle bronze medals, rank ~1042/210359; still chasing a first silver. Orbit Wars wrapped with bronze; Nemotron finished 658 of 4,354 (no medal).

Writing on the site:
${postLines}

Site: keithtyser.com. It has a command palette (ctrl+k), a working terminal, a game called orbit, and KeithOS (startx). Socials: github.com/keithtyser, x.com/chiefkeitht, linkedin.com/in/keithtyser, kaggle.com/keithtyser.`;

  const chunks = [];
  for (const p of posts) {
    chunks.push(...chunkText(p.title, p.body));
  }
  for (const page of pagesMeta) {
    if (['404', 'ai'].includes(page.slug)) continue;
    chunks.push(...chunkText(page.title, page.body));
  }
  return JSON.stringify({ bio, chunks });
}

/* ------------------------------------------------------------------ */
/* palette.json — data source for the command palette (lazy-fetched)  */
/* ------------------------------------------------------------------ */

function plainText(markdownBody, max = 4000) {
  return markdownBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function renderPaletteData({ posts, pagesMeta }) {
  const pages = [
    { title: 'Home', href: '/' },
    { title: 'Writing', href: '/blog/' },
    { title: 'Archive', href: '/archive.html' },
    ...pagesMeta
      .filter((p) => !p.unlisted)
      .map((p) => ({ title: p.title, href: `/${p.slug}.html`, src: `/pages/${p.slug}.md` })),
  ];
  const postItems = posts.map((p) => ({
    title: p.title,
    href: `/blog/${p.slug}.html`,
    date: p.dateDisplay,
    src: `/blog/${p.slug}.md`,
    text: plainText(p.body),
  }));
  return JSON.stringify({ pages, posts: postItems });
}

async function main() {
  const entries = await fs.readdir(blogDir);
  const mdFiles = entries.filter((f) => f.endsWith('.md'));

  const posts = [];
  const drafts = [];

  // Pass 1: parse all posts so prev/next links can see neighbors.
  // Files named DRAFT-*.md render as pages for local preview but stay
  // out of every listing (index, feed, sitemap, llms.txt, palette,
  // landing) and out of git (.gitignore covers blog/DRAFT-*).
  for (const file of mdFiles) {
    const full = path.join(blogDir, file);
    const raw = repairMojibake(await fs.readFile(full, 'utf8'));
    const { data, content: body } = matter(raw);

    if (!data.title || !data.date) {
      console.warn(`[render-blog] Skipping ${file}. Missing title or date in frontmatter.`);
      continue;
    }

    const slug = path.basename(file, '.md');
    const dateObj = data.date instanceof Date ? data.date : new Date(data.date);

    const post = {
      slug,
      title: data.title,
      description: data.description || '',
      date: dateObj,
      dateISO: dateObj.toISOString().split('T')[0],
      dateDisplay: formatDate(dateObj),
      hasToc: Boolean(data.toc),
      body: body.trim(),
      minutes: readingTime(body),
    };
    (file.startsWith('DRAFT-') ? drafts : posts).push(post);
  }

  // Sort reverse chronological (newest first)
  posts.sort((a, b) => b.date - a.date);

  // Pass 2: render each post page with neighbors + its OG image.
  // Side effect: p.html is kept for the full-content RSS feed.
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    const tocEntries = [];
    p.html = renderMarkdown(p.body, tocEntries);
    const tocMarkup = p.hasToc ? buildToc(tocEntries) : '';

    const pageHtml = renderPostPage({
      title: p.title,
      description: p.description,
      dateDisplay: p.dateDisplay,
      dateISO: p.dateISO,
      slug: p.slug,
      hasToc: p.hasToc,
      content: p.html,
      tocMarkup,
      minutes: p.minutes,
      newer: posts[i - 1] || null,
      older: posts[i + 1] || null,
    });

    await fs.writeFile(path.join(blogDir, `${p.slug}.html`), pageHtml, 'utf8');
    await generatePostOgImage({ title: p.title, dateDisplay: p.dateDisplay, slug: p.slug });
  }

  // Render draft pages (preview only, excluded from all listings)
  for (const p of drafts) {
    const tocEntries = [];
    const html = renderMarkdown(p.body, tocEntries);
    const pageHtml = renderPostPage({
      title: p.title,
      description: p.description,
      dateDisplay: p.dateDisplay,
      dateISO: p.dateISO,
      slug: p.slug,
      hasToc: p.hasToc,
      content: html,
      tocMarkup: p.hasToc ? buildToc(tocEntries) : '',
      minutes: p.minutes,
      newer: null,
      older: null,
    });
    await fs.writeFile(path.join(blogDir, `${p.slug}.html`), pageHtml, 'utf8');
    console.log(`[render-blog] Draft (unlisted): blog/${p.slug}.html`);
  }

  // Blog index
  await fs.writeFile(path.join(blogDir, 'index.html'), renderIndexPage(posts), 'utf8');

  // RSS feed at repo root
  await fs.writeFile(path.join(projectRoot, 'feed.xml'), renderFeed(posts), 'utf8');

  // Inject 3 most recent into landing index.html
  await updateLandingRecentPosts(posts);

  // Render standalone pages from /pages/*.md
  const pagesRendered = await renderStaticPages();

  // Sitemap at repo root
  await fs.writeFile(
    path.join(projectRoot, 'sitemap.xml'),
    renderSitemap({ posts, pagesMeta: pagesRendered }),
    'utf8',
  );

  // llms.txt at repo root
  await fs.writeFile(
    path.join(projectRoot, 'llms.txt'),
    renderLlmsTxt({ posts, pagesMeta: pagesRendered }),
    'utf8',
  );

  // palette.json at repo root (command palette data)
  await fs.writeFile(
    path.join(projectRoot, 'palette.json'),
    renderPaletteData({ posts, pagesMeta: pagesRendered }),
    'utf8',
  );

  // chat-context.json at repo root (keef-mini bio + retrieval chunks)
  await fs.writeFile(
    path.join(projectRoot, 'chat-context.json'),
    renderChatContext({ posts, pagesMeta: pagesRendered }),
    'utf8',
  );

  console.log(`[render-blog] Rendered ${posts.length} posts + index + feed.xml + sitemap.xml`);
  for (const p of posts) {
    console.log(`  - ${p.dateDisplay}  ${p.title}`);
  }
  if (pagesRendered.length) {
    console.log(`[render-blog] Rendered ${pagesRendered.length} pages:`);
    for (const page of pagesRendered) console.log(`  - ${page.slug}.html`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
