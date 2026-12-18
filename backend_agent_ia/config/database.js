const mongoose = require('mongoose');
const AiCommentSummary = require('../models/aiCommentSummary.model');
const AiSentimentAnalysis = require('../models/aiSentimentAnalysis.model');
const VerificationCode = require('../models/verificationCode.model');
const LoginAttempt = require('../models/loginAttempt.model');
const FlowUser = require('../models/flowUser.model');
const FlowProfile = require('../models/flowProfile.model');
const FlowRefreshToken = require('../models/flowRefreshToken.model');

async function ensureIndexes() {
  await Promise.all([
    AiCommentSummary.ensureIndexes(),
    AiSentimentAnalysis.ensureIndexes(),
    VerificationCode.ensureIndexes(),
    LoginAttempt.ensureIndexes(),
    FlowUser.ensureIndexes(),
    FlowProfile.ensureIndexes(),
    FlowRefreshToken.ensureIndexes()
  ]);
}

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI no está definida');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  await ensureIndexes();
  console.log('MongoDB conectada');
}

module.exports = { connectDatabase, ensureIndexes };
