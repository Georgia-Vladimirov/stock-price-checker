
'use strict';

const https = require('https');
const crypto = require('crypto');

// Хранилище лайков: тикер -> набор анонимизированных IP
const likes = new Map();

function anonymizeIp(ip) {
  return crypto.createHash('sha256')
    .update(String(ip || 'unknown'))
    .digest('hex');
}

function getStockQuote(symbol) {
  return new Promise((resolve, reject) => {
    const url =
      `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${encodeURIComponent(symbol)}/quote`;

    const request = https.get(url, { timeout: 10000 }, (response) => {
      let body = '';

      response.setEncoding('utf8');

      response.on('data', chunk => {
        body += chunk;
      });

      response.on('end', () => {
        try {
          const data = JSON.parse(body);

          if (
            response.statusCode !== 200 ||
            !data.symbol ||
            !Number.isFinite(Number(data.latestPrice))
          ) {
            return reject(new Error('Invalid stock symbol or price'));
          }

          resolve({
            stock: String(data.symbol).toUpperCase(),
            price: Number(data.latestPrice)
          });
        } catch (error) {
          reject(error);
        }
      });
    });

    request.on('timeout', () => {
      request.destroy(new Error('Stock API timeout'));
    });

    request.on('error', reject);
  });
}

async function processStock(symbol, like, ip) {
  const quote = await getStockQuote(symbol);
  const stock = quote.stock;

  if (!likes.has(stock)) {
    likes.set(stock, new Set());
  }

  const stockLikes = likes.get(stock);

  if (like) {
    const anonymousIp = anonymizeIp(ip);
    stockLikes.add(anonymousIp);
  }

  return {
    stock,
    price: quote.price,
    likes: stockLikes.size
  };
}

module.exports = function (app) {
  app.route('/api/stock-prices').get(async function (req, res) {
    try {
      let stocks = req.query.stock;

      if (!stocks) {
        return res.status(400).json({ error: 'Stock parameter is required' });
      }

      if (!Array.isArray(stocks)) {
        stocks = [stocks];
      }

      if (stocks.length > 2 || stocks.length === 0) {
        return res.status(400).json({ error: 'Provide one or two stocks' });
      }

      const like = req.query.like === 'true';
      const ip = req.ip || req.socket.remoteAddress || 'unknown';

      const results = await Promise.all(
        stocks.map(stock => processStock(stock, like, ip))
      );

      if (results.length === 1) {
        return res.json({ stockData: results[0] });
      }

      const difference = results[0].likes - results[1].likes;

      const stockData = results.map(item => ({
        stock: item.stock,
        price: item.price,
        rel_likes: item.stock === results[0].stock
          ? difference
          : -difference
      }));

      return res.json({ stockData });

    } catch (error) {
      console.error('Stock API error:', error.message);
      return res.status(502).json({ error: 'Could not retrieve stock data' });
    }
  });
};
