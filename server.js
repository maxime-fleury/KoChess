// ============================================================
// KoChess – Bun HTTP Server
// Serves static files + stockfish WASM from node_modules
// ============================================================

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
  '.nnue': 'application/octet-stream',
};

const PORT = 3006;

Bun.serve({
  port: PORT,
  fetch(req) {
    const url = new URL(req.url);
    let pathname = url.pathname === '/' ? '/index.html' : url.pathname;

    // Map /stockfish/* to node_modules/stockfish/src/*
    if (pathname.startsWith('/stockfish/')) {
      const stockfishFile = pathname.replace('/stockfish/', '');
      const ext = stockfishFile.slice(stockfishFile.lastIndexOf('.'));
      return new Response(Bun.file(`node_modules/stockfish/src/${stockfishFile}`), {
        headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' },
      });
    }

    // Serve static files
    const filePath = `.${pathname}`;
    const file = Bun.file(filePath);
    const ext = pathname.slice(pathname.lastIndexOf('.'));

    return new Response(file, {
      headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' },
    });
  },
});

console.log(`🎮 KoChess running at http://localhost:${PORT}`);
