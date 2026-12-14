// Практична робота №14 (Варіант 1 — Погодний дашборд)
// Найпростіший локальний сервер на вбудованому модулі Node.js `http`:
// 1) Роздає статичні файли клієнтського застосунку (index.html, script.js, css/style.css тощо)
//    на одному порту (http://localhost:3000), що уникає проблем CORS при локальній розробці.
// 2) Віддає JSON-дані збережених міст через власні ендпоінти:
//    - GET /api/cities
//    - GET /api/cities/:id (або 404 у форматі JSON, якщо місто не знайдено)

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PROJECT_ROOT = path.resolve(__dirname, '..');
const CITIES_DATA_PATH = path.join(__dirname, 'data', 'cities.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function loadCitiesFromDisk() {
  try {
    const raw = fs.readFileSync(CITIES_DATA_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Помилка читання cities.json:', err.message);
    return [];
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(payload, null, 2));
}

function serveStaticFile(reqUrlPath, res) {
  let cleanPath = decodeURIComponent(reqUrlPath.split('?')[0]);
  if (cleanPath === '/' || cleanPath === '') {
    cleanPath = '/index.html';
  }

  const resolvedPath = path.resolve(PROJECT_ROOT, '.' + cleanPath);

  // Захист від path traversal поза межі кореня проєкту
  if (!resolvedPath.startsWith(PROJECT_ROOT + path.sep) && resolvedPath !== PROJECT_ROOT) {
    sendJson(res, 403, { error: 'Доступ заборонено' });
    return;
  }

  fs.stat(resolvedPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendJson(res, 404, { error: `Ресурс «${cleanPath}» не знайдено` });
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Внутрішня помилка сервера під час читання файлу' });
      }
    });
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  // GET /api/cities — повертає повний локальний масив збережених міст
  if (method === 'GET' && pathname === '/api/cities') {
    const cities = loadCitiesFromDisk();
    sendJson(res, 200, cities);
    return;
  }

  // GET /api/cities/:id — повертає одне місто за id або статус 404
  const cityDetailMatch = pathname.match(/^\/api\/cities\/([^/]+)$/);
  if (method === 'GET' && cityDetailMatch) {
    const requestedId = decodeURIComponent(cityDetailMatch[1]);
    const cities = loadCitiesFromDisk();
    const city = cities.find(item => String(item.id) === requestedId);

    if (!city) {
      sendJson(res, 404, { error: `Місто з ідентифікатором «${requestedId}» не знайдено` });
      return;
    }

    sendJson(res, 200, city);
    return;
  }

  // Невідомий /api/* маршрут — повертаємо 404 у JSON
  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: `Ендпоінт «${pathname}» не знайдено` });
    return;
  }

  // Роздача статичних файлів фронтенду
  if (method === 'GET' || method === 'HEAD') {
    serveStaticFile(pathname, res);
    return;
  }

  sendJson(res, 405, { error: `Метод ${method} не підтримується` });
});

server.listen(PORT, () => {
  console.log(`Сервер запущено на http://localhost:${PORT}`);
  console.log(`Ендпоінти API: GET http://localhost:${PORT}/api/cities та GET http://localhost:${PORT}/api/cities/:id`);
});
