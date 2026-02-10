require('dotenv').config();
const express = require('express');
const passport = require('./config/passport');
const session = require('express-session');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth');
const secretsRoutes = require('./routes/secrets');
const adminRoutes = require('./routes/admin');
const auditRoutes = require('./routes/audit');

const app = express();



//session management
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000 //10min
  }
}));

app.use(passport.initialize());
app.use(passport.session());



//cors
/*app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin']
}));

app.use((req, res, next) => {
    if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
    }
    next();
});*/

//body parsing
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());


//requests logging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  //console.log('Real ip:', req.headers['x-real-ip'] || req.ip); 
  next();
});




app.use((req, res, next) => {
  console.log(`[${req.method}] ${req.url}`);
  console.log('Cookies received:', req.cookies);
  next();
});

app.use((req, res, next) => {
  console.log(`[${req.method}] ${req.url}`);
  next();
});


app.use('/api/auth', authRoutes);
app.use('/api/secrets', secretsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/audit', auditRoutes);




//health check
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'Secure Vault API'
  });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});


//404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});


//start server
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});