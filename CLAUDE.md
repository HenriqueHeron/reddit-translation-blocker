# Reddit Translation Blocker

A Chrome extension (Manifest V3) that removes translated Reddit posts from Google Search results by appending a `-inurl:?tl=` exclusion operator whenever the user searches for something containing "reddit".

## What it does

When the user searches Google for any term containing "reddit", the extension:
1. Detects the search bar value
2. Appends `-inurl:?tl=` to exclude translated Reddit URLs (which contain `?tl=` in their path)
3. Re-triggers the search automatically
4. Repeats on every subsequent SPA navigation via a `MutationObserver` URL-diff check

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
- Injected into every `https://www.google.com/search*` page
- Uses `textarea[class="gLFyf"]` to find the search bar and `button[class="HZVG1b Tg7LZd"]` for the search button — **both are hard-coded Google class names and will break if Google changes them**; more robust alternatives are `textarea[name="q"]` and `form[role="search"] button[type="submit"]`
- Checks `searchBar.value.toLowerCase().includes("reddit")` — triggers on any search containing the word, including "subreddit"
- Guard: only appends if `-inurl:?tl=` is not already present (exact string match)
- Fallback: if the button is not found, dispatches a synthetic Enter `KeyboardEvent`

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

- Only blocks `?tl=` — the `&tl=` variant (acknowledged in a code comment) is not handled
- Selectors are brittle against Google UI updates
- The `targetLanguage` value is stored but not used by the content script filter

## No build step

There is no bundler or transpiler. Edit the files directly and reload the unpacked extension in `chrome://extensions/` to test changes.

## Loading for development

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this directory
4. Make changes to any file, then click the reload icon on the extension card
