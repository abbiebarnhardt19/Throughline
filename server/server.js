require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const medRoutes = require('./routes/medLogs');
const symptomRoutes = require('./routes/symptomLogs');
const userRoutes = require('./routes/users');
const authRoutes = require('./routes/authRoutes');

const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');


const app = express();
const PORT = process.env.PORT || 5000;

//list of routes, used for error handling
const API_ROUTES = {
  auth: [
    'POST   /api/auth/register                    (public)',
    'POST   /api/auth/login                       (public)',
    'GET    /api/auth/me                          (public)',
  ],
  users: [
    'GET    /api/users/me                         (auth required)',
    'PUT    /api/users/me                         (self only, name + email)',
    'GET    /api/users/my-patients                (provider)',
    'GET    /api/users/:id                        (self or assigned provider)'
  ],
  symptoms: [
    'POST   /api/symptoms                         (patient only)',
    'GET    /api/symptoms/user/:userId            (self or assigned provider)',
    'GET    /api/symptoms/:symptomId              (owner or assigned provider)',
    'PUT    /api/symptoms/:symptomId              (owner only)',
    'DELETE /api/symptoms/:symptomId              (owner only, cascades medications)'
  ],
  medications: [
    'POST   /api/medications                      (patient only, body needs symptom id)',
    'GET    /api/medications/user/:userId         (self or assigned provider)',
    'GET    /api/medications/symptom/:symptomId   (owner or assigned provider)',
    'GET    /api/medications/:medId               (owner or assigned provider)',
    'PUT    /api/medications/:medId               (owner only)',
    'DELETE /api/medications/:medId               (owner only)'
  ],
  symptomFilters: [
    'GET /api/symptoms/user/:userId?name=migraine',
    'GET /api/symptoms/user/:userId?severity=7',
    'GET /api/symptoms/user/:userId?minSeverity=5',
    'GET /api/symptoms/user/:userId?from=2026-01-01&to=2026-03-31',
    'GET /api/symptoms/user/:userId?name=headache&minSeverity=6&from=2026-01-01'
  ],
  medicationFilters: [
    'GET /api/medications/user/:userId?name=ibuprofen',
    'GET /api/medications/user/:userId?from=2026-01-01&to=2026-03-31'
  ],
  userFilters: [
    'GET /api/users/my-patients?active=true',
    'GET /api/users/my-patients?search=smith'
  ]
};

//database connection
const connectDB = async () => {
  //get URI from .env
  const uri = process.env.MONGO_URI;

  //ensure the uri exists
  if (!uri) {
    throw new Error('MONGO_URI is not defined. Check .env file');
  }

  mongoose.set('strictQuery', true);

  //make the connection
  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);

  mongoose.connection.on('error', (err) => {
    console.error(`MongoDB connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });

  return conn;
};


app.use(cors({ origin: 'http://localhost:5173' }));

//parse json input
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

//confirm API is working and print routes
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Symptom Trackers API is running.',
    endpoints: API_ROUTES
  });
});

//get the routes
app.use('/api/medications', medRoutes);
app.use('/api/symptoms', symptomRoutes);
app.use('/api/users', userRoutes);
app.use('/api/auth', authRoutes);

app.use(notFoundHandler(API_ROUTES));
app.use(errorHandler);

//start server once database connects
const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
    });

    process.on('unhandledRejection', (err) => {
      console.error(`Unhandled rejection: ${err.message}`);
      server.close(() => process.exit(1));
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();

module.exports = app;