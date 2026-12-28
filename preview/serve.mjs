import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), 'www');
const port = Number(process.env.ASTRIX_PREVIEW_PORT || 4173);
const host = '127.0.0.1';

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.wasm', 'application/wasm'],
  ['.onnx', 'application/octet-stream'],
  ['.txt', 'text/plain; charset=utf-8']
]);

function resolveRequestPath(requestUrl) {
  const url = new URL(requestUrl || '/', 'http://' + host);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (pathname.includes(String.fromCharCode(0))) return null;
  const candidate = resolve(root, '.' + pathname);
  const pathFromRoot = relative(root, candidate);
  if (pathFromRoot === '..' || pathFromRoot.startsWith('..' + sep) || pathFromRoot.startsWith(sep)) {
    return null;
  }
  return candidate;
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' });
    response.end('Method not allowed');
    return;
  }

  const filePath = resolveRequestPath(request.url);
  if (!filePath) {
    response.writeHead(400, { 'Cache-Control': 'no-store' });
    response.end('Invalid path');
    return;
  }

  try {
    let actualPath = filePath;
    const info = await stat(actualPath);
    if (info.isDirectory()) actualPath = resolve(actualPath, 'index.html');
    const body = await readFile(actualPath);
    response.writeHead(200, {
      'Content-Type': mimeTypes.get(extname(actualPath).toLowerCase()) || 'application/octet-stream',
      'Content-Length': body.byteLength,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    try {
      const shell = await readFile(resolve(root, 'index.html'));
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': shell.byteLength,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer'
      });
      response.end(request.method === 'HEAD' ? undefined : shell);
    } catch {
      response.writeHead(404, { 'Cache-Control': 'no-store' });
      response.end('Preview build files are missing. Re-extract the complete package.');
    }
  }
});

server.on('error', (error) => {
  console.error('Preview server failed:', error.message);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log('ASTRIX Pocket Worlds experimental build');
  console.log('Local only: http://' + host + ':' + port + '/?preview=city');
  console.log('Press Ctrl+C to stop. No production services are deployed by this server.');
});
