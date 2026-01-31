import mongoose, { Document, Schema } from 'mongoose';

export interface IP2PTrade extends Document {
  offerId: mongoose.Types.ObjectId;
  buyerId: mongoose.Types.ObjectId;
  sellerId: mongoose.Types.ObjectId;
  
  stockSymbol: string;
  quantity: number;
  pricePerShare: number;
  totalAmount: number;
  
  // For swap trades
  isSwapTrade: boolean;
  swapStockSymbol?: string;
  swapQuantity?: number;
  
  status: 'PENDING' | 'ACCEPTED' | 'PAYMENT_SENT' | 'PAYMENT_CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'DISPUTED';
  
  paymentMethod: string;
  
  // Chat/Communication
  chatId?: mongoose.Types.ObjectId;
  
  // Timestamps for tracking
  initiatedAt: Date;
  acceptedAt?: Date;
  paymentSentAt?: Date;
  paymentConfirmedAt?: Date;
  completedAt?: Date;
  cancelledAt?: Date;
  
  // Cancellation/Dispute info
  cancelledBy?: mongoose.Types.ObjectId;
  cancellationReason?: string;
  disputeReason?: string;
  
  createdAt: Date;
  updatedAt: Date;
}

const p2pTradeSchema = new Schema<IP2PTrade>({
  offerId: {
    type: Schema.Types.ObjectId,
    ref: 'P2POffer',
    required: true,
    index: true
  },
  buyerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sellerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  stockSymbol: {
    type: String,
    required: true,
    uppercase: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  pricePerShare: {
    type: Number,
    required: true,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  isSwapTrade: {
    type: Boolean,
    default: false
  },
  swapStockSymbol: String,
  swapQuantity: Number,
  status: {
    type: String,
    enum: ['PENDING', 'ACCEPTED', 'PAYMENT_SENT', 'PAYMENT_CONFIRMED', 'COMPLETED', 'CANCELLED', 'DISPUTED'],
    default: 'PENDING',
    index: true
  },
  paymentMethod: {
    type: String,
    required: true
  },
  chatId: {
    type: Schema.Types.ObjectId,
    ref: 'Chat'
  },
  initiatedAt: {
    type: Date,
    default: Date.now
  },
  acceptedAt: Date,
  paymentSentAt: Date,
  paymentConfirmedAt: Date,
  completedAt: Date,
  cancelledAt: Date,
  cancelledBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  cancellationReason: String,
  disputeReason: String
}, { 
  timestamps: true 
});

// Indexes for efficient queries
p2pTradeSchema.index({ buyerId: 1, status: 1 });
p2pTradeSchema.index({ sellerId: 1, status: 1 });
p2pTradeSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model<IP2PTrade>('P2PTrade', p2pTradeSchema);