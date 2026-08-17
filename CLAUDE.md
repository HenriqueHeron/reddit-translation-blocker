# Reddit Translation Blocker

A Chrome extension (Manifest V3) that removes translated Reddit posts from Google Search results by hiding them at the DOM level on the results page.

## What it does

When Google Search results contain a Reddit URL that Reddit served in translated form (URL contains `?tl=` or `&tl=`), the extension:
1. Finds each result's title heading (`h3`) and resolves its link's real URL (unwrapping Google's `/url?q=` redirects)
2. Checks whether that URL points to a Reddit page carrying a `tl=` translation parameter
3. Hides the whole result block (`display: none`)
4. Re-scans on every subsequent SPA navigation and when Google lazily loads more results (`MutationObserver`)

The popup lets users enable/disable the blocker and select their preferred UI language (10 languages supported). The language setting currently only controls the popup UI — it is not yet wired to the filter itself.

## File structure

```
manifest.json          # MV3 config, permissions, content script declaration
package.json           # Project metadata (no build step, no bundler)
popup.html             # Extension popup UI
popup.css              # Popup styles (Bubblegum Sans font, CSS variables)
scripts/
  script.js            # Content script — core blocking logic
  popup.js             # Popup behaviour: toggle, language selector, storage
images/
  icon-32.png
  icon-48.png
  icon-128.png
documents/
  index.html           # Privacy policy page
```

## Key implementation details

### `scripts/script.js`
- Injected only into Google search result pages (`https://[www.]google.<tld>/search*`); `manifest.json` lists the supported Google country domains explicitly — match patterns can't wildcard the TLD, so add `google.xx` (both `google.xx` and `*.google.xx`) to `content_scripts[0].matches` to support a new country
- Works at the DOM level: `document.querySelectorAll('h3')` targets result-title headings, then `heading.closest('a[href]')` resolves each result's link — titles live inside the anchor, so no Google-specific class names are needed
- `getTargetUrl()` unwraps Google's `/url?q=...` redirect wrapper before checking the URL
- `isTranslatedRedditUrl()` matches Reddit URLs carrying a `tl=` query parameter — covers both `?tl=` and `&tl=` — via `/(?:^|[^a-z0-9])reddit\.com/i` and `/[?&]tl=/`
- `findResultBlock()` walks up from the heading until the container would span more than one result heading, then hides that block with `display: none` (bounded to avoid hiding the whole page on single-result searches)
- No longer appends `-inurl:?tl=` to the query: Google's `inurl:` operator cannot match query-string parameters, so that approach was ineffective
- Observer re-runs immediately on URL changes and (debounced, 250 ms) when Google lazily adds results

### `scripts/popup.js`
- Reads `blockerEnabled` and `targetLanguage` from `chrome.storage.local`
- `blockerEnabled` defaults to `true` (`result.blockerEnabled !== false`)
- `targetLanguage` defaults to the browser's language if it's in the supported list, otherwise `en`
- The language dropdown controls the popup UI translations only — not the filter behaviour

### Storage keys (`chrome.storage.local`)
| Key | Type | Default | Purpose |
|-----|------|---------|---------|
| `blockerEnabled` | boolean | `true` | Whether the filter is active |
| `targetLanguage` | string | browser lang or `"en"` | Popup UI language |

## Known limitations

- Hiding is client-side only: translated results are still fetched by Google, then hidden after render — this is by design, since `inurl:` cannot exclude them server-side
- Relies on the result title being an `h3` inside the result link (Google's current structure); a layout change would need the selector updated
- Only blocks Reddit URLs (`reddit.com`) — translated pages on other domains aren't affected
- The `targetLanguage` value is stored but not used by the content script filter

## No build step

There is no bundler or transpiler. Edit the files directly and reload the unpacked extension in `chrome://extensions/` to test changes.

## Loading for development

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this directory
4. Make changes to any file, then click the reload icon on the extension card
