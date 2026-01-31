import Notification from '../models/Notifications.js';
import mongoose from 'mongoose';

interface CreateNotificationParams {
  userId: string | mongoose.Types.ObjectId;
  type:
    | 'STOCK_BUY'
    | 'STOCK_SELL'
    | 'P2P_TRADE_INITIATED'
    | 'P2P_TRADE_ACCEPTED'
    | 'P2P_TRADE_COMPLETED'
    | 'P2P_TRADE_CANCELLED'
    | 'P2P_PAYMENT_SENT'
    | 'P2P_PAYMENT_RECEIVED';
  title: string;
  message: string;
  transactionId?: string | mongoose.Types.ObjectId;
  p2pTradeId?: string | mongoose.Types.ObjectId;
  offerId?: string | mongoose.Types.ObjectId;
  stockSymbol?: string;
  quantity?: number;
  amount?: number;
  requiresAction?: boolean;
}

export const createNotification = async (params: CreateNotificationParams) => {
  try {
    const payload: any = {
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      stockSymbol: params.stockSymbol,
      quantity: params.quantity,
      amount: params.amount,
      isRead: false
    };

    if (params.requiresAction !== undefined) payload.requiresAction = params.requiresAction;

    if (params.transactionId) payload.transactionId = params.transactionId as any;
    if (params.p2pTradeId) payload.p2pTradeId = params.p2pTradeId as any;
    if (params.offerId) payload.offerId = params.offerId as any;

    const notification = (await Notification.create(payload)) as any;

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

// Helper function to create stock purchase notification
export const createStockBuyNotification = async (
  userId: string | mongoose.Types.ObjectId,
  transactionId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  quantity: number,
  amount: number
) => {
  return createNotification({
    userId,
    type: 'STOCK_BUY',
    title: 'Stock Purchase Successful',
    message: `You successfully purchased ${quantity} shares of ${stockSymbol} for $${amount.toFixed(2)}`,
    transactionId,
    stockSymbol,
    quantity,
    amount
  });
};

// Helper function to create stock sell notification
export const createStockSellNotification = async (
  userId: string | mongoose.Types.ObjectId,
  transactionId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  quantity: number,
  amount: number
) => {
  return createNotification({
    userId,
    type: 'STOCK_SELL',
    title: 'Stock Sale Successful',
    message: `You successfully sold ${quantity} shares of ${stockSymbol} for $${amount.toFixed(2)}`,
    transactionId,
    stockSymbol,
    quantity,
    amount
  });
};

// Helper function to create P2P trade initiated notification
export const createP2PTradeInitiatedNotification = async (
  userId: string | mongoose.Types.ObjectId,
  p2pTradeId: string | mongoose.Types.ObjectId,
  offerId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  quantity: number,
  amount: number,
  isInitiator: boolean
) => {
  const title = isInitiator ? 'P2P Trade Initiated' : 'New P2P Trade Request';
  const message = isInitiator 
    ? `You initiated a P2P trade for ${quantity} shares of ${stockSymbol} worth $${amount.toFixed(2)}`
    : `Someone wants to trade ${quantity} shares of ${stockSymbol} with you for $${amount.toFixed(2)}`;

  return createNotification({
    userId,
    type: 'P2P_TRADE_INITIATED',
    title,
    message,
    p2pTradeId,
    offerId,
    stockSymbol,
    quantity,
    amount
  });
};

// Helper function to create P2P trade accepted notification
export const createP2PTradeAcceptedNotification = async (
  userId: string | mongoose.Types.ObjectId,
  p2pTradeId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  quantity: number
) => {
  return createNotification({
    userId,
    type: 'P2P_TRADE_ACCEPTED',
    title: 'P2P Trade Accepted',
    message: `Your P2P trade for ${quantity} shares of ${stockSymbol} has been accepted`,
    p2pTradeId,
    stockSymbol,
    quantity
  });
};

// utils/notificationService.ts - ADD THESE NEW HELPERS

// Helper to create P2P payment sent notification
export const createP2PPaymentSentNotification = async (
  userId: string | mongoose.Types.ObjectId,
  p2pTradeId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  quantity: number,
  amount: number,
  isSender: boolean
) => {
  const title = isSender ? 'P2P Trade Update' : 'Payment Received';
  const message = isSender 
    ? `Payment of $${amount.toFixed(2)} sent for ${quantity} shares of ${stockSymbol}`
    : `Payment of $${amount.toFixed(2)} received for ${quantity} shares of ${stockSymbol}`;

  return createNotification({
    userId,
    type: 'P2P_PAYMENT_SENT',
    title,
    message,
    p2pTradeId,
    stockSymbol,
    quantity,
    amount
  });
};

// Helper to update P2P trade completed notifications
export const createP2PTradeCompletedNotification = async (
  userId: string | mongoose.Types.ObjectId,
  p2pTradeId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  quantity: number,
  amount: number
) => {
  return createNotification({
    userId,
    type: 'P2P_TRADE_COMPLETED',
    title: 'P2P Trade Completed',
    message: `Your P2P trade for ${quantity} shares of ${stockSymbol} worth $${amount.toFixed(2)} has been completed successfully`,
    p2pTradeId,
    stockSymbol,
    quantity,
    amount
  });
};

// Helper to update P2P trade cancelled notifications
export const createP2PTradeCancelledNotification = async (
  userId: string | mongoose.Types.ObjectId,
  p2pTradeId: string | mongoose.Types.ObjectId,
  stockSymbol: string,
  reason?: string
) => {
  return createNotification({
    userId,
    type: 'P2P_TRADE_CANCELLED',
    title: 'P2P Trade Cancelled',
    message: `P2P trade for ${stockSymbol} has been cancelled${reason ? `: ${reason}` : ''}`,
    p2pTradeId,
    stockSymbol
  });
};

// NEW: Helper to mark P2P notifications as no longer requiring action
export const markP2PNotificationsActionComplete = async (
  p2pTradeId: string | mongoose.Types.ObjectId
) => {
  try {
    await Notification.updateMany(
      { 
        p2pTradeId,
        requiresAction: true,
        type: 'P2P_TRADE_INITIATED'
      },
      { 
        requiresAction: false 
      }
    );
  } catch (error) {
    console.error('Error marking P2P notifications action complete:', error);
  }
};
