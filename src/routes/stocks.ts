import express from 'express';
import { 
  getPopularStocks, 
  getSingleStockQuote, 
  searchStocks, 
  getBatchQuotes, 
  getAllStocks,
  getStockDetails,
  getStockCandles
} from '../controllers/stocks.js';

const router = express.Router();

router.get('/popular', getPopularStocks);
router.get('/all', getAllStocks);
router.get('/quote/:symbol', getSingleStockQuote);
router.get('/search/:query', searchStocks);
router.post('/batch-quotes', getBatchQuotes);
router.get('/details/:symbol', getStockDetails);
router.get('/candles/:symbol', getStockCandles);

export default router;