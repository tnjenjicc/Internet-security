const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middleware/auth')

router.use(authMiddleware.authenticateToken);
router.use(authMiddleware.requireAdmin);




router.get('/users', adminController.getAllUsers);
router.put('/users/:id/freeze', adminController.freezeUser);
router.put('/users/:id/unfreeze', adminController.unfreezeUser);
router.delete('/users/:id', adminController.deleteUser);

router.get('/policies', adminController.getSecurityPolicies);
router.put('/policies', adminController.updateSecurityPolicies);

router.post('/honeypots/create', adminController.createHoneypots);
router.get('/honeypots/triggers', adminController.getHoneypotTriggers);

router.get('/blocked-ips', adminController.getBlockedIPs);
router.post('/unblock-ip', adminController.unblockIP);
router.get('/token-abuse', adminController.getTokenAbuseAttempts);


//sql injection test endpoint
if (process.env.ENABLE_SQLI_TEST === 'true') {
    router.get('/test-sqli', adminController.sqlInjectionTest);
}

module.exports = router;

