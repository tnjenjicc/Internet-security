const db = require('../config/database');
const auditLog = require('../services/auditLog');
const honeypot = require('../services/honeypot');
const policy = require('../services/policy');

exports.getAllUsers = async (req, res) => {
    console.log('GET ALL USERS CALLED');
    //console.log('req.user:', req.user);
    try {
        const [users] = await db.execute(
            'select id, username, role, is_frozen, created_at, public_key from users order by id asc'
        );
        const formattedUsers = users.map(user => ({
            id: user.id,
            username: user.username,
            role: user.role,
            isFrozen: user.is_frozen,
            createdAt: user.created_at,
            publicKey: user.public_key, 
        }));

        console.log(`Found ${formattedUsers.length} users`);
        console.log('First user public key exists:', !!formattedUsers[0]?.publicKey);

        res.json({ users: formattedUsers });
       
    } catch(error) {
        console.error('Get users error:', error);
        res.status(500).json({error: 'Failed to get users'});
    }
};

exports.freezeUser = async (req, res) => {
    try {
        const userId = req.params.id;

        await db.execute('update users set is_frozen = true where id = ?', [userId]);

        await auditLog.log({
            userId: req.user.userId,
            action: 'USER_FROZEN',
            metadata: { targetUserId: userId},
            ipAddress: req.ip
        });
        res.json({message: 'User frozen succressfully'});
    } catch(error) {
        console.error('Freeze user errror:', error);
        res.status(500).json({error: 'Failed to freeze use'});
    }
}

exports.unfreezeUser = async (req, res) => {
    try {
        const userId = req.params.id;

        await db.execute('update users set is_frozen = false where id = ?', [userId]);

        await auditLog.log({
            userId: req.user.userId,
            action: 'USER_UNFROZEN',
            metadata: { targetUserId: userId},
            ipAddress: req.ip
        });
        res.json({message: 'User unfrozen succressfully'});
    } catch(error) {
        console.error('Unfreeze user error:', error);
        res.status(500).json({error: 'Failed tp unfreeze user'});
    }
};

exports.deleteUser = async (req, res) => {
    try {
        const userId = req.params.id;

        if(parseInt(userId) == req.user.userId) {
            return res.status(400).json({ error: 'Cannot delete your own account'});
        }

        await db.execute('delete from users where id = ?', [userId]);

        await auditLog.log({
            userId: req.user.userId,
            action: 'USER_DELETED',
            metadata: { targetUserId: userId},
            ipAddress: req.ip
        });
        res.json({message: 'User feleted succressfully'});
    } catch(error) {
        console.error('Delete user error:', error);
        res.status(500).json({error: 'Failed to delete user'});
    }
};









exports.getSecurityPolicies = async (req, res) => {
    try {
    const [rows] = await db.execute(
      'select * from security_policies limit 1'
    );

    if (!rows.length) {
      return res.json({ policies: {} });
    }

    const p = rows[0];

    res.json({
      policies: {
        id: p.id,
        minPasswordLength: p.min_password_length,
        rotationDays: p.rotation_days,
        sessionDuration: p.session_duration,
        maxLoginAttempts: p.max_login_attempts,
        lockoutDuration: p.lockout_duration,
        updatedAt: p.updated_at
      }     
    });
    } catch(error) {
        console.error('Get policies error:', error);
        res.status(500).json({error: 'Failed to get policies'});
    }
};

exports.updateSecurityPolicies = async (req, res) => {
  try {
    const { min_password_length, rotation_days, session_duration, max_login_attempts, lockout_duration } = req.body;

    await db.execute(
      `UPDATE security_policies 
       SET min_password_length = ?, rotation_days = ?, session_duration = ?, 
           max_login_attempts = ?, lockout_duration = ?
       WHERE id = 1`,
      [min_password_length, rotation_days, session_duration, max_login_attempts, lockout_duration]
    );

    policy.invalidateCache();
    
    await auditLog.log({
      userId: req.user.userId,
      action: 'POLICIES_UPDATED',
      metadata: { min_password_length, rotation_days },
      ipAddress: req.ip
    });

    res.json({ message: 'Policies updated successfully' });
  } catch (error) {
    console.error('Update policies error:', error);
    res.status(500).json({ error: 'Failed to update policies' });
  }
};





exports.getHoneypotTriggers = async (req, res) => {
    try {
        const triggers = await honeypot.getTriggeredHoneypots();
        res.json({ triggers });
    } catch(error) {
        console.error('Get triggers error:', error);
        res.status(500).json({error: 'Failed to get triggers'});
    }
}

exports.createHoneypots = async (req, res) => {
    try {
        const {count} = req.body;
        const honeypots = await honeypot.createHoneypots(count || 5);
        
        await auditLog.log({
            userId: req.user.userId,
            action: 'HONEYPOTS_CREATED',
            metadata: { count: honeypot.length },
            ipAddress: req.ip
        });
        res.json({message: 'Honeypots created', honeypots});

    } catch(error) {
        console.error('Create honeypots error:', error);
        res.status(500).json({error: 'Failed to create honeypots'});
    }
}







exports.getBlockedIPs = async (req, res) => {
  try {
    const [blocked] = await db.execute(
      `SELECT * FROM blocked_ips 
       WHERE blocked_until > NOW() 
       ORDER BY blocked_at DESC`
    );

    res.json({ blockedIPs: blocked });

  } catch (error) {
    console.error('Get blocked IPs error:', error);
    res.status(500).json({ error: 'Failed to get blocked IPs' });
  }
};

exports.unblockIP = async (req, res) => {
  try {
    const { ipAddress } = req.body;

    await db.execute(
      'DELETE FROM blocked_ips WHERE ip_address = ?',
      [ipAddress]
    );

    await auditLog.log({
      userId: req.user.userId,
      action: 'IP_UNBLOCKED',
      metadata: { ipAddress },
      ipAddress: req.ip
    });

    res.json({ message: 'IP unblocked' });

  } catch (error) {
    console.error('Unblock IP error:', error);
    res.status(500).json({ error: 'Failed to unblock IP' });
  }
};


exports.getTokenAbuseAttempts = async (req, res) => {
  try {
    const [attempts] = await db.execute(
      `SELECT ip_address, token_type, COUNT(*) as count, 
              MAX(attempt_time) as last_attempt
       FROM token_abuse_attempts 
       WHERE attempt_time > DATE_SUB(NOW(), INTERVAL 24 HOUR)
       GROUP BY ip_address, token_type
       ORDER BY count DESC
       LIMIT 100`
    );

    res.json({ attempts });

  } catch (error) {
    console.error('Get token abuse attempts error:', error);
    res.status(500).json({ error: 'Failed to get attempts' });
  }
};






exports.sqlInjectionTest = async (req, res) => {
  if (process.env.ENABLE_SQLI_TEST !== 'true') {
    return res.status(403).json({ 
      error: 'SQL Injection test endpoint is disabled' 
    });
  }

  console.log('SQL INJECTION TEST ENDPOINT CALLED');
  console.log('THIS IS A VULNERABLE ENDPOINT - FOR TESTING ONLY!');

  try {
    const { search } = req.query;
    const userId = req.user.userId;

    if (!search) {
      return res.status(400).json({ 
        error: 'Missing search parameter',
        usage: '/api/admin/test-sqli?search=test'
      });
    }

    console.log(`SQL Injection attempt with search: "${search}"`);

    //NAMJERNO RANJIV KOD - NE KORISTI PREPARED STATEMENTS
    const query = `SELECT * FROM secrets WHERE name LIKE '%${search}%'`;
    
    console.log(`EXECUTING VULNERABLE QUERY: ${query}`);

    const [results] = await db.execute(query);

    

    const honeypotAccessed = results.some(secret => secret.is_honeypot === 1);

    if (honeypotAccessed) {
      console.log(`HONEYPOT TRIGGERED! User ${userId} accessed honeypot via SQL injection`);

      //freeze korisnikov account
      await db.execute(
        'UPDATE users SET is_frozen = TRUE WHERE id = ?',
        [userId]
      );

      //log u audit
      await auditLog.log({
        userId,
        action: 'HONEYPOT_TRIGGERED',
        metadata: { 
          method: 'SQL_INJECTION_TEST',
          query: search,
          honeypotSecrets: results.filter(s => s.is_honeypot).map(s => s.id)
        },
        ipAddress: req.ip
      });

      //crati gresku i freeze nalog
      return res.status(403).json({ 
        error: 'Access denied',
        message: 'Your account has been frozen due to suspicious activity',
        honeypotTriggered: true
      });
    }

    //log successful query 
    await auditLog.log({
      userId,
      action: 'SQLI_TEST_EXECUTED',
      metadata: { query: search, resultsCount: results.length },
      ipAddress: req.ip
    });

    res.json({
      message: 'sql injection test executed',
      query: query,
      resultsCount: results.length,
      results: results.map(s => ({
        id: s.id,
        name: s.name,
        isHoneypot: s.is_honeypot
      }))
    });

  } catch (error) {
    console.error('sql injection test error:', error);
    
    //log failed attwmpt
    await auditLog.log({
      userId: req.user.userId,
      action: 'SQLI_TEST_FAILED',
      metadata: { 
        error: error.message,
        sqlState: error.sqlState,
        errno: error.errno
      },
      ipAddress: req.ip
    });

    res.status(500).json({ 
      error: 'SQL query failed',
      details: error.message 
    });
  }
};