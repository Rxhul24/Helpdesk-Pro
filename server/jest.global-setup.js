require('dotenv').config({ path: require('path').join(__dirname, '.env') });
console.log('[globalSetup] MONGODB_URI:', process.env.MONGODB_URI ? 'SET' : 'NOT SET');