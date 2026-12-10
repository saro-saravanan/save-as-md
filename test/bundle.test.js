import { describe, it, expect } from 'vitest';
import { combineCaptures, nestBody } from '../src/lib/bundle.js';

const link = (n, path) => ({ url: `https://docs.ex.com/doc/${n}`, title: `Page ${n}`, path });
const capture = (markdown, images = []) => ({ markdown, images });
const img = (index, url) => ({ index, url, data: null, ext: null, alt: '' });

describe('combineCaptures', () => {
  const entries = [
    { link: link(1, ['Core', 'Account Portal']), capture: capture('# Page 1\n\nPay here ![a](__IMG_0__)', [img(0, 'https://docs.ex.com/a.png')]) },
    { link: link(2, ['Core', 'Account Portal']), capture: capture('Setup text ![b](__IMG_0__) ![c](__IMG_1__)', [img(0, 'https://docs.ex.com/b.png'), img(1, 'https://docs.ex.com/c.png')]) },
    { link: link(3, ['Core', 'Online Order']), error: 'went to login.ex.com instead (signed out?)' },
    { link: link(4, []), capture: capture('## Details\n\nTop text') },
  ];
  const doc = combineCaptures(entries, { title: 'Documentation', url: 'https://docs.ex.com/library', site: 'Docs', now: new Date('2026-12-10T12:00:00Z') });

  it('nests pages under their folders as headings', () => {
    expect(doc.markdown).toContain('## Core\n\n### Account Portal\n\n#### Page 1\n\nSource: <https://docs.ex.com/doc/1>\n\nPay here');
    expect(doc.markdown).toContain('#### Page 2');
    expect(doc.markdown).toContain('### Online Order\n\n#### Page 3');
    expect(doc.markdown.match(/^## Core$/gm)).toHaveLength(1);
    expect(doc.markdown).toContain('## Page 4\n\nSource: <https://docs.ex.com/doc/4>\n\n### Details');
  });

  it('starts with a table of contents and ends with the pages it could not save', () => {
    expect(doc.markdown).toMatch(/^3 of 4 pages linked from <https:\/\/docs\.ex\.com\/library>, saved by SaveMD\./);
    expect(doc.markdown).toContain('## Contents\n\n- Core\n  - Account Portal\n    - Page 1\n    - Page 2\n  - Online Order\n    - Page 3 *(not saved)*\n- Page 4');
    expect(doc.markdown).toMatch(/## Pages not saved\n\n- \[Page 3\]\(https:\/\/docs\.ex\.com\/doc\/3\): went to login\.ex\.com instead \(signed out\?\)$/);
    expect(doc.pages).toEqual({ saved: 3, total: 4 });
  });

  it('numbers every image once across all pages', () => {
    expect(doc.images.map((i) => [i.index, i.url])).toEqual([[0, 'https://docs.ex.com/a.png'], [1, 'https://docs.ex.com/b.png'], [2, 'https://docs.ex.com/c.png']]);
    expect(doc.markdown).toContain('![a](__IMG_0__)');
    expect(doc.markdown).toContain('![b](__IMG_1__) ![c](__IMG_2__)');
  });

  it('records what it followed as the source', () => {
    expect(doc.source.ext).toBe('json');
    expect(JSON.parse(doc.source.text)[2]).toMatchObject({ url: 'https://docs.ex.com/doc/3', error: expect.stringMatching(/signed out/) });
    expect(doc.meta).toMatchObject({ title: 'Documentation', source: 'https://docs.ex.com/library', saved: '2026-12-10T12:00:00.000Z' });
  });
});

describe('nestBody', () => {
  it("puts the page's top headings just below its title, capped at level 6, and skips code blocks", () => {
    expect(nestBody('## A\n\n```\n# not a heading\n```\n\n#### B', 4, 'Title')).toBe('##### A\n\n```\n# not a heading\n```\n\n###### B');
  });
  it('drops a first heading that repeats the title', () => {
    expect(nestBody('# **Title**\n\nText\n\n# Title', 2, 'title')).toBe('Text\n\n### Title');
  });
});
