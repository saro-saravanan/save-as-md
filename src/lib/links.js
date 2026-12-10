import { absolutize, normalizeForDedupe } from './urls.js';

const LIST = 'ul, ol, [role="group"], [role="tree"]';
const isList = (el) => el.matches(LIST);
const isItem = (el) => el.tagName === 'LI' || el.getAttribute('role') === 'treeitem';
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

// The links inside a picked area (a documentation tree, a sidebar, a table of contents), in page
// order, each with the folders it sits under. A folder is a list item whose nested list holds the
// link: "Core › Account Portal › Make a payment" gives path ['Core', 'Account Portal'].
// Only links on the page's own site are kept; the rest are counted so the notice can say so.
export function collectLinks(root, pageUrl) {
  const host = hostOf(pageUrl);
  const seen = new Set([normalizeForDedupe(pageUrl)]);
  const links = [];
  let otherSites = 0;
  for (const a of root.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href').trim();
    if (!href || href.startsWith('#') || /^(javascript|mailto|tel):/i.test(href)) continue;
    const url = absolutize(href, pageUrl);
    if (!/^https?:/i.test(url)) continue;
    const key = normalizeForDedupe(url);
    if (seen.has(key)) continue;
    seen.add(key);
    if (hostOf(url) !== host) {
      otherSites++;
      continue;
    }
    links.push({ url, title: clean(a.textContent) || clean(a.getAttribute('title')) || url, path: folderPath(a, root) });
  }
  return { links, otherSites };
}

function folderPath(link, root) {
  const path = [];
  let crossedList = false;
  for (let el = link.parentElement; el; el = el.parentElement) {
    if (isList(el)) crossedList = true;
    else if (isItem(el) && crossedList) {
      const label = itemLabel(el);
      if (label) path.unshift(label);
      crossedList = false;
    }
    if (el === root) break;
  }
  return path;
}

// A folder item's own text, without the pages listed under it.
function itemLabel(item) {
  const copy = item.cloneNode(true);
  for (const list of copy.querySelectorAll(LIST)) list.remove();
  return clean(copy.textContent).slice(0, 120);
}

export function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}
