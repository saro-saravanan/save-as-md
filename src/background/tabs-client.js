// The background tab that "Save every page linked in an area" loads each page in, so pages that
// need the person's sign-in or draw themselves with JavaScript are saved the way they appear.
export function createTabsClient(api, { timeoutMs = 45000, sameDocumentMs = 4000 } = {}) {
  return {
    async open() {
      return (await api.tabs.create({ url: 'about:blank', active: false })).id;
    },
    // Navigates and resolves with the address the tab ended up at (a redirect to a sign-in page shows here).
    load(tabId, url) {
      return new Promise((resolve, reject) => {
        let started = false;
        const done = (fn) => {
          clearTimeout(timer);
          clearTimeout(quiet);
          api.tabs.onUpdated.removeListener(onUpdated);
          api.tabs.onRemoved.removeListener(onRemoved);
          fn();
        };
        const onUpdated = async (id, change) => {
          if (id !== tabId) return;
          if (change.status === 'loading') started = true;
          if (!started || change.status !== 'complete') return;
          // A new tab's own about:blank can finish after navigation was requested; keep waiting past it.
          const tab = await api.tabs.get(tabId).catch(() => null);
          if (tab?.url && !tab.url.startsWith('about:')) done(() => resolve(tab.url));
        };
        const onRemoved = (id) => {
          if (id === tabId) done(() => reject(new Error('the tab SaveMD was using was closed')));
        };
        const timer = setTimeout(() => done(() => reject(new Error("it didn't finish loading in time"))), timeoutMs);
        // A link that only changes the #fragment of an app's address never reports "loading".
        const quiet = setTimeout(async () => {
          if (started) return;
          const tab = await api.tabs.get(tabId).catch(() => null);
          if (tab?.status === 'complete') done(() => resolve(tab.url));
        }, sameDocumentMs);
        api.tabs.onUpdated.addListener(onUpdated);
        api.tabs.onRemoved.addListener(onRemoved);
        api.tabs.update(tabId, { url }).catch((err) => done(() => reject(err)));
      });
    },
    async close(tabId) {
      await api.tabs.remove(tabId).catch(() => {});
    },
  };
}
