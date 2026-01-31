import mongoose, { Document, Schema } from 'mongoose';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: 'STOCK_BUY' | 'STOCK_SELL' | 'P2P_TRADE_INITIATED' | 'P2P_TRADE_ACCEPTED' | 'P2P_TRADE_COMPLETED' | 'P2P_TRADE_CANCELLED' | 'P2P_PAYMENT_SENT' | 'P2P_PAYMENT_RECEIVED';
  title: string;
  message: string;
  
  transactionId?: mongoose.Types.ObjectId;
  p2pTradeId?: mongoose.Types.ObjectId;
  offerId?: mongoose.Types.ObjectId;
  
  stockSymbol?: string;
  quantity?: number;
  amount?: number;
  
  isRead: boolean;
  readAt?: Date;
  requiresAction: boolean;  // ← NEW: indicates if user needs to take action
  
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: [
      'STOCK_BUY',
      'STOCK_SELL',
      'P2P_TRADE_INITIATED',
      'P2P_TRADE_ACCEPTED',
      'P2P_TRADE_COMPLETED',
      'P2P_TRADE_CANCELLED',
      'P2P_PAYMENT_SENT',
      'P2P_PAYMENT_RECEIVED'
    ],
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  transactionId: {
    type: Schema.Types.ObjectId,
    ref: 'Transaction'
  },
  p2pTradeId: {
    type: Schema.Types.ObjectId,
    ref: 'P2PTrade'
  },
  offerId: {
    type: Schema.Types.ObjectId,
    ref: 'P2POffer'
  },
  stockSymbol: String,
  quantity: Number,
  amount: Number,
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  requiresAction: {
    type: Boolean,
    default: false,
    index: true
  },
  readAt: Date
}, { 
  timestamps: true 
});

// Compound index for efficient querying
notificationSchema.index({ userId: 1, requiresAction: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model<INotification>('Notification', notificationSchema);