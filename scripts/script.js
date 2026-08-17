const GOOGLE_HOST_RE = /(^|\.)google\./i;

/**
 * Only runs on Google search result pages (any Google TLD or subdomain).
 * @returns {boolean}
 */
function isGoogleSearchPage() {
  return GOOGLE_HOST_RE.test(location.hostname) && location.pathname.startsWith('/search');
}

/**
 * Resolves the real target URL of a result link, unwrapping Google's
 * `/url?q=...` redirect wrapper when present.
 * @param {HTMLAnchorElement} link
 * @returns {string}
 */
function getTargetUrl(link) {
  let href = link.href || link.getAttribute('href') || '';
  try {
    const hostname = new URL(href, location.href).hostname;
    if (GOOGLE_HOST_RE.test(hostname)) {
      const redirect = href.match(/[?&]q=([^&]+)/);
      if (redirect) {
        href = decodeURIComponent(redirect[1]);
      }
    }
  } catch {
    // Malformed URL or decode failure — fall back to the raw href.
  }
  return href;
}

/**
 * Whether a URL points to a translated Reddit page. Reddit appends
 * `?tl=<lang>` (or `&tl=<lang>` when other params are present) to translated
 * URLs, so both variants are matched here.
 * @param {string} href
 * @returns {boolean}
 */
function isTranslatedRedditUrl(href) {
  return /(?:^|[^a-z0-9])reddit\.com/i.test(href) && /[?&]tl=/.test(href);
}

/**
 * Finds the individual result block containing `element` by walking up until
 * the container would span more than one result heading (`h3`). Bounded so a
 * page with a single result can't cause the whole document to be hidden.
 * @param {HTMLElement} element
 * @returns {HTMLElement}
 */
function findResultBlock(element) {
  let el = element;
  let depth = 0;
  while (el && el.parentElement && el.parentElement.tagName !== 'BODY' && depth < 6) {
    const parent = el.parentElement;
    if (parent.querySelectorAll('h3').length > 1) {
      break;
    }
    el = parent;
    depth += 1;
  }
  return el;
}

/**
 * Hides translated Reddit results from the search results page.
 *
 * This works at the DOM level because Google's `inurl:` operator cannot match
 * query-string parameters like `?tl=` — appending `-inurl:?tl=` to the query
 * has no effect. Hiding the rendered result is fully under our control.
 * @returns {Promise<void>}
 */
async function removeRedditTranslations() {
  // Only run on Google search result pages
  if (!isGoogleSearchPage()) {
    return;
  }

  // Check if blocker is enabled
  const result = await chrome.storage.local.get(['blockerEnabled']);
  const isEnabled = result.blockerEnabled !== false;

  if (!isEnabled) {
    console.log('Reddit Translation Blocker is disabled.');
    return;
  }

  let hidden = 0;
  document.querySelectorAll('h3').forEach((heading) => {
    // Each organic result's title is an `h3` inside its result link.
    const link = heading.closest('a[href]');
    if (!link) {
      return;
    }

    const href = getTargetUrl(link);
    if (!isTranslatedRedditUrl(href)) {
      return;
    }

    const block = findResultBlock(heading);
    if (block.style.display !== 'none') {
      block.style.display = 'none';
      hidden += 1;
    }
  });

  if (hidden > 0) {
    console.log(`Reddit Translation Blocker: hid ${hidden} translated Reddit result(s).`);
  }
}

// Only set up the observer and initial run on Google search result pages.
if (isGoogleSearchPage()) {
  // Observe for AJAX navigation and lazily-loaded results in Google Search.
  let lastUrl = location.href;
  let debounceTimer = null;
  new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
      // Full navigation: re-run immediately.
      lastUrl = url;
      clearTimeout(debounceTimer);
      removeRedditTranslations();
      return;
    }
    // DOM change (e.g. infinite scroll): re-run after the page settles.
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(removeRedditTranslations, 250);
  }).observe(document, { subtree: true, childList: true });

  // Initial run
  removeRedditTranslations();
}
