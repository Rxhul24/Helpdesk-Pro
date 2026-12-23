const mongoose = require('mongoose')
const { config } = require('./env')

class Database {
  constructor() {
    this.isConnected = false
    this.connection = null
  }

  async connect() {
    const uri = config.mongodb.uri

    if (!uri) {
      console.warn('⚠️  MONGODB_URI not set. Database connection skipped.')
      console.warn('   Set MONGODB_URI in .env to connect to MongoDB Atlas or local instance.')
      return null
    }

    try {
      mongoose.set('strictQuery', true)

      this.connection = await mongoose.connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        runtimeAdapters: {
          os: require('os')
        }
      })

      this.isConnected = true
      console.log('✅ MongoDB connected successfully')
      console.log(`   Database: ${this.connection.connection.name}`)
      console.log(`   Host: ${this.connection.connection.host}`)

      this.setupEventHandlers()

      return this.connection
    } catch (error) {
      this.isConnected = false
      console.error('❌ MongoDB connection failed:', error.message)
      throw error
    }
  }

  setupEventHandlers() {
    mongoose.connection.on('connected', () => {
      this.isConnected = true
      console.log('📡 MongoDB connection established')
    })

    mongoose.connection.on('disconnected', () => {
      this.isConnected = false
      console.warn('📡 MongoDB disconnected')
    })

    mongoose.connection.on('error', (error) => {
      console.error('📡 MongoDB connection error:', error.message)
    })

    mongoose.connection.on('reconnected', () => {
      this.isConnected = true
      console.log('📡 MongoDB reconnected')
    })
  }

  async disconnect() {
    if (this.connection) {
      await mongoose.disconnect()
      this.isConnected = false
      console.log('📡 MongoDB connection closed')
    }
  }

  getConnectionStatus() {
    return {
      readyState: mongoose.connection.readyState,
      isConnected: this.isConnected,
      host: mongoose.connection.host,
      name: mongoose.connection.name,
    }
  }

  isReady() {
    return this.isConnected && mongoose.connection.readyState === 1
  }
}

module.exports = new Database()