const ext = globalThis.browser || globalThis.chrome;
const serverInput = document.getElementById('server');
const sendButton = document.getElementById('send');
const statusEl = document.getElementById('status');

function setStatus(message) {
  statusEl.textContent = message;
}

function cleanServer(raw) {
  let value = String(raw || '').trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return url.origin;
  } catch {
    return '';
  }
}

ext.storage.local.get({ serverUrl: '' }).then(({ serverUrl }) => {
  serverInput.value = serverUrl || '';
});

serverInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') sendButton.click();
});

sendButton.addEventListener('click', async () => {
  const server = cleanServer(serverInput.value);
  if (!server) {
    setStatus('Enter your mise address first, like http://192.168.1.20:3000.');
    return;
  }
  await ext.storage.local.set({ serverUrl: server });
  sendButton.disabled = true;
  setStatus('Reading this page…');
  try {
    const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No open page found.');
    if (tab.url && !/^https?:\/\//i.test(tab.url)) {
      throw new Error('Open a recipe page in this tab first.');
    }
    const [injection] = await ext.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        let out = '';
        const nodes = document.querySelectorAll('script[type="application/ld+json"]');
        for (let i = 0; i < nodes.length && !out; i += 1) {
          try {
            const data = JSON.parse(nodes[i].textContent || '');
            const stack = [data];
            while (stack.length && !out) {
              const node = stack.pop();
              if (!node || typeof node !== 'object') continue;
              if (Array.isArray(node)) {
                for (let k = 0; k < node.length; k += 1) stack.push(node[k]);
                continue;
              }
              const types = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
              const typeText = types.join(' ').toLowerCase();
              if (typeText.includes('recipe') && node.recipeIngredient) {
                const lines = [node.name || document.title, ''];
                if (node.description) lines.push(`${String(node.description).replace(/<[^>]+>/g, ' ')}\n`);
                lines.push('Ingredients');
                const ingredients = Array.isArray(node.recipeIngredient) ? node.recipeIngredient : [node.recipeIngredient];
                for (const ingredient of ingredients) lines.push(String(ingredient));
                lines.push('', 'Instructions');
                const walk = (value) => {
                  if (!value) return;
                  if (typeof value === 'string') {
                    lines.push(value);
                    return;
                  }
                  if (Array.isArray(value)) {
                    value.forEach(walk);
                    return;
                  }
                  if (value.itemListElement) walk(value.itemListElement);
                  else if (value.text) walk(value.text);
                  else if (value.name) walk(value.name);
                };
                walk(node.recipeInstructions || []);
                out = lines.join('\n');
              }
              if (!out && node['@graph']) stack.push(node['@graph']);
            }
          } catch {
            // Skip malformed data and try the next block.
          }
        }
        if (!out) {
          const main = document.querySelector('article') || document.querySelector('main') || document.body;
          out = (main ? main.innerText : document.body.innerText).replace(/\n{3,}/g, '\n\n').slice(0, 60000);
        }
        return out;
      }
    });
    const text = String(injection?.result || '').trim();
    if (!text) throw new Error('This page had no text to send.');
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    const pageUrl = /^https?:\/\//i.test(tab.url || '') ? tab.url : '';
    const url = `${server}/import#page=${encodeURIComponent(btoa(binary))}&url=${encodeURIComponent(pageUrl)}`;
    await ext.tabs.create({ url });
    window.close();
  } catch (error) {
    setStatus(error?.message || 'Could not send this page. Try again on the recipe page.');
    sendButton.disabled = false;
  }
});
