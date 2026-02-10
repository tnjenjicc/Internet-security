const crypto = require('crypto');
const db = require('../config/database');
const {v4: uuidv4} = require('uuid'); 

class AuditLog {
    async log(data) {
        try {
            const { userId, action, secretId, metadata, ipAddress } = data;

            //get previous log entry hash
            const [prevLog] = await db.execute(
                'select hash from audit_log order by timestamp desc limit 1'
            );

            const previousHash = prevLog.length > 0 ? prevLog[0].hash : '0'.repeat(64);

            //create log entry
            const logEntry = {
                id: uuidv4(),
                timestamp: Date.now(),
                userId: userId || null,
                action,
                secretId: secretId || null,
                metadata: metadata ? JSON.stringify(metadata) : null,
                ipAddress: ipAddress || null,
                previousHash
            };

            //calculate hash of current entry
            const hashInput = JSON.stringify({
                id: logEntry.id,
                timestamp: logEntry.timestamp,
                userId: logEntry.userId,
                action: logEntry.action,
                secretId: logEntry.secretId,
                metadata: logEntry.metadata,
                ipAddress: logEntry.ipAddress,
                previousHash: logEntry.previousHash
            });

            logEntry.hash = crypto.createHash('sha256').update(hashInput).digest('hex');

            //insert into db
            await db.execute(
                `insert into audit_log
                (id, timestamp, user_id, action, secret_id, metadata, ip_address, previous_hash, hash)
                values (?,?,?,?,?,?,?,?,?)`,
                [
                    logEntry.id,
                    logEntry.timestamp,
                    logEntry.userId,
                    logEntry.action,
                    logEntry.secretId,
                    logEntry.metadata,
                    logEntry.ipAddress,
                    logEntry.previousHash,
                    logEntry.hash

                ]
            );

            return logEntry;
        } catch(error) {    
            console.error('Audit log error:', error);
        }
    }

    //verify integrity of audit log chain
    async verifyIntegrity() {
        try {
            const [logs] = await db.execute(
                `select * from audit_log
                order by timestamp asc`
            );

            if(logs.length === 0) {
                return { valid: true, message: 'No logs to verify'};
            }

            for (let i = 1; i < logs.length; i++) {
                const current = logs[i];
                const previous = logs[i - 1];

                //check if previous hash matches
                if(current.previous_hash !== previous.hash) {
                    return{
                        valid: false,
                        message: `Chain broken at log ${current.id}`,
                        corruptedLog: current
                    };
                }

                //recalculate hash
                const hashInput = JSON.stringify({
                    id: current.id,
                    timestamp: current.timestamp,
                    userId: current.user_id,
                    action: current.action,
                    secretId: current.secret_id,
                    metadata: current.metadata,
                    ipAddress: current.ip_address,
                    previousHash: current.previous_hash
                });

                 console.log(`\n=== Verifying log ${current.id} ===`);
                console.log('Hash input string:', hashInput);
                console.log('Stored hash:', current.hash);

                const calculateHash = crypto.createHash('sha256').update(hashInput).digest('hex');

                if(calculateHash !== current.hash) {
                    return {
                        valid: false,
                        message: `Hash mismatch at log ${current.id}`,
                        corruptedLog: current
                    };
                }


            }
            return {
                    valid: true,
                    message: 'Audit log integrity verified',
                    totalLogs: logs.length
            };
        } catch(error) {
            console.log('Verify integrity error:', error);
            return { valid: false, message: 'Verification failed', error: error.message};
        }
    }

    async getUserLogs(userId, limit = 50) {
        try {
            const [logs] = await db.execute(
                `select * from audit_log
                where user_id = ?
                order by timestamp desc
                limit ?`,
                [userId, limit]
            );
            return logs;
        } catch(error) {
            console.log('Get user logs error:', error);
            return [];
        }
    }

    async getAllLogs(limit = 100) {
        try {
            limit = Number(limit);
            if (isNaN(limit) || limit <= 0 || limit > 1000) {
                limit = 100;
            }

            const [rows] = await db.execute(
                `select * from audit_log
                order by timestamp desc
                limit ${limit}`
            );

            const logs = rows.map(row => ({
                id: row.id,
                timestamp: row.timestamp,
                userId: row.user_id,
                action: row.action,
                secretId: row.secret_id,
                metadata: row.metadata,
                ipAddress: row.ip_address
            }));

            return logs;
        } catch(error) {
            console.log('Get all logs error:', error);
            return [];
        }
    }
}

module.exports = new AuditLog();