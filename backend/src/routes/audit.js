const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const auditLog = require('../services/auditLog');

router.use(authMiddleware.authenticateToken);


//get all logs (admin only)
router.get('/all', authMiddleware.requireAdmin, async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const logs = await auditLog.getAllLogs(limit);
        res.json({logs});
    } catch(error) {
        console.error('Get all logs error:', error);
        res.status(500).json({error: 'Failed to get logs'});
    }
})

//verify audit log integrity (admin only)
router.get('/verify', authMiddleware.requireAdmin, async (req, res) => {
    try {
        const result = await auditLog.verifyIntegrity();
        res.json({result});
    } catch(error) {
        console.error('Verify integrity error:', error);
        res.status(500).json({error: 'Failed to verify integrity'});
    }
})

module.exports = router;