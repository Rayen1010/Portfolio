# Rayen Ben Abdallah, AI Engineer

Source of my portfolio: https://rayen1010.github.io/Portfolio/

Static HTML, CSS, and a few lines of JavaScript. No build step, no dependencies, no trackers.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `work/` | Case study |
| `404.html` | Served by GitHub Pages for missing URLs; self-contained |
| `assets/site.css` | All styles; colors are the variables at the top |
| `assets/site.js` | Theme switch, animations, and interactive parts; the pages work without it |
| `assets/fonts/` | Archivo, self-hosted, SIL Open Font License |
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

**CV download.** In the contact section of each page, copy one of the links in `<div class="actions">` and change its `href`. A CV can go in `assets/`.

**Link a project to its repository.** In `index.html`, add this line at the end of the project's `<article>`:

```html
<a class="more" href="https://github.com/Rayen1010/REPOSITORY">Project name on GitHub</a>
```

**Publish a demo.** Put the video in `assets/demos/` (MP4, ideally under 20 MB; GitHub refuses files over 100 MB). In `index.html`, find the matching `DEMO` comment and replace the `<figure class="demo">` below it with the block below. Set `width` and `height` to the video's size in pixels, so the player keeps its shape:

```html
<video class="demo" controls preload="metadata" width="WIDTH" height="HEIGHT" src="assets/demos/FILE.mp4" aria-label="PROJECT demo"></video>
```

**Changing styles, scripts, or images.** Browsers keep old copies. After editing `site.css` or `site.js`, change the number after `?v=` in both HTML pages. Give a replaced image a new file name.

## Credits

Typeface: [Archivo](https://github.com/Omnibus-Type/Archivo), by Omnibus-Type, under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).

Company names and logos belong to their owners and only show where I worked or trained.
