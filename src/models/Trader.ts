import mongoose, { Document, Schema } from 'mongoose';

export interface ITrader extends Document {
  userId: mongoose.Types.ObjectId;
  totalTrades: number;
  completedTrades: number;
  cancelledTrades: number;
  rating: number;
  totalReviews: number;
  completionRate: number;
  isVerified: boolean;
  verificationDate?: Date;
  averageResponseTime: number; // in minutes
  preferredPaymentMethods: string[];
  tradingVolume: number; // total USD value traded
  joinedDate: Date;
  lastActiveDate: Date;
  badges: string[]; // e.g., "Top Trader", "Fast Responder", "Trusted"
  createdAt: Date;
  updatedAt: Date;
}

const traderSchema = new Schema<ITrader>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true
  },
  totalTrades: {
    type: Number,
    default: 0,
    min: 0
  },
  completedTrades: {
    type: Number,
    default: 0,
    min: 0
  },
  cancelledTrades: {
    type: Number,
    default: 0,
    min: 0
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalReviews: {
    type: Number,
    default: 0,
    min: 0
  },
  completionRate: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationDate: Date,
  averageResponseTime: {
    type: Number,
    default: 0,
    min: 0
  },
  preferredPaymentMethods: [{
    type: String,
    enum: ['Cash Balance', 'Bank Transfer', 'PayPal', 'Crypto', 'Stock Swap']
  }],
  tradingVolume: {
    type: Number,
    default: 0,
    min: 0
  },
  joinedDate: {
    type: Date,
    default: Date.now
  },
  lastActiveDate: {
    type: Date,
    default: Date.now
  },
  badges: [{
    type: String
  }]
}, { 
  timestamps: true 
});

// Index for efficient queries
traderSchema.index({ rating: -1, totalTrades: -1 });
traderSchema.index({ completionRate: -1 });
traderSchema.index({ isVerified: 1 });

// Method to update completion rate
traderSchema.methods.updateCompletionRate = function() {
  if (this.totalTrades > 0) {
    this.completionRate = (this.completedTrades / this.totalTrades) * 100;
  }
};

// Method to update badges based on performance
traderSchema.methods.updateBadges = function() {
  const badges: string[] = [];
  
  if (this.isVerified) badges.push('Verified Trader');
  if (this.completedTrades >= 100) badges.push('Top Trader');
  if (this.rating >= 4.5 && this.totalReviews >= 20) badges.push('Highly Rated');
  if (this.completionRate >= 95 && this.totalTrades >= 50) badges.push('Reliable');
  if (this.averageResponseTime <= 30) badges.push('Fast Responder');
  if (this.tradingVolume >= 1000000) badges.push('High Volume');
  
  this.badges = badges;
};

export default mongoose.model<ITrader>('Trader', traderSchema);