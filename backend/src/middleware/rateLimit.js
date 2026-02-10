const rateLimit = require('express-rate-limit');
const Redis = require('ioredis');
const policy = require('../services/policy');

const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  password: process.env.REDIS_PASSWORD
});

redis.on('error', (err) => {
  console.error('Redis error:', err);
});

redis.on('connect', () => {
  console.log('Redis connected');
});




exports.loginLimiter = async (req, res, next) => {
  const ip = req.ip;
  const key = `login_attempts:${ip}`;

  try {
    //policies from policu service
    const policies = await policy.getPolicies();
    const MAX_ATTEMPTS   = policies.maxLoginAttempts;  
    const LOCKOUT_SECONDS = policies.lockoutDuration;   

    //check if IP is blocked
    const blocked = await redis.get(`blocked:${ip}`);
    if (blocked) {
      return res.status(429).json({
        error: 'Too many failed login attempts. Try again later.',
        blockedUntil: blocked
      });
    }

    //gt current attempts
    const attempts = await redis.incr(key);
    
    //set expiry on first attempt
    if (attempts === 1) {
      await redis.expire(key, 60); // 60 sekundi window za brojanje pokušaja  
    }

    //block if too many attempts
    if (attempts > MAX_ATTEMPTS) {
      const blockUntil = Date.now() + LOCKOUT_SECONDS * 1000;
      await redis.set(`blocked:${ip}`, blockUntil, 'EX', LOCKOUT_SECONDS);
      
      console.log(`IP ${ip} blocked — ${attempts} pokušaja, limit ${MAX_ATTEMPTS}, lockout ${LOCKOUT_SECONDS}s`);

      return res.status(429).json({
        error: `Too many failed login attempts. Account locked for ${LOCKOUT_SECONDS / 60} minute(s).`,
        blockedUntil: blockUntil
      });
    }

    next();
  } catch (error) {
    console.error('Rate limit error:', error);
    //dont block on redis errors - sistem nastavlja
    next();
  }
};

//general api rate limiter
exports.apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, //15 min
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

//strict rate limiter for sensitive operations
exports.strictLimiter = rateLimit({
  windowMs: 60 * 1000, ///1 min
  max: 10,
  message: 'Too many requests, please slow down',
});

module.exports.redis = redis;