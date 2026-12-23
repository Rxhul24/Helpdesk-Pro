const mongoose = require('mongoose');

const businessHoursSchema = new mongoose.Schema({
  open: { type: String, match: /^([01]\d|2[0-3]):([0-5]\d)$/ },
  close: { type: String, match: /^([01]\d|2[0-3]):([0-5]\d)$/ },
}, { _id: false });

const organizationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  slug: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    match: /^[a-z0-9-]+$/,
    maxlength: 50,
  },
  domain: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 255,
    set: v => v === '' ? undefined : v,
  },
  status: {
    type: String,
    enum: ['active', 'suspended', 'archived'],
    default: 'active',
  },
  settings: {
    allowCustomerRegistration: { type: Boolean, default: false },
    defaultTicketPriority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    slaEnabled: { type: Boolean, default: false },
    slaFirstResponseMinutes: {
      type: Number,
      default: 60,
      min: 1,
      max: 10080,
    },
    slaResolutionMinutes: {
      type: Number,
      default: 480,
      min: 1,
      max: 43200,
    },
    timezone: {
      type: String,
      default: 'UTC',
      validate: {
        validator: function(v) {
          if (v === 'UTC') return true;
          try {
            // This will throw if the timezone is invalid
            Intl.DateTimeFormat(undefined, { timeZone: v });
            return true;
          } catch {
            return false;
          }
        },
        message: 'Invalid timezone - must be a valid IANA timezone identifier (e.g., UTC, America/New_York, America/Argentina/Buenos_Aires)',
      },
    },
    businessHours: {
      enabled: { type: Boolean, default: false },
      schedule: {
        monday: { open: { type: String, match: /^([01]\d|2[0-3]):([0-5]\d)$/ }, close: { type: String, match: /^([01]\d|2[0-3]):([0-5]\d)$/ } },
        tuesday: businessHoursSchema,
        wednesday: businessHoursSchema,
        thursday: businessHoursSchema,
        friday: businessHoursSchema,
        saturday: businessHoursSchema,
        sunday: businessHoursSchema,
      },
    },
    emailNotifications: {
      newTicket: { type: Boolean, default: true },
      assignment: { type: Boolean, default: true },
      comment: { type: Boolean, default: true },
      slaBreach: { type: Boolean, default: true },
    },
  },
  metadata: {
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
}, {
  timestamps: true,
  collection: 'organizations',
});

// Indexes - DECLARED ONCE EACH
organizationSchema.index({ slug: 1 }, { unique: true });
organizationSchema.index({ domain: 1 }, { unique: true, sparse: true });
organizationSchema.index({ status: 1 });
organizationSchema.index({ 'metadata.createdBy': 1 });

organizationSchema.virtual('id').get(function() { return this._id.toHexString(); });

organizationSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('Organization', organizationSchema);