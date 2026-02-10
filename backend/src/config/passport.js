const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('./database');
const crypto = require('crypto');

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      const [users] = await db.execute(
        'SELECT * FROM users WHERE google_id = ?',
        [profile.id]
      );

      if (users.length > 0) {
        return done(null, users[0]);
      }

      
      const dummyPublicKey = JSON.stringify({ 
        kty: 'RSA', 
        n: 'dummy', 
        e: 'AQAB' 
      });
      const dummyPrivateKey = crypto.randomBytes(32).toString('base64');
      
      const [result] = await db.execute(
        `INSERT INTO users (
          username, 
          password_hash, 
          public_key, 
          encrypted_private_key, 
          role,
          google_id,
          needs_password_setup
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          profile.emails[0].value,
          crypto.randomBytes(32).toString('hex'),
          dummyPublicKey,
          dummyPrivateKey,
          'developer',
          profile.id,
          true
        ]
      );

      const newUser = {
        id: result.insertId,
        username: profile.emails[0].value,
        google_id: profile.id,
        needs_password_setup: true
      };

      return done(null, newUser);
    } catch (error) {
      return done(error, null);
    }
  }
));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const [users] = await db.execute('SELECT * FROM users WHERE id = ?', [id]);
    done(null, users[0]);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;