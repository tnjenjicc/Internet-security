const db = require('../config/database');
const auditLog = require('./auditLog');

class HoneypotService {

    async createHoneypots(count=10) {
        try {
            const honeypots = [];

            for(let i=0; i<count; i++) {
                const [result] = await db.execute(
                    `insert into secrets (owner_id, encrypted_data, name, description, is_honeypot)
                    values (?,?,?,?,?)`,
                    [
                        null, //nema vlasnika
                        `fake_encrypted_data_${i}_${Date.now()}`,
                        `Honeypot_${i}`,
                        'This is a honeypot secret for intrusion detection',
                        true
                    ]
                );
                honeypots.push(result.insertId);
                
            }
            console.log(`Created ${count} honeypot secrets`);
            return honeypots;
        } catch(error) {
            console.error('create honeypot error', error);
            return [];
        }
    }


    async checkAccess(secret, userId, ipAddress) {
    try {
      if (!secret.is_honeypot) {
        return false; 
      }

      console.log(`HONEYPOT TRIGGERED! User ${userId} attempted to access honeypot secret ${secret.id}`);


      await db.execute(
        'UPDATE users SET is_frozen = TRUE WHERE id = ?',
        [userId]
      );

      console.log(`Account ${userId} FROZEN due to honeypot access`);


      await auditLog.log({
        userId,
        action: 'HONEYPOT_TRIGGERED',
        secretId: secret.id,
        metadata: {
          method: 'DIRECT_ACCESS',
          secretName: secret.name,
          ipAddress
        },
        ipAddress
      });


      //await this.logHoneypotTrigger(userId, secret.id, ipAddress, 'DIRECT_ACCESS');


      return true; 

    } catch (error) {
      console.error('Check honeypot access error:', error);
      return false;
    }
  }

/*
  async logHoneypotTrigger(userId, secretId, ipAddress, method) {
    try {
      await db.execute(
        `INSERT INTO honeypot_triggers (user_id, secret_id, ip_address, trigger_method)
         VALUES (?, ?, ?, ?)`,
        [userId, secretId, ipAddress, method]
      );
    } catch (error) {
      console.error('Log honeypot trigger error:', error);
    }
  }*/

    async getTriggeredHoneypots() {
        try {
            const [triggers] = await db.execute(
                `select al.*, u.username, s.name as secret_name
                from audit_log al
                join users u on al.user_id = u.id
                left join secrets s on al.secret_id = s.id
                where al.action = 'HONEYPOT_TRIGGERED'
                order by al.timestamp desc`

            );
            return triggers;
        } catch(error) {
            console.error('Get triggered honeypots error:', error);
            return [];
        }
    }
}

module.exports = new HoneypotService();