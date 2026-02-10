const db = require('../config/database');

class Policy {
    constructor() {
        this.cache = null;
        this.cacheTime = null;
        this.CACHE_TTL = 60 * 1000; // 60 sekundi
    }

    async getPolicies() {
        const now = Date.now();

    
        if (this.cache && this.cacheTime && (now - this.cacheTime) < this.CACHE_TTL) {
            return this.cache;
        }
        return await this.refreshCache();
    }

    
    async refreshCache() {
        try {
            const [rows] = await db.execute('SELECT * FROM security_policies LIMIT 1');

            if (!rows.length) {
                //security_policies tabela je prazna, koristi default
                this.cache = this.getDefaults();
            } else {
                const p = rows[0];
                this.cache = {
                    minPasswordLength: p.min_password_length,
                    rotationDays:      p.rotation_days,
                    sessionDuration:   p.session_duration,
                    maxLoginAttempts:  p.max_login_attempts,
                    lockoutDuration:   p.lockout_duration
                };
            }

            this.cacheTime = Date.now();
            return this.cache;

        } catch (error) {
            console.error('policy service — error reading from database:', error);
            return this.getDefaults();
        }
    }

    invalidateCache() {
        this.cache = null;
        this.cacheTime = null;
        console.log('Policy cache invalidated');
    }

    
    getDefaults() {
        return {
            minPasswordLength: 12,
            rotationDays:      90,
            sessionDuration:   900,
            maxLoginAttempts:  5,
            lockoutDuration:   3600
        };
    }
}

module.exports = new Policy();