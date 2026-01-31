// backend/src/routes/portfolio.routes.ts
import express from 'express';
import { getPortfolio, executeTrade, getTransactionHistory } from '../controllers/portfolio.js';
import { authenticateToken } from '../middlewares/auth.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/', getPortfolio);
router.post('/trade', executeTrade);
router.get('/transactions', getTransactionHistory);

export default router