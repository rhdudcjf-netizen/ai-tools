// Playwright 헬퍼: node browser.js <screenshot|pdf|text|html|check> <url> [out] [--full]
const { chromium } = require('playwright');

(async () => {
  const [action, url, out, ...rest] = process.argv.slice(2);
  const browser = await chromium.launch();
  try {
    if (action === 'check') { console.log('playwright ok', browser.version()); return; }
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => page.waitForLoadState('load'));
    if (action === 'screenshot') {
      const path = out || 'screenshot.png';
      await page.screenshot({ path, fullPage: rest.includes('--full') });
      console.log(path);
    } else if (action === 'pdf') {
      const path = out || 'page.pdf';
      await page.pdf({ path, format: 'A4', printBackground: true });
      console.log(path);
    } else if (action === 'text') {
      console.log(await page.innerText('body'));
    } else if (action === 'html') {
      console.log(await page.content());
    } else {
      throw new Error('unknown action ' + action);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
