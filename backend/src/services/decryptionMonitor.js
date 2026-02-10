const db = require('../config/database');
const auditLog = require('./auditLog');

class DecryptionMonitor {
  async logFailedDecryption(userId, secretId, ipAddress) {
    try {
      await db.execute(
        `INSERT INTO failed_decryptions (user_id, secret_id, ip_address) 
         VALUES (?, ?, ?)`,
        [userId, secretId, ipAddress]
      );

      
      
      await this.checkThreshold(userId, ipAddress);

    } catch (error) {
      console.error('Log failed decryption error:', error);
    }
  }


  
  async checkThreshold(userId, ipAddress) {
    try {
      //count failed attempts in last 10 minutes
      const [attempts] = await db.execute(
        `SELECT COUNT(*) as count 
         FROM failed_decryptions 
         WHERE user_id = ? 
         AND attempt_time > DATE_SUB(NOW(), INTERVAL 10 MINUTE)`,
        [userId]
      );

      const attemptCount = attempts[0].count;
      const THRESHOLD = 5; //max 5 failed attemptss

      if (attemptCount >= THRESHOLD) {
        console.log(`User ${userId} exceeded decryption threshold (${attemptCount} attempts)`);

        //freeze account
        await db.execute(
          'UPDATE users SET is_frozen = TRUE WHERE id = ?',
          [userId]
        );

        await auditLog.log({
          userId,
          action: 'ACCOUNT_FROZEN_DECRYPTION_ABUSE',
          metadata: { 
            attemptCount, 
            threshold: THRESHOLD,
            ipAddress 
          },
          ipAddress
        });

        console.log(`Account ${userId} FROZEN due to decryption abuse`);
        return true;
      }

      return false;

    } catch (error) {
      console.error('check threshold error:', error);
      return false;
    }
  }


  

  async getFailedAttempts(userId) {
    try {
      const [attempts] = await db.execute(
        `SELECT * FROM failed_decryptions 
         WHERE user_id = ? 
         ORDER BY attempt_time DESC 
         LIMIT 50`,
        [userId]
      );
      return attempts;
    } catch (error) {
      console.error('Get failed attempts error:', error);
      return [];
    }
  }
}

module.exports = new DecryptionMonitor();