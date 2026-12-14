const express = require('express');
const { createHash } = require('node:crypto');
const router = express.Router();
const redisClient = require('../config/redis.js');
const Product = require('../models/Product.js');

const CATALOG_COORDINATES = { lat: 12.9716, lon: 77.5946 };
const normalizedProductList = (data) =>
  data?.data?.products ?? data?.products;
const searchText = (value) =>
  typeof value === 'string' ? value : value?.name || value?.label || '';

const cacheProductsInDatabase = async (data, query, platform) => {
  const products = normalizedProductList(data);
  if (!Array.isArray(products) || products.length === 0) return;

  const normalizedQuery = query.toLowerCase();
  const operations = new Map();

  products.forEach((product) => {
    if (!product || typeof product !== 'object' || Array.isArray(product)) return;

    const rawId = product.id ?? product.productId ?? product._id;
    const externalId = rawId == null
      ? createHash('sha256').update(JSON.stringify(product)).digest('hex')
      : String(rawId);
    const category = searchText(product.category);
    const brand = searchText(product.brand);

    operations.set(externalId, {
      updateOne: {
        filter: { platform, externalId },
        update: {
          $set: {
            name: searchText(product.name || product.title || product.productName),
            category,
            brand,
            rawData: product,
          },
          $addToSet: { queryTerms: normalizedQuery },
        },
        upsert: true,
      },
    });
  });

  if (operations.size === 0) return;

  try {
    await Product.bulkWrite([...operations.values()], { ordered: false });
  } catch (error) {
    console.error('Product database cache write error:', error);
  }
};

const findCachedProducts = async (query, platform) => {
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const queryPattern = new RegExp(escapedQuery, 'i');
  const cachedProducts = await Product.find({
    platform,
    $or: [
      { queryTerms: query.toLowerCase() },
      { name: queryPattern },
      { category: queryPattern },
      { brand: queryPattern },
    ],
  })
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean();

  return cachedProducts.map((product) => product.rawData);
};

const respondWithDatabaseProducts = async (res, query, platform) => {
  const products = await findCachedProducts(query, platform);
  if (products.length === 0) return false;

  res.json({ products });
  return true;
};

router.get('/search', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const productPlatform = String(
    req.query.platform === undefined ? 'BlinkIt' : req.query.platform
  );

  try {
    if (!query) {
      return res.status(400).json({
        message: 'A search query is required',
      });
    }

    const params = new URLSearchParams({
      q: query,
      lat: String(CATALOG_COORDINATES.lat),
      lon: String(CATALOG_COORDINATES.lon),
      platform: productPlatform,
    });

    const cacheKey = `products:search:${createHash('sha256')
      .update(params.toString())
      .digest('hex')}`;

    if (redisClient.isReady) {
      try {
        const cached = await redisClient.get(cacheKey);
        if (cached) {
          try {
            await redisClient.persist(cacheKey);
          } catch (error) {
            console.error('Product cache persistence error:', error);
          }

          const cachedData = JSON.parse(cached);
          try {
            const existingProduct = await Product.exists({
              platform: productPlatform,
              queryTerms: query.toLowerCase(),
            });
            if (!existingProduct) {
              await cacheProductsInDatabase(cachedData, query, productPlatform);
            }
          } catch (error) {
            console.error('Product database cache lookup error:', error);
          }
          return res.json(cachedData);
        }
      } catch (error) {
        console.error('Product cache read error:', error);
      }
    }

    if (!process.env.QUICKCOMMERCE_API_KEY) {
      if (await respondWithDatabaseProducts(res, query, productPlatform)) return;
      return res.status(500).json({
        message: 'Product search is not configured',
      });
    }

    const response = await fetch(
      `https://api.quickcommerceapi.com/v1/search?${params}`,
      {
        headers: {
          'X-API-Key': process.env.QUICKCOMMERCE_API_KEY,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (await respondWithDatabaseProducts(res, query, productPlatform)) return;
      return res.status(response.status).json({
        message: data.message || 'Product API request failed',
        details: data,
      });
    }

    if (!Array.isArray(normalizedProductList(data))) {
      if (await respondWithDatabaseProducts(res, query, productPlatform)) return;
    }

    if (redisClient.isReady) {
      try {
        await redisClient.set(cacheKey, JSON.stringify(data));
      } catch (error) {
        console.error('Product cache write error:', error);
      }
    }

    await cacheProductsInDatabase(data, query, productPlatform);
    return res.json(data);
  } catch (error) {
    console.error('Product search error:', error);

    try {
      if (!res.headersSent && await respondWithDatabaseProducts(res, query, productPlatform)) return;
    } catch (cacheError) {
      console.error('Product database fallback error:', cacheError);
    }

    return res.status(500).json({
      message: 'Unable to fetch products',
    });
  }
});

module.exports = router;