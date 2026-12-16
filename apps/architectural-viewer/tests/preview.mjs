import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

export const chromeOptions = process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH }
  : { channel: process.env.BROWSER_CHANNEL || 'chrome' }

export async function serveViewer(browser) {
  if (process.env.VIEWER_URL) return new URL(process.env.VIEWER_URL).origin
  const server = await preview({
    root: fileURLToPath(new URL('../', import.meta.url)),
    logLevel: 'error',
    preview: { host: '127.0.0.1', port: 0, open: false },
  })
  browser.once('disconnected', () => void server.close())
  return 'http://127.0.0.1:' + server.httpServer.address().port
}

export function checkRequests(page, baseURL, errors) {
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (/^https?:$/.test(url.protocol) && url.origin !== baseURL) {
      errors.push('Unexpected external request ' + request.url())
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
}
