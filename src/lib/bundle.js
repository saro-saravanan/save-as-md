import { countWords } from './assemble.js';
import { stripTracking } from './urls.js';

const MAX_LEVEL = 6;
const FENCE = /^\s*(```|~~~)/;
const HEADING = /^(#{1,6})(\s+)(.*)$/;
const norm = (s) => s.replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// Combines the pages saved from a list of links into one capture that the normal writer can save:
// the folders of the list become headings, each page sits under its folder, and the pages that
// couldn't be saved are listed at the end. Image placeholders are renumbered into one sequence.
export function combineCaptures(entries, { title, url, site, now = new Date() }) {
  const images = [];
  const out = [];
  const toc = [];
  let openPath = [];
  for (const { link, capture } of entries) {
    // Open the folders this page sits under that aren't open already.
    let same = 0;
    while (same < openPath.length && same < link.path.length && openPath[same] === link.path[same]) same++;
    for (let d = same; d < link.path.length; d++) {
      out.push(`${'#'.repeat(Math.min(d + 2, MAX_LEVEL))} ${link.path[d]}`, '');
      toc.push(`${'  '.repeat(d)}- ${link.path[d]}`);
    }
    openPath = link.path;

    const level = Math.min(link.path.length + 2, MAX_LEVEL);
    toc.push(`${'  '.repeat(link.path.length)}- ${link.title}${capture ? '' : ' *(not saved)*'}`);
    out.push(`${'#'.repeat(level)} ${link.title}`, '', `Source: <${stripTracking(link.url)}>`, '');
    if (!capture) {
      out.push('*This page could not be saved. See "Pages not saved" at the end.*', '');
      continue;
    }
    const offset = images.length;
    for (const img of capture.images) images.push({ ...img, index: img.index + offset });
    const body = capture.markdown.replace(/__IMG_(\d+)__/g, (_m, i) => `__IMG_${Number(i) + offset}__`);
    out.push(nestBody(body, level, link.title), '');
  }

  const failed = entries.filter((e) => !e.capture);
  if (failed.length) {
    out.push('## Pages not saved', '');
    for (const { link, error } of failed) out.push(`- [${link.title}](${link.url}): ${error}`);
    out.push('');
  }
  const savedCount = entries.length - failed.length;
  const intro = `${savedCount} of ${entries.length} pages linked from <${stripTracking(url)}>, saved by SaveMD.`;
  const markdown = [intro, '', '## Contents', '', ...toc, '', ...out].join('\n').trim();
  return {
    title,
    meta: { title, source: stripTracking(url), site, saved: now.toISOString() },
    markdown,
    images,
    // What SaveMD followed, in place of a single page's HTML.
    source: { ext: 'json', text: JSON.stringify(entries.map(({ link, error }) => ({ ...link, ...(error && { error }) })), null, 2) },
    modeUsed: 'links',
    wordCount: countWords(markdown),
    pages: { saved: savedCount, total: entries.length },
  };
}

// Moves a page's own headings so its top level sits just below the page's title heading, leaves
// code blocks alone, and drops the page's first heading when it only repeats the title.
export function nestBody(markdown, level, title) {
  const lines = markdown.split('\n');
  let inFence = false;
  let first = true;
  const kept = [];
  for (const line of lines) {
    if (FENCE.test(line)) inFence = !inFence;
    const m = !inFence && HEADING.exec(line);
    if (m && first && norm(m[3]) === norm(title)) {
      first = false;
      continue;
    }
    if (line.trim()) first = false;
    kept.push({ line, heading: m || null });
  }
  const levels = kept.filter((k) => k.heading).map((k) => k.heading[1].length);
  const shift = levels.length ? level + 1 - Math.min(...levels) : 0;
  return kept
    .map(({ line, heading }) => (heading ? `${'#'.repeat(Math.min(Math.max(heading[1].length + shift, 1), MAX_LEVEL))}${heading[2]}${heading[3]}` : line))
    .join('\n')
    .trim();
}
