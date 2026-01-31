// backend/src/controllers/portfolioController.ts
import { Request, Response } from 'express';
import Portfolio from '../models/Portfolio.js';
import Transaction from '../models/Transactions.js';
import axios from 'axios';
import { createStockBuyNotification, createStockSellNotification } from '../utils/notificationService.js';

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY || '';
const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

interface AuthRequest extends Request {
  user?: { id: string };
}

async function getStockQuote(symbol: string) {
  const response = await axios.get(`${FINNHUB_BASE_URL}/quote`, {
    params: { symbol, token: FINNHUB_API_KEY }
  });
  return response.data;
}

export const getPortfolio = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    let portfolio = await Portfolio.findOne({ userId });

    if (!portfolio) {
      portfolio = await Portfolio.create({
        userId,
        stocks: [],
        cash: 100000,
        totalValue: 100000
      });
    }

    // Get current prices for all stocks
    const stocksWithCurrentPrices = await Promise.all(
      portfolio.stocks.map(async (stock) => {
        const quote = await getStockQuote(stock.symbol);
        const currentPrice = quote?.c || stock.avgPrice;
        const value = stock.shares * currentPrice;
        const gain = value - stock.totalInvested;
        const gainPercent = (gain / stock.totalInvested) * 100;

        return {
          symbol: stock.symbol,
          name: stock.name,
          shares: stock.shares,
          avgPrice: stock.avgPrice,
          currentPrice,
          value,
          gain: parseFloat(gain.toFixed(2)),
          gainPercent: parseFloat(gainPercent.toFixed(2))
        };
      })
    );

    const totalStockValue = stocksWithCurrentPrices.reduce((sum, s) => sum + s.value, 0);
    const totalValue = totalStockValue + portfolio.cash;
    const totalInvested = portfolio.stocks.reduce((sum, s) => sum + s.totalInvested, 0);
    const totalGain = totalStockValue - totalInvested;
    const totalGainPercent = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

    res.json({
      stocks: stocksWithCurrentPrices,
      cash: portfolio.cash,
      summary: {
        totalValue: parseFloat(totalValue.toFixed(2)),
        totalStockValue: parseFloat(totalStockValue.toFixed(2)),
        totalCash: parseFloat(portfolio.cash.toFixed(2)),
        totalGain: parseFloat(totalGain.toFixed(2)),
        totalGainPercent: parseFloat(totalGainPercent.toFixed(2))
      }
    });
  } catch (error) {
    console.error('Error fetching portfolio:', error);
    res.status(500).json({ message: 'Failed to fetch portfolio' });
  }
};

export const executeTrade = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { symbol, name, type, shares, price } = req.body;

    if (!symbol || !type || !shares || !price) {
      res.status(400).json({ message: 'Missing required fields' });
      return;
    }

    if (type !== 'BUY' && type !== 'SELL') {
      res.status(400).json({ message: 'Invalid trade type' });
      return;
    }

    if (shares <= 0) {
      res.status(400).json({ message: 'Shares must be greater than 0' });
      return;
    }

    let portfolio = await Portfolio.findOne({ userId });
    if (!portfolio) {
      portfolio = await Portfolio.create({
        userId,
        stocks: [],
        cash: 100000,
        totalValue: 100000
      });
    }

    const total = shares * price;
    const commission = 0; // Commission-free trading

    if (type === 'BUY') {
      if (portfolio.cash < total) {
        res.status(400).json({ message: 'Insufficient funds' });
        return;
      }

      // Deduct cash
      portfolio.cash -= total;

      // Update or add stock
      const existingStock = portfolio.stocks.find(s => s.symbol === symbol);
      if (existingStock) {
        const newTotalInvested = existingStock.totalInvested + total;
        const newShares = existingStock.shares + shares;
        existingStock.avgPrice = newTotalInvested / newShares;
        existingStock.shares = newShares;
        existingStock.totalInvested = newTotalInvested;
      } else {
        portfolio.stocks.push({
          symbol: symbol.toUpperCase(),
          name: name || symbol,
          shares,
          avgPrice: price,
          totalInvested: total
        });
      }
    } else {
      // SELL
      const existingStock = portfolio.stocks.find(s => s.symbol === symbol);
      if (!existingStock || existingStock.shares < shares) {
        res.status(400).json({ message: 'Insufficient shares' });
        return;
      }

      // Add cash
      portfolio.cash += total;

      // Update stock
      existingStock.shares -= shares;
      const soldInvestment = (shares / (existingStock.shares + shares)) * existingStock.totalInvested;
      existingStock.totalInvested -= soldInvestment;

      // Remove stock if no shares left
      if (existingStock.shares === 0) {
        portfolio.stocks = portfolio.stocks.filter(s => s.symbol !== symbol);
      }
    }

    await portfolio.save();

    // Record transaction
    const transaction = await Transaction.create({
      userId,
      symbol: symbol.toUpperCase(),
      name: name || symbol,
      type,
      shares,
      price,
      total,
      commission,
      timestamp: new Date()
    });

    if(type === "BUY") {
      await createStockBuyNotification(userId, transaction._id, symbol, shares, total);
    } else if (type === "SELL") {
      createStockSellNotification(userId, transaction._id, symbol, shares, total);
    }


    res.json({
      success: true,
      message: `Successfully ${type === 'BUY' ? 'bought' : 'sold'} ${shares} shares of ${symbol}`,
      portfolio: {
        cash: portfolio.cash,
        stocks: portfolio.stocks
      }
    });
  } catch (error) {
    console.error('Error executing trade:', error);
    res.status(500).json({ message: 'Failed to execute trade' });
  }
};

export const getTransactionHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { symbol, limit = 50 } = req.query;

    const query: any = { userId };
    if (symbol) {
      query.symbol = (symbol as string).toUpperCase();
    }

    const transactions = await Transaction.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit as string));

    res.json({ transactions });
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ message: 'Failed to fetch transaction history' });
  }
};