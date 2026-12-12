# Rayen Ben Abdallah, AI Engineer

Source of my portfolio: https://rayen1010.github.io/Portfolio/

Static HTML, CSS, and a few lines of JavaScript. No build step, no dependencies, no trackers.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `work/` | Case studies |
| `404.html` | Served by GitHub Pages for missing URLs; self-contained |
| `assets/site.css` | All styles; colors are the variables at the top |
| `assets/site.js` | Light and dark theme switch |
| `assets/fonts/` | Archivo, self-hosted, SIL Open Font License |
| `tools/generate_network.py` | Generates the synthetic district drawing |
| `tools/set_base_url.py` | Changes the site's public address |

## Preview locally

```
python -m http.server 8000
```

Then open http://localhost:8000/.

## Publish

In the repository settings on GitHub, open Pages and deploy from the `main` branch, root folder.

## Common changes

**Public address.** Absolute URLs are needed for search engines, link previews, and the 404 page. Change them all at once:

```
python tools/set_base_url.py https://example.com/
```

**Email button or CV download.** In the contact section of each page, copy one of the two links in `<div class="actions">` and change its `href`. A CV can go in `assets/`.

**Link a project to its repository.** In `index.html`, add this line at the end of the project's `<article>`:

```html
<a class="more" href="https://github.com/Rayen1010/REPOSITORY">Project name on GitHub</a>
```

## Credits

Typeface: [Archivo](https://github.com/Omnibus-Type/Archivo), by Omnibus-Type, under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
