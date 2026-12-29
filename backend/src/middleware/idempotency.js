const IdempotencyRecord = require('../models/IdempotencyRecord');

/**
 * Prevent duplicate mutations when a client retries an interrupted POST request
 * with the same X-Idempotency-Key header.
 */
async function idempotencyGuard(req, res, next) {
  const key = req.headers['x-idempotency-key'];
  if (!key || typeof key !== 'string' || !key.trim() || !req.user) {
    return next();
  }

  const normalizedKey = key.trim();
  const pathKey = req.baseUrl + req.path;

  try {
    const existing = await IdempotencyRecord.findOne({
      key: normalizedKey,
      user: req.user._id,
      method: req.method,
      path: pathKey,
    }).lean();

    if (existing) {
      return res.status(existing.statusCode).json({
        ...existing.responseBody,
        idempotentReplay: true,
      });
    }

    const originalJson = res.json.bind(res);
    res.json = async (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          await IdempotencyRecord.create({
            key: normalizedKey,
            user: req.user._id,
            method: req.method,
            path: pathKey,
            statusCode: res.statusCode,
            responseBody: body,
          });
        } catch (_err) {
          // Ignore duplicate race if two identical requests arrive simultaneously
        }
      }
      return originalJson(body);
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { idempotencyGuard };
