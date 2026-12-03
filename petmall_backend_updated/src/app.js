const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { corsOrigins, isProd } = require('./config/env');
const { notFound, errorHandler } = require('./middlewares/error');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
if (!isProd) app.use(morgan('dev'));

// uploaded images (banner/category) - frontend (alag port) se dikhane ke liye cross-origin allow

app.use('/uploads', (_req, res, next) => { res.set('Cross-Origin-Resource-Policy', 'cross-origin'); next(); },
  express.static(path.join(__dirname, '../uploads'), { maxAge: '7d' }));

app.use('/api', require('./routes'));

app.use(notFound);

app.use(errorHandler);

module.exports = app;
