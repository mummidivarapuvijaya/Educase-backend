const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const authRoutes = require('./routes/auth');

const app = express();

const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'https://yourdomain.com',
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Platform', 'X-Device-Id', 'X-App-Version'],
  exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
  maxAge: 86400
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  req.platform = req.headers['x-platform'] || 'web';
  req.deviceId = req.headers['x-device-id'] || null;
  req.appVersion = req.headers['x-app-version'] || null;
  req.userAgent = req.headers['user-agent'] || '';
  next();
});

app.use('/api/auth', authRoutes);

app.get('/api/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    platform: req.platform || 'web',
    database: {
      state: dbState,
      status: dbStates[dbState] || 'unknown',
      connected: dbState === 1,
      databaseName: mongoose.connection.db?.databaseName || 'N/A'
    },
    server: {
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    }
  });
});

app.get('/api/info', (req, res) => {
  res.json({
    success: true,
    api: {
      name: 'PopX API',
      version: '1.0.0',
      description: 'Cross-platform API for PopX application',
      endpoints: {
        auth: {
          signup: 'POST /api/auth/signup',
          login: 'POST /api/auth/login'
        },
        health: 'GET /api/health',
        info: 'GET /api/info'
      },
      supportedPlatforms: ['web', 'ios', 'android', 'desktop'],
      authentication: 'JWT Bearer Token',
      headers: {
        required: ['Content-Type'],
        optional: ['X-Platform', 'X-Device-Id', 'X-App-Version', 'Authorization']
      }
    }
  });
});

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/popx';

const connectDB = async () => {
  try {
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
  } catch (err) {
    // Connection error handled by error handlers
  }
};

connectDB();

const PORT = process.env.PORT || 5000;

mongoose.connection.on('error', (err) => {
  // Error logged by error handler
});

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: err.errors
    });
  }
  
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized access'
    });
  }
  
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    platform: req.platform || 'web',
    timestamp: new Date().toISOString()
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.path,
    method: req.method,
    platform: req.platform || 'web'
  });
});

app.listen(PORT, () => {
  // Server started
});
