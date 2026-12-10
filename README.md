# SaveMD

Save any web page as clean Markdown, with every image, in one click. Built to replace print-to-PDF. See it in action at **[saro-saravanan.github.io/save-as-md](https://saro-saravanan.github.io/save-as-md/)**.

- **Clean text:** the article, not the menus, ads and cookie banners. Falls back to the full page when there is no article, or pick the exact area to save.
- **Every image, saved locally:** including lazy-loaded images, and images embedded in Reddit posts and comments. Image links point at the local copies, so the page reads offline.
- **Reddit threads:** the post plus its comment threads, nested, with authors and scores.
- **A whole set of pages at once:** pick a documentation tree or sidebar, and every page it links to is saved into one Markdown file, organized by the tree's folders.
- **You know it worked:** a notice after each save counts the words and images and flags anything that couldn't be saved.
- **Plain files:** one folder per save with a `.md` file and an `assets` folder. They open in any Markdown app (Obsidian, Typora, MarkText, VS Code) or go straight into an AI chat.

**Private by design:** SaveMD runs entirely in your browser. It sends nothing anywhere, has no account, no analytics and no server. Pages are written to your own disk through Chrome's downloads. See the [privacy policy](https://saro-saravanan.github.io/save-as-md/privacy.html).

**Contents:** [Install](#install) · [Save a page](#save-a-page) · [After saving](#after-saving-the-notice) · [Save every page linked in an area](#save-every-page-linked-in-an-area) · [Where files go](#where-files-go) · [Settings](#settings) · [Troubleshooting](#troubleshooting) · [Contribute](#contribute)

## Install
The Chrome Web Store listing is coming. Until then:

1. Download [savemd.zip](https://github.com/saro-saravanan/save-as-md/releases/latest/download/savemd.zip) from the latest release and unzip it somewhere it can stay.
2. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the unzipped `savemd` folder.
3. Pin SaveMD (the puzzle-piece icon in Chrome's toolbar → the pin next to SaveMD).

To build from source instead: `npm install`, then `npm run build`, then load `dist/` the same way.

## Save a page

| To save | Do this |
|---|---|
| The page you're on | Click the SaveMD button, or press **Alt+Shift+S** |
| Just part of the page | Right-click the SaveMD button → **Pick an area to save…**, hover until the part you want is outlined (**↑** widens it), click. **Esc** cancels. |
| Selected text | Select it, right-click it → **Save selection as Markdown** |
| Every page a list links to | Right-click the SaveMD button → **Save every page linked in an area…** ([details below](#save-every-page-linked-in-an-area)) |
| To the clipboard instead of a file | Right-click the SaveMD button → **Copy page as Markdown** |

If you save a page you've saved before, SaveMD asks whether to **Update existing** (replace the old copy) or **Save new copy**.

## After saving: the notice
A notice appears in the bottom-right corner of the page, for example **Saved · 1,234 words · 5/5 images**. A yellow dot means something wasn't saved, such as an image the site wouldn't hand over. The Markdown then links to the original image online, and the notice says how many.

| Button | What it does |
|---|---|
| **Open** | Opens the `.md` file in your default Markdown app ([change which app](#choosing-the-app-that-opens-saved-pages)) |
| **Copy** | Copies the Markdown to the clipboard, ready to paste into a chat or a note. Images link to their original web addresses, so they still show wherever you paste. |
| **Copy as path** | Copies the saved file's full path, in quotes like Windows' own "Copy as path": paste it into an upload box, a terminal or File Explorer's address bar |
| **Show folder** | Opens the folder in File Explorer (Finder on Mac) |
| **Undo** | Deletes what was just saved. It says **Delete** after an update, because the older copy is already gone. |

Copy and Copy as path keep the notice open, so you can still Open or Undo afterwards. The notice closes by itself after 8 seconds; hovering over it keeps it open.

## Save every page linked in an area
Use this for documentation, help centres, release notes or course outlines, where one page lists hundreds of others. SaveMD loads every linked page and saves them all into **one Markdown file**.

> **Only use this on pages you're allowed to copy.** Many sites' terms of use forbid bulk downloading, scraping or automated access, and some suspend accounts that do it. Being able to view a page, or being signed in, doesn't by itself give you the right to copy all of it. SaveMD shows this warning before every bulk save and starts only when you choose **I have permission, start**. You are responsible for how you use what you save.

1. Open the page with the list, signed in if the site needs it. **Expand every folder** in the list first: SaveMD can only see links that are on screen.
2. Right-click the SaveMD button → **Save every page linked in an area…**
3. Hover until the whole list is outlined (press **↑** to widen), and click.
4. The notice says how many pages it found, about how long it will take, and asks for your permission. Choose **I have permission, start**, or **Cancel**.
5. SaveMD opens each page in a background tab, one at a time (about 3 seconds per page, so 600 pages take about 30 minutes). Keep the window open; you can use other tabs meanwhile. **Stop and save what's done** ends early and still saves the pages so far.

What you get, in one folder:

- **The `.md` file:** a table of contents, then every page under headings that follow the list's folders (for example *Core › Account Portal › Make a Payment*). Each page starts with a link to where it came from.
- **`assets/`:** the images from all the pages.
- **`_source.json`:** every link SaveMD followed, with the reason for any page it couldn't save.

What it follows, and what it skips:

- It follows links to pages on the **same site** only. Links to other sites, such as a video on YouTube, are counted in the notice and skipped.
- A page that sends SaveMD somewhere else, usually a sign-in page because your session expired, isn't saved. It's listed under **Pages not saved** at the end of the file. After 5 failures in a row SaveMD stops, since that usually means you've been signed out.
- If the titles in the list aren't real links (right-clicking one doesn't offer **Copy link address**), SaveMD can't follow them yet, and it says so.

## Where files go
Every save lands in `Downloads\WebClips`, one folder per save, named with the date and the page title:

```
Downloads\WebClips\2026-12-10 Customer Portal - Setup\
    Customer Portal - Setup.md
    assets\img-01.png …
    _source.html        the page exactly as SaveMD saw it (_source.json for Reddit threads and linked-page saves)
```

### Saving into your own folder (Windows)
Chrome doesn't let extensions keep access to a folder you pick, so SaveMD always saves through Chrome's downloads. To have saves land somewhere else, link `Downloads\WebClips` to that folder:

1. Open SaveMD's **Options** (right-click the SaveMD button → **Options**).
2. Type the folder and click **Copy command**.
3. Press **Windows+X** → **Terminal**, paste, and press **Enter**.

The command moves anything already in `WebClips` into your folder (it stops before moving anything if a name clashes), replaces an old link, and creates the new one. On Mac, saves stay in `Downloads/WebClips` for now.

### Choosing the app that opens saved pages
**Open** uses whatever your computer opens `.md` files with. To change it on Windows, right-click any `.md` file → **Open with** → **Choose another app**, pick the editor, and tick **Always use this app to open .md files**.

## Settings
Right-click the SaveMD button:

- **On this site, save:** *Automatically* (the article if there is one, otherwise the full page), *Article only*, or *Full page*. Remembered per site, and used for linked-page saves too.
- **Reddit comments** (on Reddit threads only): *Post only*, *Post + top 20 threads*, or *Everything loaded*.
- **Options:** the folder link above, and the keyboard shortcut (or change it at `chrome://extensions/shortcuts`).

## Troubleshooting

| What you see | Why, and what to do |
|---|---|
| A red **!** on the button, nothing saved | The browser doesn't allow extensions on this page (Chrome's own pages, the Web Store, PDFs). Hover the button for the reason. For local `.html` files, turn on **Allow access to file URLs** for SaveMD in `chrome://extensions`. |
| "Couldn't find anything to save here" | The page draws its text in a way SaveMD can't read as an article. Try **Pick an area to save…**, or set **On this site, save → Full page**. |
| Menus, ads or comments in the saved file | Set **On this site, save → Article only**, or pick the area. |
| Images missing, marked *(image not saved)* | The site refused to hand them over. The Markdown links to the originals online. |
| Linked-page save: "No links to pages on this site" | Expand collapsed folders first, and pick the area that holds the list itself. If the titles aren't real links, SaveMD can't follow them yet. |
| Linked-page save: many pages under "Pages not saved" | Your sign-in probably expired partway. Sign in again and run it on the remaining folders. |
| Open says **Error** | The file was moved or deleted since saving. Use Show folder, or look in `Downloads\WebClips`. |

### Report a page that saves badly
[Open an issue](https://github.com/saro-saravanan/save-as-md/issues) with the page's address and what went wrong. Attach the saved folder's `_source.html` if the page isn't public.

## Contribute
Contributions are welcome, especially support for more sites (the Reddit support in `src/lib/reddit.js` is the model).

- `npm test` runs the unit tests and a regression set of saved pages.
- `npm run e2e` launches a throwaway Chrome for Testing with the extension loaded and saves real pages end to end.
- `npm run watch` rebuilds on change. Reload the extension after each rebuild.
- `docs/manual-test.md` is the hands-on checklist for what automation can't cover.
- To release, bump `version` in `manifest.json`, commit, and push a matching tag (`git tag v0.2.0 && git push --tags`). GitHub Actions tests, builds and attaches `savemd.zip` to the release; the site's download button always serves the latest one.

To add a page that converts badly to the regression set, run `npm run add-fixture -- "<folder>\_source.html" short-name`, then `npm test`. Fix the conversion until `test/fixtures/expected/short-name.md` looks right, and save it with `npx vitest run -u`.

Where things live:

| Path | What it does |
|---|---|
| `src/background/save-flow.js` | Every save, from capture to notice, including linked-page saves |
| `src/background/tabs-client.js` | The background tab that linked-page saves load pages in |
| `src/content/` | Runs in the page: capture, the picker, the notice |
| `src/lib/` | Page to Markdown (`pipeline.js`, `extract.js`, `to-markdown.js`), Reddit, link collection (`links.js`), combining pages (`bundle.js`) |
| `src/offscreen/` | Fetches images and builds the files Chrome downloads |

## License
[MIT](LICENSE)
