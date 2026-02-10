const jwt = require('jsonwebtoken');

const db = require('../config/database');
const JWT_SECRET = process.env.JWT_SECRET;

//helper - get real ip from nginx headers
function getRealIP(req) {
  return req.headers['x-real-ip'] ||        //nginx header
         req.headers['x-forwarded-for']?.split(',')[0] ||  //proxy chain
         req.ip ||                            //express default
         req.connection.remoteAddress;        //fallback
}




async function isIPBlocked(ip) {
  try {
    const [blocked] = await db.execute(
      `SELECT * FROM blocked_ips 
       WHERE ip_address = ? 
       AND blocked_until > NOW()`,
      [ip]
    );
    return blocked.length > 0;
  } catch (error) {
    console.error('Check ip blocked error:', error);
    return false;
  }
}



async function logTokenAbuse(ip, type) {
  try {
    await db.execute(
      'INSERT INTO token_abuse_attempts (ip_address, token_type) VALUES (?, ?)',
      [ip, type]
    );

    const [attempts] = await db.execute(
      `SELECT COUNT(*) as count 
       FROM token_abuse_attempts 
       WHERE ip_address = ? 
       AND attempt_time > DATE_SUB(NOW(), INTERVAL 5 MINUTE)`,
      [ip]
    );

    const attemptCount = attempts[0].count;
    const THRESHOLD = 10;

    if (attemptCount >= THRESHOLD) {
      const blockUntil = new Date(Date.now() + 60 * 60 * 1000);
      await db.execute(
        `INSERT INTO blocked_ips (ip_address, reason, blocked_until) 
         VALUES (?, ?, ?) 
         ON DUPLICATE KEY UPDATE 
         blocked_until = VALUES(blocked_until)`,
        [ip, `Token abuse: ${attemptCount} attempts`, blockUntil]
      );
      console.log(`ip: ${ip} blocked until ${blockUntil}`);
    }
  } catch (error) {
    console.error('Log token abuse error:', error);
  }
}


exports.authenticateToken = async (req, res, next) => {
  const ip = getRealIP(req); 
  
  
  req.realIP = ip;

  if (await isIPBlocked(ip)) {
    console.log(`blocked IP attempted access: ${ip}`);
    return res.status(403).json({ 
      error: 'Your ip has been bloxked due to suspicious activity' 
    });
  }

  const token = req.cookies.accessToken;

  if (!token) {
    return res.status(401).json({ error: 'No tokwn provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      await logTokenAbuse(ip, 'expired');
      return res.status(401).json({ error: 'Token expired' });
    }

    if (error.name === 'JsonWebTokenError') {
      await logTokenAbuse(ip, 'invalid');
      return res.status(403).json({ error: 'Invalid token' });
    }

    await logTokenAbuse(ip, 'malformed');
    return res.status(403).json({ error: 'Token verification failed' });
  }
};

//check if user is admin
exports.requireAdmin = (req, res, next) => {
    if(req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required.'});
    }
    next();
}

//check if user is team lead or admin
exports.requireTeamLead = (req, res, next) => {
    if(req.user.role !== 'team_lead' && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Team Lead access required.'});
    }
    next();
}