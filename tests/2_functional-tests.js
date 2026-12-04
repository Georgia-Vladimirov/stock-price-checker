
'use strict';

const chai = require('chai');
const chaiHttp = require('chai-http');
const server = require('../server');

const assert = chai.assert;
chai.use(chaiHttp);

suite('Functional Tests', function () {
  this.timeout(60000);

  let firstLikeCount;

  test('1. Viewing one stock', function (done) {
    chai.request(server)
      .get('/api/stock-prices')
      .query({ stock: 'goog' })
      .end((err, res) => {
        if (err) return done(err);

        assert.equal(res.status, 200);
        assert.equal(res.body.stockData.stock, 'GOOG');
        assert.isNumber(res.body.stockData.price);
        assert.isNumber(res.body.stockData.likes);
        done();
      });
  });

  test('2. Viewing one stock and liking it', function (done) {
    chai.request(server)
      .get('/api/stock-prices')
      .query({ stock: 'goog', like: 'true' })
      .end((err, res) => {
        if (err) return done(err);

        assert.equal(res.status, 200);
        assert.equal(res.body.stockData.stock, 'GOOG');
        assert.isNumber(res.body.stockData.likes);

        firstLikeCount = res.body.stockData.likes;
        done();
      });
  });

  test('3. Viewing the same stock and liking it again', function (done) {
    chai.request(server)
      .get('/api/stock-prices')
      .query({ stock: 'goog', like: 'true' })
      .end((err, res) => {
        if (err) return done(err);

        assert.equal(res.status, 200);
        assert.equal(res.body.stockData.likes, firstLikeCount);
        done();
      });
  });

  test('4. Viewing two stocks', function (done) {
    chai.request(server)
      .get('/api/stock-prices')
      .query({ stock: ['goog', 'amzn'] })
      .end((err, res) => {
        if (err) return done(err);

        assert.equal(res.status, 200);
        assert.isArray(res.body.stockData);
        assert.lengthOf(res.body.stockData, 2);
        assert.equal(res.body.stockData[0].stock, 'GOOG');
        assert.equal(res.body.stockData[1].stock, 'AMZN');
        assert.isNumber(res.body.stockData[0].rel_likes);
        assert.isNumber(res.body.stockData[1].rel_likes);
        done();
      });
  });

  test('5. Viewing two stocks and liking them', function (done) {
    chai.request(server)
      .get('/api/stock-prices')
      .query({ stock: ['goog', 'amzn'], like: 'true' })
      .end((err, res) => {
        if (err) return done(err);

        assert.equal(res.status, 200);
        assert.isArray(res.body.stockData);
        assert.lengthOf(res.body.stockData, 2);

        const first = res.body.stockData[0].rel_likes;
        const second = res.body.stockData[1].rel_likes;

        assert.isNumber(first);
        assert.isNumber(second);
        assert.equal(first, -second);
        done();
      });
  });
});
