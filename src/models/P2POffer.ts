import mongoose, { Document, Schema } from 'mongoose';

export interface IP2POffer extends Document {
  traderId: mongoose.Types.ObjectId;
  offerType: 'BUY' | 'SELL' | 'SWAP';
  stockSymbol: string;
  stockName: string;
  minQuantity: number;
  maxQuantity: number;
  pricePerShare: number;
  totalValue: number;
  
  // For SWAP offers
  swapStockSymbol?: string;
  swapStockName?: string;
  swapRatio?: number; // e.g., 1 AAPL = 2 MSFT
  
  paymentMethods: string[];
  termsAndConditions?: string;
  isActive: boolean;
  expiresAt?: Date;
  
  // Trading limits
  minTradeAmount: number; // minimum USD value
  maxTradeAmount: number; // maximum USD value
  
  // Stats
  totalMatches: number;
  completedTrades: number;
  
  createdAt: Date;
  updatedAt: Date;
}

const p2pOfferSchema = new Schema<IP2POffer>({
  traderId: {
    type: Schema.Types.ObjectId,
    ref: 'Trader',
    required: true,
    index: true
  },
  offerType: {
    type: String,
    enum: ['BUY', 'SELL', 'SWAP'],
    required: true
  },
  stockSymbol: {
    type: String,
    required: true,
    uppercase: true,
    index: true
  },
  stockName: {
    type: String,
    required: true
  },
  minQuantity: {
    type: Number,
    required: true,
    min: 1
  },
  maxQuantity: {
    type: Number,
    required: true,
    min: 1
  },
  pricePerShare: {
    type: Number,
    required: true,
    min: 0
  },
  totalValue: {
    type: Number,
    required: true,
    min: 0
  },
  swapStockSymbol: {
    type: String,
    uppercase: true
  },
  swapStockName: String,
  swapRatio: {
    type: Number,
    min: 0
  },
  paymentMethods: [{
    type: String,
    required: true
  }],
  termsAndConditions: String,
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  expiresAt: Date,
  minTradeAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  maxTradeAmount: {
    type: Number,
    required: true,
    min: 0
  },
  totalMatches: {
    type: Number,
    default: 0,
    min: 0
  },
  completedTrades: {
    type: Number,
    default: 0,
    min: 0
  }
}, { 
  timestamps: true 
});

// Compound indexes for efficient querying
p2pOfferSchema.index({ stockSymbol: 1, offerType: 1, isActive: 1 });
p2pOfferSchema.index({ offerType: 1, isActive: 1 });
p2pOfferSchema.index({ pricePerShare: 1, isActive: 1 });
p2pOfferSchema.index({ swapStockSymbol: 1, isActive: 1 });
p2pOfferSchema.index({ createdAt: -1 });

// Pre-save hook to calculate total value
p2pOfferSchema.pre('save', function(next) {
  this.totalValue = this.pricePerShare * this.maxQuantity;
});

export default mongoose.model<IP2POffer>('P2POffer', p2pOfferSchema);
