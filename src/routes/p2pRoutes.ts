import express from 'express';
import {
  getOffers,
  getTraders,
  createOffer,
  getMyOffers,
  updateOffer,
  deleteOffer,
  initiateTrade,
  getMyTrades,
  getOfferById,
  getTradeById,
  confirmPayment,
  markPaymentSent,
  cancelTrade,
  completeTrade
} from '../controllers/p2p.js';
import { authenticateToken } from '../middlewares/auth.js';
import { validateCreateOffer, validateInitiateTrade } from '../middlewares/validateRequest.js';

const router = express.Router();

// Public routes (anyone can view offers)
router.get('/offers', getOffers);
router.get('/traders', getTraders);
router.get('/offers/:offerId', getOfferById);

// Protected routes (require authentication)
router.post('/offers', authenticateToken, validateCreateOffer, createOffer);
router.get('/offers/my-offers', authenticateToken, getMyOffers);
router.put('/offers/:offerId', authenticateToken, updateOffer);
router.delete('/offers/:offerId', authenticateToken, deleteOffer);
router.get('/trades/:tradeId', authenticateToken, getTradeById);
router.post('/trades/:tradeId/confirm-payment', authenticateToken, confirmPayment);
router.post('/trades/:tradeId/payment-sent', authenticateToken, markPaymentSent);
router.post('/trades/:tradeId/cancel', authenticateToken, cancelTrade);
router.post('/trades/:tradeId/complete', authenticateToken, completeTrade);

// Trade routes
router.post('/trades/initiate', authenticateToken, validateInitiateTrade, initiateTrade);
router.get('/trades/my-trades', authenticateToken, getMyTrades);

export default router;