import { folderNameFor, datePrefix } from '../lib/filenames.js';
import { normalizeForDedupe } from '../lib/urls.js';
import { assembleDocument, remoteResults } from '../lib/assemble.js';
import { combineCaptures } from '../lib/bundle.js';

// Saves always go through Chrome's downloads into Downloads\WebClips. Chrome's folder-picker
// permission doesn't survive for extensions (it lasts only while an extension tab is open), so
// people who want another folder link WebClips to it instead (the command on the Options page).

const PROTECTED = /cannot access|cannot be scripted|chrome:\/\/|chrome-extension:\/\/|extensions gallery|webstore/i;
const PROTECTED_TEXT = "This page can't be saved: the browser doesn't allow extensions on it.";
const FILE_URL_TEXT = 'To save local files, turn on "Allow access to file URLs" for SaveMD in chrome://extensions.';
const EMPTY_TEXT = "Couldn't find anything to save here. Right-click the SaveMD button → Pick an area to save…";
const NO_LINKS_TEXT = "No links to pages on this site in that area. If folders are collapsed, expand them first; if the titles aren't links (nothing to right-click → Copy link address), SaveMD can't follow them.";
// Each page gets this long after loading to draw itself; it also keeps the pace gentle on the site.
const SETTLE_MS = 1500;
const SECONDS_PER_PAGE = 3;
// Several failures in a row usually mean the sign-in expired; stop rather than save hundreds of login pages.
const MAX_FAILS_IN_A_ROW = 5;
const fmt = (n) => n.toLocaleString('en-US');
const hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
};

export function createSaveFlow(deps) {
  return { save };

  // The page may be gone by the time a notice is answered (tab closed, link followed): treat as dismissed.
  async function quietToast(tabId, toast) {
    try {
      return await deps.page.toast(tabId, toast);
    } catch {
      return null;
    }
  }

  async function save(tab, opts = {}) {
    try {
      await deps.clearBadge(tab.id);
      return await run(tab, opts);
    } catch (err) {
      await report(tab, err);
      return { status: 'error' };
    }
  }

  async function run(tab, { scope = 'page', dest = 'downloads' }) {
    // Fail fast (with a badge) on pages the browser protects.
    await deps.page.probe(tab.id);
    const settings = await deps.settings.get();
    if (scope === 'links') return saveLinkedPages(tab, settings);
    const mode = settings.siteModes[hostOf(tab.url)] || 'auto';
    const res = await deps.page.capture(tab.id, { scope, mode, redditMode: settings.redditMode });
    if (res.cancelled) return { status: 'cancelled' };
    if (res.protectedPage) {
      await deps.badge(tab.id, PROTECTED_TEXT);
      return { status: 'error' };
    }
    if (res.error) {
      await deps.page.toast(tab.id, { tone: 'error', text: `Couldn't save: ${res.error}` });
      return { status: 'error' };
    }
    const capture = res.capture;
    if (capture.wordCount < 5 && capture.images.length === 0) {
      await deps.page.toast(tab.id, { tone: 'error', text: EMPTY_TEXT });
      return { status: 'empty' };
    }

    if (dest === 'clipboard') {
      await deps.offscreen.copy(assembleDocument(capture, remoteResults(capture.images)));
      await deps.page.toast(tab.id, { tone: 'ok', text: `Copied as Markdown · ${fmt(capture.wordCount)} words` });
      return { status: 'copied' };
    }
    return saveToDownloads(tab, { scope, capture, settings, fellBack: mode === 'auto' && capture.modeUsed === 'full' });
  }

  async function saveToDownloads(tab, { scope, capture, settings, fellBack }) {
    const key = normalizeForDedupe(tab.url);
    const remember = scope === 'page';
    const previous = remember ? settings.saved[key] : null;

    let replace = false;
    if (previous) {
      const choice = await quietToast(tab.id, {
        tone: 'ask',
        text: `You saved this page on ${datePrefix(new Date(previous.savedAt))}.`, // local date, like folder names
        actions: [{ id: 'update', label: 'Update existing' }, { id: 'new', label: 'Save new copy' }],
        timeoutMs: 20000,
      });
      if (!choice) return { status: 'cancelled' };
      replace = choice === 'update';
    }

    const now = deps.now();
    // Downloads overwrites on a name clash, so a new save gets a folder name that isn't taken yet.
    const folderName = replace ? previous.folderName : await deps.downloads.freeFolderName(folderNameFor(now, capture.title));

    const jobId = deps.newId();
    const { pageData, usable } = await fetchImages(jobId, capture, tab.id);
    if (capture.wordCount < 5 && usable === 0) {
      await quietToast(tab.id, { tone: 'error', text: EMPTY_TEXT });
      return { status: 'empty' };
    }
    return writeAndNotify(tab, { jobId, capture, pageData, folderName, now, fellBack, replace, previous, remember, key });
  }

  // Images the extension can't fetch (hotlink protection, sign-in) are retried from inside a page
  // of the site, where the browser sends the site's cookies and referrer.
  async function fetchImages(jobId, capture, tabId) {
    const { failedUrls, usable = 0 } = await deps.offscreen.fetchImages(jobId, capture.images);
    const pageData = {};
    if (failedUrls.length) {
      for (const r of await deps.page.fetchInPage(tabId, failedUrls)) if (r.dataUrl) pageData[r.url] = r.dataUrl;
    }
    return { pageData, usable: usable + Object.keys(pageData).length };
  }

  async function writeAndNotify(tab, { jobId, capture, pageData, folderName, now, fellBack = false, replace = false, previous = null, remember = false, key = null }) {
    const result = await deps.offscreen.write({ jobId, capture, pageData });

    if (replace && previous.downloadIds) await deps.downloads.remove(previous.downloadIds);
    const downloadIds = await deps.downloads.write(folderName, result.blobFiles);

    if (remember) {
      const { saved } = await deps.settings.get();
      await deps.settings.patch({
        saved: { ...saved, [key]: { folderName, markdownFile: result.markdownFile, savedAt: now.toISOString(), downloadIds } },
      });
    }

    // The Markdown file is downloaded last, so the last id is the .md. 'open' needs no work here:
    // the Open button is an extension page that opens the file itself (see open.html).
    const mdDownloadId = downloadIds.at(-1);
    // Copy and Copy as path keep the notice up (shown again with a note), so Open, Show folder
    // and Undo stay one click away.
    let choice;
    let note = null;
    for (;;) {
      choice = await quietToast(tab.id, savedToast(capture, result.stats, { mdDownloadId, fellBack, replace, note }));
      if (choice !== 'copy' && choice !== 'copy-path') break;
      note = await copyFromNotice(choice, capture, mdDownloadId);
    }
    if (choice === 'folder') deps.downloads.show(mdDownloadId);
    if (choice === 'undo') await undo(tab, { downloadIds, key, remember, replace });
    return { status: 'saved', folderName, stats: result.stats, ...(capture.pages && { pages: capture.pages }) };
  }

  // "Save every page linked in an area": the person picks the list (a documentation tree, a
  // sidebar), agrees to the notice about permission, and each page is loaded in a background tab,
  // one at a time, and saved into a single Markdown file.
  async function saveLinkedPages(tab, settings) {
    const res = await deps.page.collectLinks(tab.id);
    if (res.cancelled) return { status: 'cancelled' };
    if (res.error) {
      await quietToast(tab.id, { tone: 'error', text: `Couldn't read the links: ${res.error}` });
      return { status: 'error' };
    }
    const { links, otherSites = 0 } = res;
    if (!links.length) {
      await quietToast(tab.id, { tone: 'error', text: NO_LINKS_TEXT, timeoutMs: 15000 });
      return { status: 'empty' };
    }
    const answer = await quietToast(tab.id, { tone: 'ask', text: permissionText(links.length, otherSites), timeoutMs: 60000,
      actions: [{ id: 'start', label: 'I have permission, start' }, { id: 'cancel', label: 'Cancel' }] });
    if (answer !== 'start') return { status: 'cancelled' };

    let stopped = false;
    const progress = (i, link) => {
      deps.page.toast(tab.id, { tone: 'ask', text: `Saving page ${fmt(i + 1)} of ${fmt(links.length)} · ${link.title}`, timeoutMs: 0,
        actions: [{ id: 'stop', label: 'Stop and save what\'s done' }] })
        .then((choice) => { if (choice === 'stop') stopped = true; }, () => {});
    };

    const entries = [];
    let failsInARow = 0;
    let gaveUp = false;
    const workTab = await deps.tabs.open();
    let capture;
    let images;
    const jobId = deps.newId();
    try {
      for (const [i, link] of links.entries()) {
        if (stopped) break;
        progress(i, link);
        const entry = { link };
        try {
          entry.capture = await capturePageInTab(workTab, link, settings);
          failsInARow = 0;
        } catch (err) {
          entry.error = err?.message || String(err);
          failsInARow++;
        }
        entries.push(entry);
        if (failsInARow >= MAX_FAILS_IN_A_ROW) {
          gaveUp = true;
          break;
        }
      }
      if (!entries.some((e) => e.capture)) {
        const why = gaveUp ? `the first ${MAX_FAILS_IN_A_ROW} pages failed (${entries.at(-1).error})` : 'stopped before any page was saved';
        await quietToast(tab.id, { tone: 'error', text: `Nothing saved: ${why}.`, timeoutMs: 15000 });
        return { status: gaveUp ? 'error' : 'cancelled' };
      }
      const title = tab.title || hostOf(tab.url) || 'Linked pages';
      capture = combineCaptures(entries, { title, url: tab.url, site: hostOf(tab.url), now: deps.now() });
      // Fetched while the background tab is still on the site, so signed-in images can be retried there.
      images = await fetchImages(jobId, capture, workTab);
    } finally {
      await deps.tabs.close(workTab);
    }
    const now = deps.now();
    const folderName = await deps.downloads.freeFolderName(folderNameFor(now, capture.title));
    if (gaveUp) capture.pages.gaveUp = true;
    return writeAndNotify(tab, { jobId, capture, pageData: images.pageData, folderName, now });
  }

  async function capturePageInTab(tabId, link, settings) {
    const landed = await deps.tabs.load(tabId, link.url);
    if (hostOf(landed) !== hostOf(link.url)) throw new Error(`went to ${hostOf(landed) || landed} instead (signed out?)`);
    await deps.sleep(SETTLE_MS);
    const mode = settings.siteModes[hostOf(link.url)] || 'auto';
    const res = await deps.page.capture(tabId, { scope: 'page', mode, redditMode: settings.redditMode });
    if (res.error) throw new Error(res.error);
    if (res.protectedPage) throw new Error("the browser doesn't let extensions read it (a PDF?)");
    if (res.capture.wordCount < 5 && res.capture.images.length === 0) throw new Error('nothing to save on it');
    return res.capture;
  }

  // The page is already saved, so a clipboard failure is reported in the notice, not as a failed save.
  async function copyFromNotice(choice, capture, mdDownloadId) {
    try {
      if (choice === 'copy') {
        // Remote image links, as in Copy as Markdown: the local assets/ links break once pasted elsewhere.
        await deps.offscreen.copy(assembleDocument(capture, remoteResults(capture.images)));
        return { text: 'Markdown copied' };
      }
      // Quoted like Windows Explorer's "Copy as path": WebClips folder names contain spaces.
      await deps.offscreen.copy(`"${await deps.downloads.pathOf(mdDownloadId)}"`);
      return { text: 'path copied' };
    } catch {
      return { text: "couldn't copy", warn: true };
    }
  }

  async function undo(tab, { downloadIds, key, remember, replace }) {
    await deps.downloads.remove(downloadIds);
    if (remember) {
      const saved = { ...(await deps.settings.get()).saved };
      delete saved[key];
      await deps.settings.patch({ saved });
    }
    // After "Update existing" the previous version is already gone, so say Deleted, not Removed.
    // Chrome's downloads API deletes files but not the folders they were in.
    const text = `${replace ? 'Deleted.' : 'Removed.'} Chrome leaves the empty folder in Downloads\\WebClips.`;
    await quietToast(tab.id, { tone: 'ok', text, timeoutMs: 4000 });
  }

  async function report(tab, err) {
    const message = err?.message || String(err);
    if (/file:\/\//i.test(message)) {
      await deps.badge(tab.id, FILE_URL_TEXT);
      return;
    }
    if (PROTECTED.test(message)) {
      await deps.badge(tab.id, PROTECTED_TEXT);
      return;
    }
    try {
      await deps.page.toast(tab.id, { tone: 'error', text: `Couldn't save: ${message}` });
    } catch {
      await deps.badge(tab.id, `Couldn't save: ${message}`);
    }
  }
}

// Shown before anything is loaded; the person has to choose Start.
function permissionText(count, otherSites) {
  const minutes = Math.max(1, Math.ceil((count * SECONDS_PER_PAGE) / 60));
  const skipped = otherSites ? ` (${fmt(otherSites)} link${otherSites === 1 ? '' : 's'} to other sites skipped)` : '';
  return `Found ${fmt(count)} linked pages${skipped}. SaveMD will open each one in a background tab, signed in as you, `
    + `about ${minutes} min in all, into one Markdown file. Only continue if you're allowed to copy these pages: `
    + 'many sites\' terms forbid bulk downloading, and some suspend accounts that do it. You are responsible for how you use what you save.';
}

function savedToast(capture, stats, { mdDownloadId, fellBack, replace, note }) {
  const parts = [];
  let tone = 'ok';
  const pages = capture.pages;
  if (pages) {
    const missed = pages.total - pages.saved;
    parts.push(missed ? `Saved ${fmt(pages.saved)} of ${fmt(pages.total)} pages` : `Saved ${fmt(pages.saved)} pages`);
    if (pages.gaveUp) parts.push('stopped after 5 failures in a row (signed out?)');
    if (missed) {
      tone = 'warn';
      parts.push(`${fmt(missed)} not saved (listed at the end of the file)`);
    }
    parts.push(`${fmt(capture.wordCount)} words`);
    if (stats.failed > 0) {
      tone = 'warn';
      parts.push(stats.failed === 1 ? '1 image not saved' : `${fmt(stats.failed)} images not saved`);
    } else if (stats.total) parts.push(`${stats.saved}/${stats.total} images`);
  } else if (stats.failed > 0) {
    tone = 'warn';
    parts.push('Saved with warnings', stats.failed === 1 ? '1 image not saved (linked to original)' : `${stats.failed} images not saved (linked to originals)`);
  } else {
    parts.push('Saved', `${fmt(capture.wordCount)} words`);
    if (stats.total) parts.push(`${stats.saved}/${stats.total} images`);
  }
  if (fellBack) parts.push('full page');
  if (note) {
    parts.push(note.text);
    if (note.warn) tone = 'warn';
  }
  const actions = [];
  // Chrome opens a download only from a click inside the extension's own UI, so this button is
  // rendered as an embedded extension page rather than a plain button in the web page.
  actions.push({ id: 'open', label: 'Open', frame: { path: 'open.html', downloadId: mdDownloadId } });
  actions.push({ id: 'copy', label: 'Copy', title: 'Copy the Markdown to the clipboard' });
  actions.push({ id: 'copy-path', label: 'Copy as path', title: "Copy the saved file's full path to the clipboard" });
  actions.push({ id: 'folder', label: 'Show folder' });
  actions.push({ id: 'undo', label: replace ? 'Delete' : 'Undo' });
  return { tone, text: parts.join(' · '), actions };
}
