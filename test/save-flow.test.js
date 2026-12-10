import { describe, it, expect, vi } from 'vitest';
import { createSaveFlow } from '../src/background/save-flow.js';
import { datePrefix } from '../src/lib/filenames.js';

const TAB = { id: 7, url: 'https://blog.ex.com/post?utm_source=x' };
const KEY = 'https://blog.ex.com/post';

function sampleCapture(extra = {}) {
  return {
    title: 'T', meta: { title: 'T', source: KEY }, markdown: 'Hello ![a](__IMG_0__)',
    images: [{ index: 0, url: 'https://blog.ex.com/a.png', data: null, ext: null, alt: 'a' }],
    source: { ext: 'html', text: '<html></html>' }, modeUsed: 'article', wordCount: 1234, ...extra,
  };
}

function makeDeps(over = {}) {
  const deps = {
    settingsState: { redditMode: 'top', siteModes: {}, saved: {}, ...over.settings },
    toastAnswers: [...(over.toastAnswers ?? [])],
    page: {
      probe: over.probe ?? vi.fn(async () => {}),
      capture: over.capture ?? vi.fn(async () => ({ capture: sampleCapture(over.captureExtra) })),
      toast: vi.fn(async () => deps.toastAnswers.shift() ?? null),
      collectLinks: vi.fn(async () => over.collected ?? { links: [], otherSites: 0 }),
      fetchInPage: vi.fn(async (_t, urls) => urls.map((url) => ({ url, dataUrl: 'data:image/png;base64,AAA' }))),
    },
    offscreen: {
      fetchImages: vi.fn(async () => ({ failedUrls: over.failedUrls ?? [], usable: over.usable ?? 1 })),
      write: vi.fn(async () => ({ ok: true, markdownFile: 'T.md', stats: over.stats ?? { saved: 2, failed: 0, total: 2 }, blobFiles: [{ path: 'T.md', url: 'blob:1' }] })),
      copy: vi.fn(async () => ({ ok: true })),
    },
    downloads: {
      write: vi.fn(async () => [11, 12]),
      remove: vi.fn(async () => {}),
      show: vi.fn(),
      pathOf: vi.fn(async () => over.mdPath ?? 'C:\\Users\\me\\Downloads\\WebClips\\2026-09-30 T\\T.md'),
      freeFolderName: vi.fn(async (name) => (over.takenFolders ?? []).includes(name) ? `${name} (2)` : name),
    },
    settings: {
      get: vi.fn(async () => structuredClone(deps.settingsState)),
      patch: vi.fn(async (p) => Object.assign(deps.settingsState, p)),
    },
    tabs: {
      open: vi.fn(async () => 99),
      load: over.load ?? vi.fn(async (_id, url) => url),
      close: vi.fn(async () => {}),
    },
    sleep: vi.fn(async () => {}),
    badge: vi.fn(async () => {}),
    clearBadge: vi.fn(async () => {}),
    now: () => new Date(2026, 8, 30, 14, 5),
    newId: () => 'job-1',
  };
  return deps;
}
const lastToast = (deps) => deps.page.toast.mock.calls.at(-1)[1];
const previousSave = (extra = {}) => ({ folderName: '2026-09-01 T', markdownFile: 'T.md', savedAt: '2026-09-01T10:00:00.000Z', downloadIds: [1, 2], ...extra });

describe('save flow', () => {
  it('saves into Downloads\\WebClips and reports stats', async () => {
    const deps = makeDeps();
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('saved');
    expect(deps.page.capture).toHaveBeenCalledWith(7, { scope: 'page', mode: 'auto', redditMode: 'top' });
    expect(deps.offscreen.write).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'job-1', pageData: {} }));
    expect(deps.downloads.write).toHaveBeenCalledWith('2026-09-30 T', [{ path: 'T.md', url: 'blob:1' }]);
    expect(lastToast(deps).text).toBe('Saved · 1,234 words · 2/2 images');
    expect(lastToast(deps).actions.map((a) => a.id)).toEqual(['open', 'copy', 'copy-path', 'folder', 'undo']);
    expect(deps.settingsState.saved[KEY]).toMatchObject({ folderName: '2026-09-30 T', markdownFile: 'T.md', downloadIds: [11, 12] });
  });

  // Chrome only opens a download from a click inside the extension's own UI, so the Open button is an
  // extension page embedded in the notice that opens the .md itself (with the default Markdown app).
  it('offers Open as an extension button for the saved Markdown file', async () => {
    const deps = makeDeps();
    await createSaveFlow(deps).save(TAB);
    expect(lastToast(deps).actions[0]).toEqual({ id: 'open', label: 'Open', frame: { path: 'open.html', downloadId: 12 } });
  });

  it('has nothing left to do once the Open button has opened the file', async () => {
    const deps = makeDeps({ toastAnswers: ['open'] });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('saved');
    expect(deps.downloads.show).not.toHaveBeenCalled();
    expect(deps.downloads.remove).not.toHaveBeenCalled();
  });

  it('shows the folder', async () => {
    const deps = makeDeps({ toastAnswers: ['folder'] });
    await createSaveFlow(deps).save(TAB);
    expect(deps.downloads.show).toHaveBeenCalledWith(12);
  });

  it('copies the saved Markdown, with image links that work outside the folder, and keeps the notice', async () => {
    const deps = makeDeps({ toastAnswers: ['copy', 'folder'] });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('saved');
    expect(deps.offscreen.copy).toHaveBeenCalledTimes(1);
    expect(deps.offscreen.copy.mock.calls[0][0]).toContain('![a](https://blog.ex.com/a.png)');
    const again = deps.page.toast.mock.calls[1][1];
    expect(again.text).toBe('Saved · 1,234 words · 2/2 images · Markdown copied');
    expect(again.actions.map((a) => a.id)).toEqual(['open', 'copy', 'copy-path', 'folder', 'undo']);
    expect(deps.downloads.show).toHaveBeenCalledWith(12); // the notice still works after copying
  });

  it('copies the saved file\'s full path, quoted like Windows "Copy as path"', async () => {
    const deps = makeDeps({ toastAnswers: ['copy-path'] });
    await createSaveFlow(deps).save(TAB);
    expect(deps.downloads.pathOf).toHaveBeenCalledWith(12);
    expect(deps.offscreen.copy).toHaveBeenCalledWith('"C:\\Users\\me\\Downloads\\WebClips\\2026-09-30 T\\T.md"');
    expect(lastToast(deps).text).toBe('Saved · 1,234 words · 2/2 images · path copied');
  });

  it('says so when the clipboard refuses, without calling the save a failure', async () => {
    const deps = makeDeps({ toastAnswers: ['copy'] });
    deps.offscreen.copy = vi.fn(async () => { throw new Error('Chrome did not allow copying to the clipboard.'); });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('saved');
    expect(lastToast(deps)).toMatchObject({ tone: 'warn', text: "Saved · 1,234 words · 2/2 images · couldn't copy" });
  });

  it('uses the remembered mode for the site', async () => {
    const deps = makeDeps({ settings: { siteModes: { 'blog.ex.com': 'full' } } });
    await createSaveFlow(deps).save(TAB);
    expect(deps.page.capture).toHaveBeenCalledWith(7, expect.objectContaining({ mode: 'full' }));
  });

  it('never asks for a folder or folder permission', async () => {
    const deps = makeDeps();
    await createSaveFlow(deps).save(TAB);
    expect(deps.folders).toBeUndefined();
    expect(deps.page.toast).toHaveBeenCalledTimes(1);
  });

  it('offers update or new copy for a page saved before', async () => {
    const deps = makeDeps({ settings: { saved: { [KEY]: previousSave() } }, toastAnswers: ['update'] });
    await createSaveFlow(deps).save(TAB);
    expect(deps.page.toast.mock.calls[0][1].text).toBe('You saved this page on 2026-09-01.');
    expect(deps.downloads.remove).toHaveBeenCalledWith([1, 2]);
    expect(deps.downloads.write).toHaveBeenCalledWith('2026-09-01 T', expect.any(Array));
    expect(deps.downloads.freeFolderName).not.toHaveBeenCalled();
  });

  it('does nothing if the duplicate prompt is dismissed', async () => {
    const deps = makeDeps({ settings: { saved: { [KEY]: previousSave() } } });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('cancelled');
    expect(deps.offscreen.write).not.toHaveBeenCalled();
  });

  it('shows the previous save date in local time, like the folder names', async () => {
    const savedAt = '2026-09-02T02:30:00.000Z'; // a different calendar day in UTC than in most local zones
    const deps = makeDeps({ settings: { saved: { [KEY]: previousSave({ savedAt }) } } });
    await createSaveFlow(deps).save(TAB);
    expect(deps.page.toast.mock.calls[0][1].text).toBe(`You saved this page on ${datePrefix(new Date(savedAt))}.`);
  });

  it('retries failed images from inside the page', async () => {
    const deps = makeDeps({ failedUrls: ['https://blog.ex.com/a.png'] });
    await createSaveFlow(deps).save(TAB);
    expect(deps.page.fetchInPage).toHaveBeenCalledWith(7, ['https://blog.ex.com/a.png']);
    expect(deps.offscreen.write).toHaveBeenCalledWith(expect.objectContaining({ pageData: { 'https://blog.ex.com/a.png': 'data:image/png;base64,AAA' } }));
  });

  it('warns when images could not be saved', async () => {
    const deps = makeDeps({ stats: { saved: 1, failed: 1, total: 2 } });
    await createSaveFlow(deps).save(TAB);
    expect(lastToast(deps)).toMatchObject({ tone: 'warn', text: 'Saved with warnings · 1 image not saved (linked to original)' });
  });

  it('mentions when it fell back to the full page', async () => {
    const deps = makeDeps({ captureExtra: { modeUsed: 'full' } });
    await createSaveFlow(deps).save(TAB);
    expect(lastToast(deps).text).toBe('Saved · 1,234 words · 2/2 images · full page');
  });

  it('undoes a save and says the empty folder stays', async () => {
    const deps = makeDeps({ toastAnswers: ['undo'] });
    await createSaveFlow(deps).save(TAB);
    expect(deps.downloads.remove).toHaveBeenCalledWith([11, 12]);
    expect(deps.settingsState.saved[KEY]).toBeUndefined();
    expect(lastToast(deps).text).toBe('Removed. Chrome leaves the empty folder in Downloads\\WebClips.');
  });

  it('labels Undo as Delete after updating an existing save', async () => {
    const deps = makeDeps({ settings: { saved: { [KEY]: previousSave() } }, toastAnswers: ['update', 'undo'] });
    await createSaveFlow(deps).save(TAB);
    const saved = deps.page.toast.mock.calls[1][1];
    expect(saved.actions.find((a) => a.id === 'undo').label).toBe('Delete');
    expect(lastToast(deps).text).toBe('Deleted. Chrome leaves the empty folder in Downloads\\WebClips.');
  });

  it('copies Markdown with remote images', async () => {
    const deps = makeDeps();
    expect((await createSaveFlow(deps).save(TAB, { dest: 'clipboard' })).status).toBe('copied');
    expect(deps.offscreen.copy.mock.calls[0][0]).toContain('![a](https://blog.ex.com/a.png)');
    expect(deps.offscreen.write).not.toHaveBeenCalled();
    expect(lastToast(deps).text).toBe('Copied as Markdown · 1,234 words');
  });

  it('reports a capture error', async () => {
    const deps = makeDeps({ capture: vi.fn(async () => ({ error: 'Nothing is selected.' })) });
    await createSaveFlow(deps).save(TAB, { scope: 'selection' });
    expect(lastToast(deps)).toMatchObject({ tone: 'error', text: "Couldn't save: Nothing is selected." });
  });

  it('badges pages the browser protects instead of failing silently', async () => {
    const probe = vi.fn(async () => { throw new Error('Cannot access contents of url "chrome://settings/".'); });
    const deps = makeDeps({ probe });
    expect((await createSaveFlow(deps).save({ id: 7, url: 'chrome://settings/' })).status).toBe('error');
    expect(deps.badge).toHaveBeenCalledWith(7, "This page can't be saved: the browser doesn't allow extensions on it.");
    expect(deps.page.toast).not.toHaveBeenCalled();
  });

  it('explains how to enable local files', async () => {
    const probe = vi.fn(async () => { throw new Error('Cannot access contents of url "file:///C:/notes/a.html". Extension manifest must request permission to access this host.'); });
    const deps = makeDeps({ probe });
    await createSaveFlow(deps).save({ id: 7, url: 'file:///C:/notes/a.html' });
    expect(deps.badge).toHaveBeenCalledWith(7, 'To save local files, turn on "Allow access to file URLs" for SaveMD in chrome://extensions.');
  });

  it('badges PDF tabs instead of suggesting Pick an area', async () => {
    const deps = makeDeps({ capture: vi.fn(async () => ({ protectedPage: true })) });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('error');
    expect(deps.badge).toHaveBeenCalledWith(7, "This page can't be saved: the browser doesn't allow extensions on it.");
    expect(deps.offscreen.write).not.toHaveBeenCalled();
  });

  it('keeps a same-day "new copy" separate', async () => {
    const deps = makeDeps({ settings: { saved: { [KEY]: previousSave({ folderName: '2026-09-30 T' }) } }, toastAnswers: ['new'], takenFolders: ['2026-09-30 T'] });
    await createSaveFlow(deps).save(TAB);
    expect(deps.downloads.write).toHaveBeenCalledWith('2026-09-30 T (2)', expect.any(Array));
    expect(deps.downloads.remove).not.toHaveBeenCalled();
  });

  it('never overwrites an existing folder, even for selections', async () => {
    const deps = makeDeps({ takenFolders: ['2026-09-30 T'] });
    await createSaveFlow(deps).save(TAB, { scope: 'selection' });
    expect(deps.downloads.write).toHaveBeenCalledWith('2026-09-30 T (2)', expect.any(Array));
  });

  it('refuses to write an empty page and points to Pick an area', async () => {
    const deps = makeDeps({ captureExtra: { wordCount: 0, images: [] } });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('empty');
    expect(deps.offscreen.write).not.toHaveBeenCalled();
    expect(lastToast(deps).text).toBe("Couldn't find anything to save here. Right-click the SaveMD button → Pick an area to save…");
  });

  it('does not write when no words and no usable images remain', async () => {
    const deps = makeDeps({ captureExtra: { wordCount: 2 }, usable: 0 });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('empty');
    expect(deps.offscreen.write).not.toHaveBeenCalled();
  });

  it('still saves an image-only page', async () => {
    const deps = makeDeps({ captureExtra: { wordCount: 0 }, usable: 1 });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('saved');
  });

  it('still reports success when the page goes away before the notice is answered', async () => {
    const deps = makeDeps();
    deps.page.toast = vi.fn(async () => { throw new Error('The message port closed before a response was received.'); });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('saved');
    expect(deps.badge).not.toHaveBeenCalled();
  });

  it('treats a closed duplicate prompt as a cancel, not an error', async () => {
    const deps = makeDeps({ settings: { saved: { [KEY]: previousSave() } } });
    deps.page.toast = vi.fn(async () => { throw new Error('The message port closed before a response was received.'); });
    expect((await createSaveFlow(deps).save(TAB)).status).toBe('cancelled');
    expect(deps.badge).not.toHaveBeenCalled();
  });

  describe('every page linked in an area', () => {
    const LINKS = [
      { url: 'https://blog.ex.com/doc/1', title: 'One', path: ['Core'] },
      { url: 'https://blog.ex.com/doc/2', title: 'Two', path: ['Core'] },
    ];
    const LINKED_TAB = { ...TAB, title: 'Docs library' };
    const asks = (deps) => deps.page.toast.mock.calls.map((c) => c[1]);

    it('says what it found, warns about permission, and saves nothing unless told to start', async () => {
      const deps = makeDeps({ collected: { links: LINKS, otherSites: 3 } });
      expect((await createSaveFlow(deps).save(LINKED_TAB, { scope: 'links' })).status).toBe('cancelled');
      const ask = asks(deps)[0];
      expect(ask.text).toMatch(/^Found 2 linked pages \(3 links to other sites skipped\)\. SaveMD will open each one in a background tab, signed in as you/);
      expect(ask.text).toMatch(/Only continue if you're allowed to copy these pages/);
      expect(ask.text).toMatch(/You are responsible for how you use what you save\.$/);
      expect(ask.actions.map((a) => a.label)).toEqual(['I have permission, start', 'Cancel']);
      expect(deps.tabs.open).not.toHaveBeenCalled();
    });

    it('loads each page in a background tab and writes one file, then closes the tab', async () => {
      const deps = makeDeps({ collected: { links: LINKS, otherSites: 0 }, toastAnswers: ['start'] });
      const result = await createSaveFlow(deps).save(LINKED_TAB, { scope: 'links' });
      expect(result).toMatchObject({ status: 'saved', folderName: '2026-09-30 Docs library', pages: { saved: 2, total: 2 } });
      expect(deps.tabs.load.mock.calls.map((c) => c[1])).toEqual(['https://blog.ex.com/doc/1', 'https://blog.ex.com/doc/2']);
      expect(deps.page.capture).toHaveBeenCalledWith(99, { scope: 'page', mode: 'auto', redditMode: 'top' });
      expect(deps.tabs.close).toHaveBeenCalledWith(99);
      const written = deps.offscreen.write.mock.calls[0][0].capture;
      expect(written.markdown).toContain('## Core\n\n### One');
      expect(asks(deps).some((t) => t.text === 'Saving page 2 of 2 · Two')).toBe(true);
      expect(lastToast(deps)).toMatchObject({ tone: 'ok', text: expect.stringMatching(/^Saved 2 pages · [\d,]+ words · 2\/2 images$/) });
      expect(deps.settingsState.saved).toEqual({}); // not offered as "saved before" later
    });

    it('lists pages that redirect away (signed out) instead of saving the sign-in page', async () => {
      const load = vi.fn(async (_id, url) => (url.endsWith('/2') ? 'https://login.ex.com/' : url));
      const deps = makeDeps({ collected: { links: LINKS }, toastAnswers: ['start'], load });
      await createSaveFlow(deps).save(LINKED_TAB, { scope: 'links' });
      expect(deps.page.capture).toHaveBeenCalledTimes(1);
      expect(deps.offscreen.write.mock.calls[0][0].capture.markdown).toContain('[Two](https://blog.ex.com/doc/2): went to login.ex.com instead (signed out?)');
      expect(lastToast(deps)).toMatchObject({ tone: 'warn', text: expect.stringMatching(/^Saved 1 of 2 pages · 1 not saved \(listed at the end of the file\)/) });
    });

    it('gives up after five failures in a row', async () => {
      const many = Array.from({ length: 8 }, (_, i) => ({ url: `https://blog.ex.com/doc/${i}`, title: `P${i}`, path: [] }));
      const deps = makeDeps({ collected: { links: many }, toastAnswers: ['start'], load: vi.fn(async () => { throw new Error("it didn't finish loading in time"); }) });
      expect((await createSaveFlow(deps).save(LINKED_TAB, { scope: 'links' })).status).toBe('error');
      expect(deps.tabs.load).toHaveBeenCalledTimes(5);
      expect(deps.offscreen.write).not.toHaveBeenCalled();
      expect(deps.tabs.close).toHaveBeenCalledWith(99);
      expect(lastToast(deps).text).toBe("Nothing saved: the first 5 pages failed (it didn't finish loading in time).");
    });

    it("stops when asked and saves what's done", async () => {
      const deps = makeDeps({ collected: { links: LINKS }, toastAnswers: ['start', 'stop'] });
      const result = await createSaveFlow(deps).save(LINKED_TAB, { scope: 'links' });
      expect(result.pages).toEqual({ saved: 1, total: 1 });
      expect(deps.tabs.load).toHaveBeenCalledTimes(1);
    });

    it('explains what to do when the area has no links', async () => {
      const deps = makeDeps({ collected: { links: [], otherSites: 0 } });
      expect((await createSaveFlow(deps).save(LINKED_TAB, { scope: 'links' })).status).toBe('empty');
      expect(lastToast(deps).text).toMatch(/^No links to pages on this site in that area\. If folders are collapsed, expand them first/);
    });
  });
});
