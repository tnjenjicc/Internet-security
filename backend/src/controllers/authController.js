const bcrypt = require('bcrypt');
const db = require('../config/database');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const jwt = require('jsonwebtoken');
const auditLog = require('../services/auditLog');
const passport = require('../config/passport');
const policy = require('../services/policy');


const JWT_SECRET = process.env.JWT_SECRET;
const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY;
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY;


//helper
function parseExpiry(expiry) {
    if (!expiry) return 15 * 60 * 1000;

    const num = Number(expiry);
    if (!isNaN(num)) return num * 1000;   // 900 s=> 900000 ms

    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 15 * 60 * 1000;

    const value = parseInt(match[1]);
    const unit  = match[2];

    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        case 'd': return value * 24 * 60 * 60 * 1000;
        default:  return 15 * 60 * 1000;
    }
}

//helper
function getAccessTokenExpiry(sessionDurationSeconds) {
    if (sessionDurationSeconds && sessionDurationSeconds > 0) {
        return `${sessionDurationSeconds}s`;   // npr 900s
    }
    return ACCESS_TOKEN_EXPIRY || '15m';
}






exports.register = async (req, res) => {
    console.log(req.body);
    try {
        const {username, passwordHash, publicKey, encryptedPrivateKey, role} = req.body;

        //validation
        if(!username || !passwordHash || !publicKey || !encryptedPrivateKey) {
            return res.status(400).json({error: 'Missing required fields'});
        }

        //hash password for server side authentication
        const serverrHashPassword = await bcrypt.hash(passwordHash, 12);

        //insert user
        const [result] = await db.execute(
            'insert into users(username, password_hash, public_key, encrypted_private_key, role) values (?,?,?,?,?)',
            [username, serverrHashPassword, publicKey, encryptedPrivateKey, role || 'developer']
        );

        await auditLog.log({
            userId: result.insertId,
            action: 'USER_REGISTERED',
            ipAddress: req.ip
        });

        res.status(201).json({
            message: 'User regostered successfully',
            userId: result.insertId
        });
        

    } catch(error) {
        console.error('Registration error: ', error);
        /*if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Username already exists' });
        }*/
       res.status(500).json({error: 'Registration failed'});
    }
};

//login, prvi korak-username/password
exports.login = async(req, res) => {
    try {
        const {username, passwordHash} = req.body;

        //find user
        const[users] = await db.execute(
            'select * from users where username = ?',
            [username]
        );
        if(users.length === 0) {
            return res.status(401).json({error: 'Invalid credentials'});
        }
        const user = users[0];


        //check if account is frozen
        if(user.is_frozen) {
            await auditLog.log({
                userId: user.id,
                action: 'LOGIN_FROZEN_ACCOUNT',
                ipAddress: req.ip
            });
            return res.status(403).json({error: 'Accpunt is frozen. Contact administrator'});
        }

        //verify password
       const isValid = await bcrypt.compare(passwordHash, user.password_hash);
        if(!isValid) {
            await auditLog.log({
                userId: user.id,
                action: 'LOGIN_FAILED',
                ipAddress: req.ip
            });
            return res.status(401).json({error: 'Invalid credentials'});
        }


        //generate temporary session token for mfa
        const tempToken = jwt.sign(
            { userId: user.id, step: 'mfa'},
            JWT_SECRET,
            {expiresIn: '5m'}
        );

        res.json({
            message: 'Password verified',
            mfaRequired: true,
            tempToken,
            totpEnabled: !!user.totp_secret
        });
    } catch(error) {
        console.error('Login error: ', error);
        res.status(500).json({error: 'Login failed'});
    }
};

//setup totp
exports.setupTOTP = async (req, res) => {
    try {
        const { tempToken} = req.body;

        //verify temp token
        const decoded = jwt.verify(tempToken,   JWT_SECRET);
        if(decoded.step !== 'mfa') {
            return res.status(400).json({error: 'Invalid token'});
        }

        //generate totp secret
        const secret = speakeasy.generateSecret({
            name: `SecureVault (${decoded.userId})`,
            length:32

        });

        //generate qr code
        const qrCode = await QRCode.toDataURL(secret.otpauth_url);

        //save secret to db
        await db.execute(
            'update users set totp_secret = ? where id = ?',
            [secret.base32, decoded.userId]
        );

        res.json({
            secret: secret.base32,
            qrCode
        });
    } catch(error) {
        console.error('TOTP setup error: ', error);
        res.status(500).json({error: 'TOTP setup failed'});
    }
};


exports.verifyMFA = async(req, res) => {
  //console.log('verifyMFA ENDPOINT HIT');
  try {
    const {tempToken, totpCode} = req.body;

    if (!tempToken || !totpCode) {
      return res.status(400).json({error: 'Missing required fields'});
    }

    //vrify temp token
    const decoded = jwt.verify(tempToken, JWT_SECRET);
    
    //checkk if this is setup verificatipn or regular mfa
    const isSetupVerification = decoded.step === 'verify-totp-setup';
    
    if (!['mfa', 'verify-totp-setup'].includes(decoded.step)) {
      return res.status(400).json({error: 'Invalid token'});
    }

    //get user
    const[users] = await db.execute(
      'SELECT * FROM users WHERE id=?',
      [decoded.userId]
    );
    
    if(users.length === 0) {
      return res.status(401).json({error: 'User not found'});
    }
    
    const user = users[0];
    
    if(!user.totp_secret) {
      return res.status(400).json({error: 'TOTP not configured'});
    }

    //verifz TOTP code
    const verified = speakeasy.totp.verify({
      secret: user.totp_secret,
      encoding:'base32',
      token: totpCode,
      window: 2
    });

    if(!verified) {
      await auditLog.log({
        userId: user.id,
        action: isSetupVerification ? 'TOTP_SETUP_FAILED' : 'MFA_FAILED',
        ipAddress: req.ip
      });
      return res.status(401).json({error: 'Invalid TOTP code'});
    }


    const policies = await policy.getPolicies();  //iz servisa
    const accessExpiry  = getAccessTokenExpiry(policies.sessionDuration);
    const refreshExpiry = REFRESH_TOKEN_EXPIRY;

    //generate access and refresh tokens
    const accessToken = jwt.sign(
      {
        userId: user.id,
        username: user.username,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: accessExpiry}
    );
    
    const refreshToken = jwt.sign(
      {
        userId: user.id,
        type: 'refresh'
      },
      JWT_SECRET,
      { expiresIn: refreshExpiry }
    );

    //set httpOnly cookies
    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: policies.sessionDuration * 1000  //iz baze u ms
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: parseExpiry(refreshExpiry)
    });

    await auditLog.log({
      userId: user.id,
      action: isSetupVerification ? 'TOTP_SETUP_SUCCESS' : 'LOGIN_SUCCESS',
      ipAddress: req.ip
    });

    console.log('MFA verification successful!');
    
    res.json({
      message: isSetupVerification ? 'TOTP setup completed' : 'Login successful',
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        publicKey: user.public_key,
        encryptedPrivateKey: user.encrypted_private_key
      }
    });
    
  } catch(error) {
    console.error('MFA verification error: ', error);
    res.status(500).json({error: 'MFA verification failed'});
  }
};

//refresh token
exports.refreshToken = async(req, res) => {
    try {
        const {refreshToken} = req.cookies;

        if(!refreshToken) {
            return res.status(401).json({error: 'No refresh token'});
        }


        const decoded = jwt.verify(refreshToken, JWT_SECRET);
        if(decoded.type !== 'refresh') {
            return res.status(401).json({error: 'Invalid token type'});
        }


        const[users] = await db.execute(
            'select * from users where id=?',
            [decoded.userId]
        );
        if(users.length === 0) {
            return res.status(401).json({error: 'Invalis user'});
        }
        const user = users[0];

        //cita session duration iz baze
        const policies = await policy.getPolicies();
        const accessExpiry = getAccessTokenExpiry(policies.sessionDuration);

        const accessToken = jwt.sign(
            {
            userId: user.id,
            username: user.username,
            role: user.role
            },
            JWT_SECRET,
            {
                expiresIn: accessExpiry
            }
        );

        res.cookie('accessToken', accessToken,
            {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: policies.sessionDuration * 1000 //iz baze u ms
            }
        );

        res.json({ message: 'Token refreshed' });

    } catch(error) {
        console.error('Token refresh error: ', error);
        res.status(401).json({error: 'Token refresh failed'});
    }
};

//Logout
exports.logout = async (req, res) => {
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');
  res.json({ message: 'Logged out successfully' });
};








exports.googleAuth = passport.authenticate('google', {
  scope: ['profile', 'email']
});

exports.googleCallback = (req, res, next) => {
  const frontendUrl = process.env.FRONTEND_URL;
  
  passport.authenticate('google', { session: false }, async (err, user) => {
    if (err || !user) {
      console.error('Gooogle auth error:', err);
      return res.redirect(`${frontendUrl}/login?error=google_auth_failed`);
    }

    try {
      console.log('Google auth successful for uder:', user.id);
      
      //check user details
      const [userDetails] = await db.execute(
        'SELECT * FROM users WHERE id = ?',
        [user.id]
      );
      
      const fullUser = userDetails[0];

      //Check if user needs to setup master password (Google OAuth first time)
      if (fullUser.needs_password_setup) {
        console.log('User needs to setup master password');
        const tempToken = jwt.sign(
          { 
            userId: user.id, 
            step: 'setup-password',
            username: fullUser.username 
          },
          JWT_SECRET,
          { expiresIn: '15m' }
        );
        
        return res.redirect(`${frontendUrl}/setup-password?token=${tempToken}`);
      }

      //check if user nweds TOTP setup
      if (!fullUser.totp_secret) {
        console.log('User needs TOTP setup');
        const tempToken = jwt.sign(
          { userId: user.id, step: 'setup-totp', username: fullUser.username },
          JWT_SECRET,
          { expiresIn: '10m' }
        );
        
        return res.redirect(`${frontendUrl}/login?token=${tempToken}&setupTotp=true`);
      }

      //User has everything -needs MFA verification
      console.log('User needs MFA verification');
      const tempToken = jwt.sign(
        { userId: user.id, step: 'mfa', username: fullUser.username },
        JWT_SECRET,
        { expiresIn: '5m' }
      );

      return res.redirect(`${frontendUrl}/login?token=${tempToken}`);
    } catch (error) {
      console.error('Google callback processing error:', error);
      return res.redirect(`${frontendUrl}/login?error=auth_processing_failed`);
    }
  })(req, res, next);
};





exports.setupMasterPassword = async (req, res) => {
  try {
    const { tempToken, masterPassword, encryptedPrivateKey, publicKey } = req.body;

    //verify temp token
    const decoded = jwt.verify(tempToken, JWT_SECRET);
    if (decoded.step !== 'setup-password') {
      return res.status(400).json({ error: 'Invalid token' });
    }

    //Hash password for server
    const serverHashPassword = await bcrypt.hash(masterPassword, 12);

    //Update user with real crypto keys
    await db.execute(
      `UPDATE users 
       SET password_hash = ?, 
           public_key = ?, 
           encrypted_private_key = ?,
           needs_password_setup = FALSE
       WHERE id = ?`,
      [serverHashPassword, publicKey, encryptedPrivateKey, decoded.userId]
    );

    await auditLog.log({
      userId: decoded.userId,
      action: 'MASTER_PASSWORD_SETUP',
      ipAddress: req.ip
    });

    //generate TOTP secret
    const secret = speakeasy.generateSecret({
      name: `SecureVault (${decoded.userId})`,
      length: 32
    });

    //Generate qr code
    const qrCode = await QRCode.toDataURL(secret.otpauth_url);

    //Save TOTP secret to db
    await db.execute(
      'UPDATE users SET totp_secret = ? WHERE id = ?',
      [secret.base32, decoded.userId]
    );

    //create temp token for TOTP verification
    const totpToken = jwt.sign(
      { 
        userId: decoded.userId, 
        step: 'verify-totp-setup',
        username: decoded.username 
      },
      JWT_SECRET,
      { expiresIn: '10m' }
    );

    //Return QR code and secret to frontend
    res.json({
      message: 'Master password set successfully',
      totpToken,
      qrCode: qrCode,           //qr code as data url
      secret: secret.base32     // secret for manual entry
    });

  } catch (error) {
    console.error('Master password setup error:', error);
    res.status(500).json({ error: 'Master password setup failed' });
  }
};