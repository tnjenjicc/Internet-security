const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const rateLimitMiddleware = require('../middleware/rateLimit');


router.post('/register', authController.register);

router.post('/login', rateLimitMiddleware.loginLimiter,  authController.login);

router.post('/verify-mfa', authController.verifyMFA);

router.post('/setup-totp', authController.setupTOTP);

router.post('/refresh', authController.refreshToken);

router.post('/logout', authController.logout);

// OIDC 
router.get('/google', authController.googleAuth);

router.get('/google/callback', authController.googleCallback);

router.post('/setup-master-password', authController.setupMasterPassword);


router.get('/policies', async (req, res) => {
    try {
        const policies = await policyService.getPolicies();
        res.json({
            minPasswordLength: policies.minPasswordLength
        });
    } catch (error) {
        console.error('Get public policies error:', error);
        res.json({ minPasswordLength: 12 }); //vraca defaultni
    }
});
module.exports = router;

