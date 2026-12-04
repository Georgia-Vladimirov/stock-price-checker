
'use strict';

const crypto = require('crypto');

const likesStore = new Map();
const stockCache = new Map();
const CACHE_TIME = 15000;

function anonymizeIP(ip) {
  return crypto
    .createHash('sha256')
    .update(ip || 'unknown')
    .digest('hex');
}

async function getStockData(symbol) {
  const ticker = String(symbol).trim().toUpperCase();

  if (!/^[A-Z]{1,5}$/.test(ticker)) {
    throw new Error('Invalid stock symbol');
  }

  const cached = stockCache.get(ticker);

  if (cached && Date.now() - cached.time < CACHE_TIME) {
    return cached.data;
  }

  const url =
    `https://stock-price-checker-proxy.freecodecamp.rocks/v1/stock/${ticker.toLowerCase()}/quote`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error('Stock API error: ' + response.status);
  }

  const data = await response.json();

  if (
  !data ||
  typeof data !== 'object' ||
  data === null ||
  typeof data.latestPrice !== 'number' ||
  !data.symbol
) {
  throw new Error('Invalid stock data for ' + ticker);
}

  const result = {
    stock: data.symbol,
    price: data.latestPrice
  };

  stockCache.set(ticker, {
    data: result,
    time: Date.now()
  });

  return result;
}

module.exports = function (app) {
  app.route('/api/stock-prices')
    .get(async (req, res) => {
      try {
        let stocks = req.query.stock;

        if (!stocks) {
          return res.status(400).json({
            error: 'Stock symbol is required'
          });
        }

        if (!Array.isArray(stocks)) {
          stocks = [stocks];
        }

        if (stocks.length > 2) {
          return res.status(400).json({
            error: 'Maximum two stocks allowed'
          });
        }

        const like = req.query.like === 'true';
        const anonymousIP = anonymizeIP(req.ip || 'unknown');

        const results = await Promise.all(
          stocks.map(async (symbol) => {
            const stock = await getStockData(symbol);
            const ticker = stock.stock.toUpperCase();

            if (!likesStore.has(ticker)) {
              likesStore.set(ticker, new Set());
            }

            const users = likesStore.get(ticker);

            if (like) {
              users.add(anonymousIP);
            }

            return {
              stock: stock.stock,
              price: stock.price,
              likes: users.size
            };
          })
        );

        if (results.length === 1) {
          return res.json({
            stockData: results[0]
          });
        }

        const difference = results[0].likes - results[1].likes;

        return res.json({
          stockData: results.map((stock, index) => ({
            stock: stock.stock,
            price: stock.price,
            rel_likes: index === 0 ? difference : -difference
          }))
        });

      } catch (error) {
        console.error('Stock API error:', error.message);

        return res.status(500).json({
          error: 'Unable to retrieve stock prices'
        });
      }
    });
};
