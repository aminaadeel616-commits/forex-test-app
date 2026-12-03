// Chalane ka tareeqa: TWELVE_API_KEY=apni_key node server.js   (Node 18+)
const http = require('http');
const fs = require('fs');
const path = require('path');

const KEY = process.env.TWELVE_API_KEY; // key yahan code mein NA likhein
const C = ['EUR','GBP','AUD','NZD','USD','CAD','CHF','JPY'];
const PAIRS = C.flatMap((a, i) => C.slice(i + 1).map(b => `${a}/${b}`)); // 28 pairs
const cache = new Map();

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function candles(pair) {
  const hit = cache.get(pair);
  if (hit && Date.now() - hit.at < 30000) return hit.data;
  const url = 'https://api.twelvedata.com/time_series?interval=1min&outputsize=120&timezone=UTC'
    + `&symbol=${encodeURIComponent(pair)}&apikey=${KEY}`;
  const j = await (await fetch(url)).json();
  if (!j.values) throw new Error(j.message || 'Data nahi mila');
  const data = j.values.reverse().map(v => ({
    t: Date.parse(v.datetime.replace(' ', 'T') + 'Z'), o: +v.open, c: +v.close
  }));
  cache.set(pair, { at: Date.now(), data });
  return data;
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  try {
    if (u.pathname === '/') return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html');
    if (u.pathname === '/api/pairs') return send(res, 200, PAIRS);
    if (u.pathname === '/api/candles') {
      const pair = u.searchParams.get('pair');
      if (!PAIRS.includes(pair)) return send(res, 400, { error: 'Ghalat pair' });
      if (!KEY) return send(res, 500, { error: 'TWELVE_API_KEY set nahi hai' });
      return send(res, 200, await candles(pair));
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    send(res, 502, { error: e.message.split(KEY || '\0').join('***') });
  }
}).listen(process.env.PORT || 3000, () => console.log('App chal rahi hai'));
