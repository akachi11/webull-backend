import mongoose, { Document, Schema } from 'mongoose';

export interface ITraderReview extends Document {
  traderId: mongoose.Types.ObjectId;
  reviewerId: mongoose.Types.ObjectId;
  tradeId: mongoose.Types.ObjectId;
  
  rating: number;
  comment?: string;
  
  // Review categories
  communicationRating: number;
  speedRating: number;
  reliabilityRating: number;
  
  isVerifiedTrade: boolean;
  
  createdAt: Date;
  updatedAt: Date;
}

const traderReviewSchema = new Schema<ITraderReview>({
  traderId: {
    type: Schema.Types.ObjectId,
    ref: 'Trader',
    required: true,
    index: true
  },
  reviewerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  tradeId: {
    type: Schema.Types.ObjectId,
    ref: 'P2PTrade',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    maxlength: 500
  },
  communicationRating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  speedRating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  reliabilityRating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  isVerifiedTrade: {
    type: Boolean,
    default: true
  }
}, { 
  timestamps: true 
});

// Ensure one review per trade
traderReviewSchema.index({ tradeId: 1, reviewerId: 1 }, { unique: true });

export default mongoose.model<ITraderReview>('TraderReview', traderReviewSchema);