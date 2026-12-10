import { describe, it, expect, beforeEach } from 'vitest';
import { collectLinks } from '../src/lib/links.js';

const PAGE = 'https://docs.ex.com/library?view=tree';

describe('collectLinks', () => {
  beforeEach(() => {
    // Shaped like a documentation tree: folders are list items with a nested list of pages.
    document.body.innerHTML = `<div id="tree"><ul>
      <li><span>Core</span><ul>
        <li><span>Account Portal</span><ul>
          <li><a href="/doc/1">Customer Portal - Make A Payment</a></li>
          <li><a href="/doc/2?utm_source=menu">Customer Portal  -  Setup</a></li>
        </ul></li>
        <li><span>Online Order</span><ul>
          <li><a href="https://docs.ex.com/doc/3"><img alt="">Online Order</a></li>
          <li><a href="/doc/1#top">Make A Payment again</a></li>
        </ul></li>
      </ul></li>
      <li><a href="/doc/4">Top-level page</a></li>
      <li><a href="#section">Anchor</a> <a href="javascript:void(0)">Script</a> <a href="mailto:a@b.c">Mail</a></li>
      <li><a href="https://youtube.com/watch?v=1">Video elsewhere</a></li>
      <li><a href="/library?view=tree">This page</a></li>
    </ul></div>`;
  });

  it('keeps same-site links in page order with the folders they sit under', () => {
    const { links } = collectLinks(document.getElementById('tree'), PAGE);
    expect(links).toEqual([
      { url: 'https://docs.ex.com/doc/1', title: 'Customer Portal - Make A Payment', path: ['Core', 'Account Portal'] },
      { url: 'https://docs.ex.com/doc/2?utm_source=menu', title: 'Customer Portal - Setup', path: ['Core', 'Account Portal'] },
      { url: 'https://docs.ex.com/doc/3', title: 'Online Order', path: ['Core', 'Online Order'] },
      { url: 'https://docs.ex.com/doc/4', title: 'Top-level page', path: [] },
    ]);
  });

  it('counts links to other sites instead of following them', () => {
    expect(collectLinks(document.getElementById('tree'), PAGE).otherSites).toBe(1);
  });

  it('reads folders from ARIA trees too', () => {
    document.body.innerHTML = `<div role="tree" id="t"><div role="treeitem"><span>Billing</span>
      <div role="group"><div role="treeitem"><a href="/doc/9">Pre-Billing Overview</a></div></div></div></div>`;
    expect(collectLinks(document.getElementById('t'), PAGE).links[0].path).toEqual(['Billing']);
  });

  it('finds nothing when the titles are not links', () => {
    document.body.innerHTML = '<ul id="t"><li onclick="go(1)">Page one</li></ul>';
    expect(collectLinks(document.getElementById('t'), PAGE)).toEqual({ links: [], otherSites: 0 });
  });
});
