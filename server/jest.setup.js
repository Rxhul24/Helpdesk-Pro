console.log('[jest.setup] __dirname:', __dirname);
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
console.log('[jest.setup] MONGODB_URI after dotenv:', process.env.MONGODB_URI ? 'SET' : 'NOT SET');