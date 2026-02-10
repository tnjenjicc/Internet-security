const express = require('express');
const router = express.Router();
const secretController = require('../controllers/secretsController');
const authMiddleware = require('../middleware/auth');


router.use(authMiddleware.authenticateToken);


router.use((req, res, next) => {
  console.log('SECRETS ROUTER HIT');
  console.log('req.user:', req.user);
  next();
});



router.post('/', secretController.createSecret);
router.get('/', secretController.getSecrets);
router.get('/users-for-sharing', secretController.getUsersForSharing);
router.get('/shared', secretController.getSharedSecrets);
router.get('/:id', secretController.getSecretById);
router.put('/:id', secretController.updateSecret);
router.delete('/:id', secretController.deleteSecret);
router.post('/:id/share', secretController.shareSecret);
router.post('/:id/failed-decryption', secretController.reportFailedDecryption);

module.exports = router;