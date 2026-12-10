# Chrome Web Store listing

Everything the developer dashboard asks for, ready to paste. Upload `savemd.zip` from the
[latest release](https://github.com/saro-saravanan/save-as-md/releases/latest). The images in this
folder come from `node build.mjs --e2e && node scripts/store-assets.mjs`.

## Package tab
Upload `savemd.zip`. Name, summary and icon come from `manifest.json`:
- **Name:** SaveMD
- **Summary (132 characters max):** Save any web page as clean Markdown with every image, in one click. Free, open source, and nothing leaves your computer.

## Store listing tab
**Description:**

```
Save any article, recipe, how-to or Reddit thread in one click: the words as a clean text file (Markdown), every picture saved beside it. Read it offline, search it, or paste it into an AI chat, even after the page is gone. Need a whole documentation site? Pick its table of contents and every page it links to is saved into one file.

WHY SAVEMD
• Unlike Print to PDF: just the content, without the ads and menus, as text you can search and edit.
• Unlike text-only clippers: every image is downloaded, not left as a link. Reddit comments come too.
• Free and open source: no account. Nothing you save leaves your computer.

Each page becomes a folder with a .md file and its images, saved through Chrome's downloads into Downloads/WebClips. The files open in any Markdown app (Obsidian, Typora, MarkText, VS Code) or go straight into an AI chat.

WHAT IT DOES
• Clean text: the article, not the clutter. Falls back to the full page when there is no article, or pick the exact area to save.
• Every image, saved locally: including lazy-loaded images, and images embedded in Reddit posts and comments. Image links point at the local copies, so pages read offline.
• Reddit threads: the post plus its comment threads, nested, with authors and scores.
• Every page a list links to, in one file: click a documentation tree, sidebar or table of contents, and SaveMD opens each linked page on that site in a background tab, one at a time, and saves them all into a single Markdown file organized by the list's folders. Pages it couldn't save are listed at the end. It asks first, shows how many pages it found, and reminds you to use it only on pages you're allowed to copy.
• You know it worked: a notice after each save counts the words and images and flags anything that couldn't be saved, with Open, Copy (the Markdown), Copy as path, Show folder and Undo.
• Copy as Markdown, Save selection, per-site settings and a keyboard shortcut (Alt+Shift+S).

PRIVATE BY DESIGN
SaveMD runs entirely in your browser. No account, no analytics, no server: nothing you save, and nothing about you, is sent anywhere. It's open source under the MIT license, so you can read exactly what it does.

Website: https://saro-saravanan.github.io/save-as-md/
Source code: https://github.com/saro-saravanan/save-as-md
```

- **Category:** Tools
- **Language:** English
- **Store icon:** `icons/icon-128.png`
- **Screenshots (1280x800):** `screenshot-1-article.png`, `screenshot-2-docs.png`, `screenshot-3-options.png`
- **Small promo tile (440x280):** `promo-small.png`
- **Marquee promo tile (1400x560):** `promo-marquee.png` (optional; shown only if the item is featured)
- **Official URL:** leave as none (it needs a verified domain)
- **Homepage URL:** https://saro-saravanan.github.io/save-as-md/
- **Support URL:** https://github.com/saro-saravanan/save-as-md/issues

## Privacy practices tab
**Single purpose:**

```
SaveMD saves web pages the user chooses as Markdown files, together with their images, into the user's Downloads folder: the current page, part of it, or the pages linked from a list the user picks on it.
```

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| scripting | Runs SaveMD's content script in the tab the user asks to save, to read that page and turn it into Markdown. For "Save every page linked in an area", it also runs in the background tab SaveMD opens for those pages, to read each one. |
| contextMenus | Adds the right-click items: Save page, Save selection, Pick an area, Save every page linked in an area, Copy as Markdown, per-site mode and Reddit comment depth. |
| storage | Keeps the user's settings and a local list of saved pages, so it can ask before saving the same page twice. Stored only on the user's computer. |
| offscreen | Creates blob URLs for the saved Markdown and images so Chrome's downloads can write them, and writes to the clipboard for Copy as Markdown and the notice's Copy and Copy as path buttons. |
| downloads | Writes the saved page and its images into Downloads/WebClips, removes them again when the user clicks Undo, and looks up the saved file's location for Copy as path. |
| downloads.open | Opens the saved Markdown file when the user clicks Open in the notice. |
| downloads.ui | Hides Chrome's download bubble while a page's files are written, so a single save doesn't pop up a dozen downloads. |
| clipboardWrite | Copies the page as Markdown when the user chooses Copy as Markdown or clicks Copy in the notice, and the saved file's path when they click Copy as path. |
| Host permission (all sites) | The user can save any page they visit, so SaveMD must read the page in that tab and download its images from whichever sites host them. For "Save every page linked in an area", it loads the same-site pages linked from the list the user picked, after the user confirms. It reads a page only when the user asks to save it. |

**Remote code:** No, I am not using remote code. All code is bundled in the package.

**Data usage:** tick none of the data types. Then tick all three certifications:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://saro-saravanan.github.io/save-as-md/privacy.html

## Distribution tab
- **Payments:** Free of charge
- **Visibility:** Public
- **Regions:** All regions

## Test instructions tab
No account or login is needed. Suggested check for reviewers:

```
Open any article (for example https://en.wikipedia.org/wiki/Heirloom_tomato) and click the SaveMD toolbar button. A notice confirms the save, and Downloads/WebClips gets a folder holding the page as a .md file plus an assets folder with its images. The notice's Copy button puts the Markdown on the clipboard; Copy as path copies the file's location.

To check saving linked pages: on the same article, scroll to "See also", right-click the SaveMD toolbar button, choose "Save every page linked in an area…", and click the "See also" list. A notice says it found 2 linked pages and asks for permission; nothing is loaded until "I have permission, start" is clicked. SaveMD then opens each page in one background tab, shows progress with a Stop button, closes the tab when done, and saves one .md file with both pages.
```
