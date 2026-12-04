// Website Speed Check — uses the free Google PageSpeed Insights API.
// Optional: paste a free API key from Google Cloud (PageSpeed Insights API) to avoid rate limits.
const API_KEY = 'AIzaSyAgccdPwWgz2QExpNJm1KFzFwVqlRsTNGA';

const $ = id => document.getElementById(id);
document.getElementById('year').textContent = new Date().getFullYear();

const form = $('sc-form'), input = $('sc-url'), btn = $('sc-btn');
const errBox = $('sc-error'), loading = $('sc-loading'), results = $('sc-results'), stepEl = $('sc-step');
let data = {};          // { mobile: lighthouseResult, desktop: lighthouseResult }
let current = 'mobile';

// The numbers people care about, explained simply
const METRICS = [
  { id: 'largest-contentful-paint', name: 'Main content appears', help: 'Time until the biggest image or text block is visible (LCP).' },
  { id: 'first-contentful-paint', name: 'First content appears', help: 'Time until the visitor sees anything at all (FCP).' },
  { id: 'cumulative-layout-shift', name: 'Layout stability', help: 'How much the page jumps while loading (CLS). Lower is better.' },
  { id: 'total-blocking-time', name: 'Page frozen time', help: 'How long the page ignores taps and clicks while loading (TBT).' },
  { id: 'speed-index', name: 'Visual load speed', help: 'How quickly the page fills in on screen (Speed Index).' },
];

// Plain-language versions of Google's technical findings
const PLAIN = {
  'uses-optimized-images': ['Images are larger than they need to be', 'Compress your images before uploading (e.g. TinyPNG).'],
  'modern-image-formats': ['Images use old, heavy formats', 'Save photos as WebP or AVIF instead of PNG/JPG.'],
  'uses-responsive-images': ['Phones download desktop-sized images', 'Upload smaller versions or let your theme serve responsive images.'],
  'offscreen-images': ['Images below the fold load straight away', 'Turn on lazy loading so they load only when scrolled to.'],
  'unused-javascript': ['Unused JavaScript is slowing the page', 'Remove apps, plugins or scripts you no longer use.'],
  'unused-css-rules': ['Unused CSS is being downloaded', 'Remove unused theme styles or plugins that add CSS to every page.'],
  'render-blocking-resources': ['Files are blocking the page from showing', 'Defer non-essential scripts and styles so content shows first.'],
  'unminified-javascript': ['JavaScript files are not minified', 'Enable minification in your theme, plugin or build settings.'],
  'unminified-css': ['CSS files are not minified', 'Enable CSS minification in your theme or caching plugin.'],
  'server-response-time': ['The server is slow to respond', 'Use page caching or a faster hosting plan.'],
  'uses-text-compression': ['Files are sent without compression', 'Ask your host to enable Gzip or Brotli compression.'],
  'efficient-animated-content': ['GIF animations are heavy', 'Replace GIFs with short MP4/WebM videos.'],
  'redirects': ['The page redirects before loading', 'Link straight to the final URL to avoid extra redirects.'],
  'uses-rel-preconnect': ['Connections to other sites start late', 'Preconnect to important third-party domains such as fonts or CDNs.'],
  'prioritize-lcp-image': ['The main image loads too late', 'Preload the hero image so it appears first.'],
  'third-party-summary': ['Third-party scripts slow the page', 'Review chat widgets, trackers and embeds; keep only what you need.'],
  'total-byte-weight': ['The page is very heavy to download', 'Reduce image sizes, videos and scripts on this page.'],
  'dom-size': ['The page has too many elements', 'Simplify long pages and remove hidden or duplicate sections.'],
  'bootup-time': ['JavaScript takes long to run', 'Remove heavy scripts or load them only where needed.'],
  'mainthread-work-breakdown': ['The browser is overworked loading the page', 'Cut down scripts, animations and large page builders.'],
  'font-display': ['Text is invisible while fonts load', 'Use font-display: swap so text shows immediately.'],
  'layout-shift-elements': ['Elements jump around while loading', 'Set width and height on images, ads and embeds.'],
  'unsized-images': ['Images have no set size', 'Add width and height to images to stop the layout jumping.'],
  'uses-long-cache-ttl': ['Returning visitors re-download files', 'Set longer browser caching for images, CSS and JS.'],
};

function normaliseUrl(raw) {
  let v = raw.trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  try {
    const u = new URL(v);
    if (!u.hostname.includes('.') || ['localhost', '127.0.0.1'].includes(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}

async function runPSI(url, strategy) {
  const qs = new URLSearchParams({ url, strategy, category: 'performance' });
  if (API_KEY) qs.set('key', API_KEY);
  const res = await fetch('https://www.googleapis.com/pagespeedonline/v5/runPagespeed?' + qs);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body.error?.message || '';
    if (res.status === 429 && !API_KEY) throw new Error('The speed check is not set up yet (missing API key). Please contact me for a free speed report.');
    if (res.status === 429) throw new Error('Too many checks are running right now. Please try again in a minute.');
    if (res.status === 400 && /API key/i.test(msg)) throw new Error('The speed check is not set up correctly (invalid API key).');
    if (res.status === 403) throw new Error('The speed check is blocked for this address (check the API key restrictions).');
    if (/FAILED_DOCUMENT_REQUEST|ERRORED_DOCUMENT_REQUEST|DNS|NO_FCP/i.test(msg))
      throw new Error("We couldn't open that website. Check the address and make sure the site is online.");
    throw new Error('The speed test could not finish. Please check the address and try again.');
  }
  return body.lighthouseResult;
}

function status(score) {
  if (score === null || score === undefined) return '';
  return score >= 0.9 ? 'good' : score >= 0.5 ? 'avg' : 'poor';
}
const LABEL = { good: 'Good', avg: 'Needs work', poor: 'Slow' };

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function render() {
  const lh = data[current];
  const score = Math.round((lh.categories.performance.score || 0) * 100);
  const st = status(score / 100);

  // Gauge
  $('sc-score').textContent = score;
  const bar = $('sc-bar');
  bar.style.stroke = { good: '#0f9d58', avg: '#d97706', poor: '#dc2626' }[st];
  bar.style.strokeDashoffset = 326.7 * (1 - score / 100);
  $('sc-verdict').textContent = {
    good: 'Fast. Your site loads well.',
    avg: 'Okay, but visitors may wait.',
    poor: 'Slow. Visitors may leave before it loads.',
  }[st];

  // Metrics
  const box = $('sc-metrics');
  box.replaceChildren();
  METRICS.forEach(m => {
    const a = lh.audits[m.id];
    if (!a) return;
    const s = status(a.score);
    const card = el('div', 'metric ' + s);
    card.append(el('p', 'm-name', m.name));
    const val = el('p', 'm-val', a.displayValue || '–');
    if (s) val.append(el('span', 'tag', LABEL[s]));
    card.append(val, el('p', 'm-help', m.help));
    box.append(card);
  });

  // Issues: failing opportunities first (by time saved), then failing diagnostics we can explain
  const list = $('sc-issues');
  list.replaceChildren();
  const issues = Object.entries(lh.audits)
    .map(([id, a]) => ({ ...a, id }))
    .filter(a => a.score !== null && a.score < 0.9 && (a.details?.type === 'opportunity' || PLAIN[a.id]))
    .sort((a, b) => (b.details?.overallSavingsMs || 0) - (a.details?.overallSavingsMs || 0))
    .slice(0, 6);

  if (!issues.length) {
    list.append(el('li', 'issue none', 'No major issues found. Nice work.'));
  }
  issues.forEach(a => {
    const [title, fix] = PLAIN[a.id] || [a.title, 'See Google PageSpeed Insights for details.'];
    const li = el('li', 'issue ' + status(a.score));
    const h = el('h4', null, title);
    const saving = a.details?.overallSavingsMs;
    if (saving >= 100) h.append(el('span', 'tag', 'save ~' + (saving / 1000).toFixed(1) + 's'));
    const p = el('p', 'fix');
    p.append(el('strong', null, 'Fix: '), document.createTextNode(fix));
    li.append(h, p);
    list.append(li);
  });
}

// Tabs
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => { x.classList.remove('active'); x.setAttribute('aria-selected', 'false'); });
  t.classList.add('active'); t.setAttribute('aria-selected', 'true');
  current = t.dataset.dev;
  render();
}));

form.addEventListener('submit', async e => {
  e.preventDefault();
  errBox.hidden = true;
  const url = normaliseUrl(input.value);
  if (!url) {
    errBox.textContent = 'Please enter a valid website address, for example yourbusiness.com';
    errBox.hidden = false;
    input.focus();
    return;
  }

  btn.disabled = true; btn.textContent = 'Checking…';
  results.hidden = true; loading.hidden = false;
  const steps = ['Loading the page on a simulated mobile phone', 'Loading the page on desktop', 'Measuring how fast content appears', 'Finding what slows it down'];
  let i = 0;
  const ticker = setInterval(() => { i = (i + 1) % steps.length; stepEl.textContent = steps[i]; }, 6000);

  try {
    const [mobile, desktop] = await Promise.all([runPSI(url, 'mobile'), runPSI(url, 'desktop')]);
    data = { mobile, desktop };
    current = 'mobile';
    document.querySelectorAll('.tab').forEach(x => {
      const on = x.dataset.dev === 'mobile';
      x.classList.toggle('active', on); x.setAttribute('aria-selected', String(on));
    });
    const host = new URL(url).hostname;
    $('sc-site').textContent = host;
    $('sc-cta-link').href = 'mailto:attamehdi15@gmail.com?subject=' + encodeURIComponent('Free website audit: ' + host);
    loading.hidden = true; results.hidden = false;
    render();
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    loading.hidden = true;
    errBox.textContent = err.message || 'Something went wrong. Please try again.';
    errBox.hidden = false;
  } finally {
    clearInterval(ticker);
    btn.disabled = false; btn.textContent = 'Run speed check';
  }
});
