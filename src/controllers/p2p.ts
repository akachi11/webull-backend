// controllers/p2pController.ts
import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middlewares/auth.js';
import P2POffer from '../models/P2POffer.js';
import Trader from '../models/Trader.js';
import P2PTrade from '../models/P2PTrade.js';
import User from '../models/User.js';
import Portfolio from '../models/Portfolio.js';
import { createNotification, createP2PTradeCancelledNotification, createP2PTradeCompletedNotification, createP2PTradeInitiatedNotification, markP2PNotificationsActionComplete } from '../utils/notificationService.js';
import { getMultipleStockPrices, getStockPrice } from '../utils/finnhubService.js';

/**
 * GET /api/p2p/offers/:offerId
 * Get a single offer by ID with trader details
 */
export const getOfferById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const rawOfferId = req.params.offerId;
    if (!rawOfferId || Array.isArray(rawOfferId)) {
      res.status(400).json({ message: 'Invalid offerId' });
      return;
    }
    const offerId = rawOfferId;

    // Get offer with trader information using aggregation
    const offers = await P2POffer.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(offerId), isActive: true } },
      {
        $lookup: {
          from: 'traders',
          localField: 'traderId',
          foreignField: '_id',
          as: 'traderInfo'
        }
      },
      { $unwind: '$traderInfo' },
      {
        $lookup: {
          from: 'users',
          localField: 'traderInfo.userId',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      { $unwind: '$userInfo' },
      {
        $project: {
          _id: 1,
          offerType: 1,
          stockSymbol: 1,
          stockName: 1,
          minQuantity: 1,
          maxQuantity: 1,
          pricePerShare: 1,
          totalValue: 1,
          swapStockSymbol: 1,
          swapStockName: 1,
          swapRatio: 1,
          paymentMethods: 1,
          termsAndConditions: 1,
          minTradeAmount: 1,
          maxTradeAmount: 1,
          totalMatches: 1,
          completedTrades: 1,
          createdAt: 1,
          trader: {
            _id: '$traderInfo._id',
            username: { $concat: ['$userInfo.firstName', ' ', '$userInfo.lastName'] },
            firstName: '$userInfo.firstName',
            totalTrades: '$traderInfo.totalTrades',
            completedTrades: '$traderInfo.completedTrades',
            rating: '$traderInfo.rating',
            totalReviews: '$traderInfo.totalReviews',
            completionRate: '$traderInfo.completionRate',
            isVerified: '$traderInfo.isVerified',
            averageResponseTime: '$traderInfo.averageResponseTime',
            badges: '$traderInfo.badges'
          }
        }
      }
    ]);

    if (!offers || offers.length === 0) {
      res.status(404).json({ message: 'Offer not found or inactive' });
      return;
    }

    if (!offers || offers.length === 0) {
      res.status(404).json({ message: 'Offer not found or inactive' });
      return;
    }

    // ✅ LIVE PRICES BLOCK START
    const offer = offers[0];

    const livePrice = await getStockPrice(offer.stockSymbol);

    if (livePrice && offer.offerType !== 'SWAP') {
      const newPricePerShare = parseFloat(livePrice.toFixed(2));
      const newTotalValue = parseFloat((offer.maxQuantity * livePrice).toFixed(2));
      const newMinTradeAmount = parseFloat((offer.minQuantity * livePrice).toFixed(2));
      const newMaxTradeAmount = parseFloat((offer.maxQuantity * livePrice).toFixed(2));

      // Update in database
      await P2POffer.findByIdAndUpdate(offer._id, {
        pricePerShare: newPricePerShare,
        totalValue: newTotalValue,
        minTradeAmount: newMinTradeAmount,
        maxTradeAmount: newMaxTradeAmount
      });

      // Update in memory for response
      offer.pricePerShare = newPricePerShare;
      offer.totalValue = newTotalValue;
      offer.minTradeAmount = newMinTradeAmount;
      offer.maxTradeAmount = newMaxTradeAmount;
      offer.isLivePrice = true;
    } else {
      offer.isLivePrice = false;
    }

    if (offer.offerType === 'SWAP' && offer.swapStockSymbol) {
      const swapLivePrice = await getStockPrice(offer.swapStockSymbol);
      
      if (swapLivePrice && livePrice) {
        offer.currentMarketValue = parseFloat((offer.maxQuantity * livePrice).toFixed(2));
        offer.swapMarketValue = parseFloat((offer.maxQuantity * offer.swapRatio * swapLivePrice).toFixed(2));
      }
    }
    // ✅ LIVE PRICES BLOCK END

    res.json({ offer });

    res.json({ offer: offers[0] });
  } catch (error) {
    console.error('Error fetching offer by ID:', error);
    res.status(500).json({ message: 'Failed to fetch offer' });
  }
};

/**
 * GET /api/p2p/offers
 * Get P2P offers with advanced filtering and pagination
 * Query params:
 *  - stockSymbol: Filter by stock symbol
 *  - offerType: BUY, SELL, or SWAP
 *  - minAmount: Minimum trade amount
 *  - maxAmount: Maximum trade amount
 *  - quantity: Desired quantity (to match offers)
 *  - swapStock: Filter swap offers by target stock
 *  - page: Page number (default: 1)
 *  - limit: Items per page (default: 20)
 *  - sortBy: rating, totalTrades, price, createdAt (default: rating)
 */
export const getOffers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      stockSymbol,
      offerType,
      minAmount,
      maxAmount,
      quantity,
      swapStock,
      page = 1,
      limit = 20,
      sortBy = 'rating'
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    const query: any = { isActive: true };

    if (stockSymbol) {
      query.stockSymbol = (stockSymbol as string).toUpperCase();
    }

    if (offerType) {
      query.offerType = offerType;
    }

    if (swapStock) {
      query.swapStockSymbol = (swapStock as string).toUpperCase();
      query.offerType = 'SWAP';
    }

    // Filter by trade amount range
    if (minAmount) {
      query.minTradeAmount = { $lte: parseFloat(minAmount as string) };
    }

    if (maxAmount) {
      query.maxTradeAmount = { $gte: parseFloat(maxAmount as string) };
    }

    // Filter by quantity range
    if (quantity) {
      const qty = parseInt(quantity as string);
      query.minQuantity = { $lte: qty };
      query.maxQuantity = { $gte: qty };
    }

    // Determine sort order
    let sort: any = {};
    switch (sortBy) {
      case 'totalTrades':
        sort = { 'trader.totalTrades': -1 };
        break;
      case 'price':
        sort = { pricePerShare: 1 };
        break;
      case 'createdAt':
        sort = { createdAt: -1 };
        break;
      default: // rating
        sort = { 'trader.rating': -1, 'trader.totalTrades': -1 };
    }

    // Get offers with trader information
    const offers = await P2POffer.aggregate([
      { $match: query },
      {
        $lookup: {
          from: 'traders',
          localField: 'traderId',
          foreignField: '_id',
          as: 'traderInfo'
        }
      },
      { $unwind: '$traderInfo' },
      {
        $lookup: {
          from: 'users',
          localField: 'traderInfo.userId',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      { $unwind: '$userInfo' },
      {
        $project: {
          _id: 1,
          offerType: 1,
          stockSymbol: 1,
          stockName: 1,
          minQuantity: 1,
          maxQuantity: 1,
          pricePerShare: 1,
          totalValue: 1,
          swapStockSymbol: 1,
          swapStockName: 1,
          swapRatio: 1,
          paymentMethods: 1,
          minTradeAmount: 1,
          maxTradeAmount: 1,
          totalMatches: 1,
          completedTrades: 1,
          createdAt: 1,
          trader: {
            _id: '$traderInfo._id',
            username: { $concat: ['$userInfo.firstName', ' ', '$userInfo.lastName'] },
            firstName: '$userInfo.firstName',
            totalTrades: '$traderInfo.totalTrades',
            completedTrades: '$traderInfo.completedTrades',
            rating: '$traderInfo.rating',
            totalReviews: '$traderInfo.totalReviews',
            completionRate: '$traderInfo.completionRate',
            isVerified: '$traderInfo.isVerified',
            averageResponseTime: '$traderInfo.averageResponseTime',
            badges: '$traderInfo.badges'
          }
        }
      },
      { $sort: sort },
      { $skip: skip },
      { $limit: limitNum }
    ]);

    const stockSymbols = new Set<string>();
    offers.forEach(offer => {
      stockSymbols.add(offer.stockSymbol);
      if (offer.swapStockSymbol) {
        stockSymbols.add(offer.swapStockSymbol);
      }
    });

    // Fetch live prices for all stocks
    const livePrices = await getMultipleStockPrices([...stockSymbols]);

    // Update offers with live prices and save to DB
    const updatedOffers = await Promise.all(offers.map(async (offer) => {
      const livePrice = livePrices[offer.stockSymbol];
      
      if (livePrice && offer.offerType !== 'SWAP') {
        const newPricePerShare = parseFloat(livePrice.toFixed(2));
        const newTotalValue = parseFloat((offer.maxQuantity * livePrice).toFixed(2));
        const newMinTradeAmount = parseFloat((offer.minQuantity * livePrice).toFixed(2));
        const newMaxTradeAmount = parseFloat((offer.maxQuantity * livePrice).toFixed(2));

        // Update in database to keep values fresh
        await P2POffer.findByIdAndUpdate(offer._id, {
          pricePerShare: newPricePerShare,
          totalValue: newTotalValue,
          minTradeAmount: newMinTradeAmount,
          maxTradeAmount: newMaxTradeAmount
        });

        // Update in memory for response
        offer.pricePerShare = newPricePerShare;
        offer.totalValue = newTotalValue;
        offer.minTradeAmount = newMinTradeAmount;
        offer.maxTradeAmount = newMaxTradeAmount;
        offer.isLivePrice = true;
      } else {
        offer.isLivePrice = false;
      }

      if (offer.offerType === 'SWAP' && offer.swapStockSymbol) {
        const swapLivePrice = livePrices[offer.swapStockSymbol];
        const mainLivePrice = livePrices[offer.stockSymbol];
        
        if (swapLivePrice && mainLivePrice) {
          offer.currentMarketValue = parseFloat((offer.maxQuantity * mainLivePrice).toFixed(2));
          offer.swapMarketValue = parseFloat((offer.maxQuantity * offer.swapRatio * swapLivePrice).toFixed(2));
        }
      }

      return offer;
    }));
    // ✅ LIVE PRICES BLOCK END

    // Get total count for pagination
    const totalCount = await P2POffer.countDocuments(query);

    res.json({
      offers: updatedOffers,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum)
      },
      filters: {
        stockSymbol,
        offerType,
        minAmount,
        maxAmount,
        quantity,
        swapStock
      },
      livePricesUpdated: Object.keys(livePrices).length > 0
    });
  } catch (error) {
    console.error('Error fetching P2P offers:', error);
    res.status(500).json({ message: 'Failed to fetch P2P offers' });
  }
};

/**
 * GET /api/p2p/traders
 * Get all traders sorted by performance
 */
export const getTraders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      page = 1,
      limit = 20,
      isVerified,
      minRating,
      minTrades
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Build query
    const query: any = {};

    if (isVerified === 'true') {
      query.isVerified = true;
    }

    if (minRating) {
      query.rating = { $gte: parseFloat(minRating as string) };
    }

    if (minTrades) {
      query.totalTrades = { $gte: parseInt(minTrades as string) };
    }

    const traders = await Trader.find(query)
      .populate('userId', 'firstName lastName email')
      .sort({ rating: -1, totalTrades: -1 })
      .skip(skip)
      .limit(limitNum);

    const totalCount = await Trader.countDocuments(query);

    res.json({
      traders,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum)
      }
    });
  } catch (error) {
    console.error('Error fetching traders:', error);
    res.status(500).json({ message: 'Failed to fetch traders' });
  }
};

/**
 * POST /api/p2p/offers
 * Create a new P2P offer
 */
export const createOffer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const {
      offerType,
      stockSymbol,
      stockName,
      minQuantity,
      maxQuantity,
      pricePerShare,
      swapStockSymbol,
      swapStockName,
      swapRatio,
      paymentMethods,
      termsAndConditions,
      expiresAt
    } = req.body;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    // Get or create trader profile
    let trader = await Trader.findOne({ userId });
    
    if (!trader) {
      trader = await Trader.create({
        userId,
        totalTrades: 0,
        completedTrades: 0,
        rating: 0,
        completionRate: 0
      });
    }

    // For SELL offers, verify user has enough shares
    if (offerType === 'SELL') {
      const portfolio = await Portfolio.findOne({ userId });

      const stock = portfolio?.stocks.find(s => s.symbol === stockSymbol.toUpperCase());
      if (!stock || stock.shares < maxQuantity) {
        res.status(400).json({
          message: 'Insufficient shares to create sell offer',
          available: stock?.shares || 0,
          required: maxQuantity
        });
        return;
      }
    }

    // For SWAP offers, verify user has the stock they want to swap
    if (offerType === 'SWAP' && swapStockSymbol) {
      const portfolio = await Portfolio.findOne({ userId });

      const swapStock = portfolio?.stocks.find(s => s.symbol === swapStockSymbol.toUpperCase());
      const requiredSwapQuantity = maxQuantity * (swapRatio || 1);
      if (!swapStock || swapStock.shares < requiredSwapQuantity) {
        res.status(400).json({
          message: 'Insufficient shares for swap offer',
          stock: swapStockSymbol,
          available: swapStock?.shares || 0,
          required: requiredSwapQuantity
        });
        return;
      }
    }

    const maxTradeAmount = pricePerShare * maxQuantity;
    const minTradeAmount = pricePerShare * minQuantity;

    const offerCreateData: any = {
      traderId: trader._id,
      offerType,
      stockSymbol: stockSymbol.toUpperCase(),
      stockName,
      minQuantity,
      maxQuantity,
      pricePerShare,
      swapStockSymbol: swapStockSymbol?.toUpperCase(),
      swapStockName,
      swapRatio,
      paymentMethods,
      termsAndConditions,
      minTradeAmount,
      maxTradeAmount,
      totalValue: maxQuantity * pricePerShare
    };

    if (expiresAt) {
      offerCreateData.expiresAt = new Date(expiresAt);
    }

    const offer = (await P2POffer.create(offerCreateData)) as any;

    res.status(201).json({
      success: true,
      message: 'P2P offer created successfully',
      offer
    });
  } catch (error) {
    console.error('Error creating P2P offer:', error);
    res.status(500).json({ message: 'Failed to create P2P offer' });
  }
};

/**
 * GET /api/p2p/offers/my-offers
 * Get current user's offers
 */
export const getMyOffers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trader = await Trader.findOne({ userId });

    if (!trader) {
      res.json({ offers: [] });
      return;
    }

    const offers = await P2POffer.find({ traderId: trader._id })
      .sort({ createdAt: -1 });

    res.json({ offers });
  } catch (error) {
    console.error('Error fetching user offers:', error);
    res.status(500).json({ message: 'Failed to fetch your offers' });
  }
};

/**
 * PUT /api/p2p/offers/:offerId
 * Update an offer
 */
export const updateOffer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const rawOfferId = req.params.offerId;
    if (!rawOfferId || Array.isArray(rawOfferId)) {
      res.status(400).json({ message: 'Invalid offerId' });
      return;
    }
    const offerId = rawOfferId;
    const updates = req.body;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trader = await Trader.findOne({ userId });
    if (!trader) {
      res.status(404).json({ message: 'Trader profile not found' });
      return;
    }

    const offer = await P2POffer.findOne({ _id: new mongoose.Types.ObjectId(offerId), traderId: trader._id });
    
    if (!offer) {
      res.status(404).json({ message: 'Offer not found or unauthorized' });
      return;
    }

    Object.assign(offer, updates);
    await offer.save();

    res.json({
      success: true,
      message: 'Offer updated successfully',
      offer
    });
  } catch (error) {
    console.error('Error updating offer:', error);
    res.status(500).json({ message: 'Failed to update offer' });
  }
};

/**
 * DELETE /api/p2p/offers/:offerId
 * Delete/deactivate an offer
 */
export const deleteOffer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const rawOfferId = req.params.offerId;
    if (!rawOfferId || Array.isArray(rawOfferId)) {
      res.status(400).json({ message: 'Invalid offerId' });
      return;
    }
    const offerId = rawOfferId;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trader = await Trader.findOne({ userId });
    if (!trader) {
      res.status(404).json({ message: 'Trader profile not found' });
      return;
    }

    const offer = await P2POffer.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(offerId), traderId: trader._id },
      { isActive: false },
      { new: true }
    );

    if (!offer) {
      res.status(404).json({ message: 'Offer not found or unauthorized' });
      return;
    }

    res.json({
      success: true,
      message: 'Offer deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting offer:', error);
    res.status(500).json({ message: 'Failed to delete offer' });
  }
};

export const initiateTrade = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { offerId, quantity, paymentMethod } = req.body;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const offer = await P2POffer.findById(offerId).populate('traderId');
    
    if (!offer || !offer.isActive) {
      res.status(404).json({ message: 'Offer not found or inactive' });
      return;
    }

    // Validate quantity
    if (quantity < offer.minQuantity || quantity > offer.maxQuantity) {
      res.status(400).json({ 
        message: `Quantity must be between ${offer.minQuantity} and ${offer.maxQuantity}` 
      });
      return;
    }

     if (quantity < offer.minQuantity || quantity > offer.maxQuantity) {
      res.status(400).json({ 
        message: `Quantity must be between ${offer.minQuantity} and ${offer.maxQuantity}` 
      });
      return;
    }

    // ✅ LIVE PRICES BLOCK START - Get live price for accurate trade amount
    let pricePerShare = offer.pricePerShare;
    if (offer.offerType !== 'SWAP') {
      const livePrice = await getStockPrice(offer.stockSymbol);
      if (livePrice) {
        pricePerShare = livePrice;
      }
    }

    // Determine buyer and seller based on offer type
    // NOTE: offerType describes what the INITIATOR does, not the offer creator
    let buyerId, sellerId;
    if (offer.offerType === 'BUY') {
    // This is a BUY offer, so INITIATOR is buying
    buyerId = userId; // Current user (initiator) is buying
    sellerId = (offer.traderId as any).userId; // Offer creator is selling
    } else if (offer.offerType === 'SELL') {
    // This is a SELL offer, so INITIATOR is selling
    buyerId = (offer.traderId as any).userId; // Offer creator is buying
    sellerId = userId; // Current user (initiator) is selling
    } else {
    // SWAP - initiator swaps their stock for offer creator's stock
    buyerId = userId;
    sellerId = (offer.traderId as any).userId;
    }

    const totalAmount = pricePerShare * quantity;

    // VALIDATION BASED ON ROLE
    if (offer.offerType === 'BUY') {
    // Current user (initiator) is BUYING - verify payment method and balance
        if (!paymentMethod) {
            res.status(400).json({ message: 'Payment method required for buying' });
            return;
        }

        if (paymentMethod === 'Cash Balance') {
            const user = await User.findById(userId);
            if (!user || user.balance < totalAmount) {
            res.status(400).json({
                message: 'Insufficient balance',
                available: user?.balance || 0,
                required: totalAmount
            });
            return;
            }
        }
    } else if (offer.offerType === 'SELL') {
        // Current user (initiator) is SELLING - verify they have stocks
        const portfolio = await Portfolio.findOne({ userId });
        const stock = portfolio?.stocks.find(s => s.symbol === offer.stockSymbol);
        
        if (!stock || stock.shares < quantity) {
            res.status(400).json({
            message: 'Insufficient shares to accept this sell offer',
            available: stock?.shares || 0,
            required: quantity
            });
            return;
        }
    } else if (offer.offerType === 'SWAP') {
      // Verify user has the stock they want to swap
      const portfolio = await Portfolio.findOne({ userId });
      const swapStock = portfolio?.stocks.find(s => s.symbol === offer.swapStockSymbol);
      const requiredSwapQuantity = quantity * (offer.swapRatio || 1);
      
      if (!swapStock || swapStock.shares < requiredSwapQuantity) {
        res.status(400).json({
          message: 'Insufficient shares for swap',
          stock: offer.swapStockSymbol,
          available: swapStock?.shares || 0,
          required: requiredSwapQuantity
        });
        return;
      }
    }

    const tradeCreateData: any = {
      offerId: offer._id,
      buyerId,
      sellerId,
      stockSymbol: offer.stockSymbol,
      quantity,
      pricePerShare: pricePerShare,
      totalAmount,
      isSwapTrade: offer.offerType === 'SWAP',
      paymentMethod: paymentMethod || null,
      status: 'PENDING'
    };

    if (offer.swapStockSymbol) tradeCreateData.swapStockSymbol = offer.swapStockSymbol;
    if (offer.swapRatio) tradeCreateData.swapQuantity = quantity * offer.swapRatio;

    const trade = (await P2PTrade.create(tradeCreateData)) as any;

    // Update offer stats
    offer.totalMatches += 1;
    await offer.save();

    // CREATE NOTIFICATIONS FOR BOTH PARTIES
    // Notification for initiator (requires action: false - they just initiated)
    await createNotification({
      userId,
      type: 'P2P_TRADE_INITIATED',
      title: 'P2P Trade Initiated',
      message: `You initiated a P2P trade for ${quantity} shares of ${offer.stockSymbol} worth $${totalAmount.toFixed(2)}`,
      p2pTradeId: trade._id,
      offerId: offer._id,
      stockSymbol: offer.stockSymbol,
      quantity,
      amount: totalAmount,
      requiresAction: false  // ← They initiated, no action needed
    });

    // Notification for offer owner (requires action: true - they need to respond)
    const otherPartyId = offer.offerType === 'BUY' ? buyerId : sellerId;
    if (otherPartyId.toString() !== userId) {
      await createNotification({
        userId: otherPartyId,
        type: 'P2P_TRADE_INITIATED',
        title: 'New P2P Trade Request',
        message: `Someone wants to trade ${quantity} shares of ${offer.stockSymbol} with you for $${totalAmount.toFixed(2)}`,
        p2pTradeId: trade._id,
        offerId: offer._id,
        stockSymbol: offer.stockSymbol,
        quantity,
        amount: totalAmount,
        requiresAction: true  // ← They need to accept/reject
      });
    }

    const buyer = await User.findById(buyerId);
    const seller = await User.findById(sellerId);

    res.status(201).json({
    success: true,
    message: 'Trade initiated successfully',
    trade,
    // Add these for email purposes
    buyerEmail: buyer?.email,
    sellerEmail: seller?.email,
    buyerName: buyer?.firstName,
    sellerName: seller?.firstName
    });
  } catch (error) {
    console.error('Error initiating trade:', error);
    res.status(500).json({ message: 'Failed to initiate trade' });
  }
};

/**
 * GET /api/p2p/trades/my-trades
 * Get user's P2P trades
 */
export const getMyTrades = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const { status, page = 1, limit = 20 } = req.query;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const query: any = {
      $or: [{ buyerId: userId }, { sellerId: userId }]
    };

    if (status) {
      query.status = status;
    }

    const trades = await P2PTrade.find(query)
      .populate('buyerId', 'firstName lastName')
      .populate('sellerId', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const totalCount = await P2PTrade.countDocuments(query);

    res.json({
      trades,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum)
      }
    });
  } catch (error) {
    console.error('Error fetching trades:', error);
    res.status(500).json({ message: 'Failed to fetch trades' });
  }
};

/**
 * GET /api/p2p/trades/:tradeId
 * Get a single trade by ID
 */
export const getTradeById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tradeId = req.params.tradeId;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trade = await P2PTrade.findById(tradeId)
      .populate('buyerId', 'firstName lastName')
      .populate('sellerId', 'firstName lastName')
      .populate('offerId');

    if (!trade) {
      res.status(404).json({ message: 'Trade not found' });
      return;
    }

    // Verify user is part of this trade
    if (trade.buyerId._id.toString() !== userId && trade.sellerId._id.toString() !== userId) {
      res.status(403).json({ message: 'Unauthorized access' });
      return;
    }

    // Get the offer to determine who's the owner
    const offer = trade.offerId as any;
    
    // Get trader info
    const trader = await Trader.findById(offer.traderId).populate('userId', 'firstName lastName');
    const tradeOwnerId = (trader?.userId as any)?._id?.toString();

    // Determine trade owner (who created the offer) and initiator (who started the trade)
    let tradeOwner, tradeInitiator, currentUserRole;
    
    if (tradeOwnerId === trade.buyerId._id.toString()) {
      tradeOwner = trade.buyerId;
      tradeInitiator = trade.sellerId;
      currentUserRole = userId === tradeOwnerId ? 'owner' : 'initiator';
    } else {
      tradeOwner = trade.sellerId;
      tradeInitiator = trade.buyerId;
      currentUserRole = userId === tradeOwnerId ? 'owner' : 'initiator';
    }

    // Build clean response
    const tradeResponse = {
      _id: trade._id,
      offerId: trade.offerId,
      stockSymbol: trade.stockSymbol,
      quantity: trade.quantity,
      pricePerShare: trade.pricePerShare,
      totalAmount: trade.totalAmount,
      isSwapTrade: trade.isSwapTrade,
      swapStockSymbol: trade.swapStockSymbol,
      swapQuantity: trade.swapQuantity,
      status: trade.status,
      paymentMethod: trade.paymentMethod,
      initiatedAt: trade.initiatedAt,
      acceptedAt: trade.acceptedAt,
      paymentSentAt: trade.paymentSentAt,
      completedAt: trade.completedAt,
      createdAt: trade.createdAt,
      updatedAt: trade.updatedAt,
      // Clear role names
      tradeOwner,        // Person who created the offer
      tradeInitiator,    // Person who initiated the trade
      currentUserRole,   // 'owner' or 'initiator'
      // For trade partner (the other person)
      tradePartner: userId === tradeOwnerId ? tradeInitiator : tradeOwner,
      // Role in transaction
      userIsBuyer: trade.buyerId._id.toString() === userId,
      userIsSeller: trade.sellerId._id.toString() === userId
    };

    res.json({ trade: tradeResponse });
  } catch (error) {
    console.error('Error fetching trade by ID:', error);
    res.status(500).json({ message: 'Failed to fetch trade' });
  }
};

/**
 * POST /api/p2p/trades/:tradeId/confirm-payment
 * Confirm payment - only deduct cash for BUY trades from initiator
 */
export const confirmPayment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tradeId = req.params.tradeId;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trade = await P2PTrade.findById(tradeId);
    if (!trade) {
      res.status(404).json({ message: 'Trade not found' });
      return;
    }

    // Get the offer to check trade type
    const offer = await P2POffer.findById(trade.offerId);
    if (!offer) {
      res.status(404).json({ message: 'Offer not found' });
      return;
    }

    // Only deduct cash for BUY trades (when initiator is the buyer)
    if (offer.offerType === 'BUY') {
      // Verify user is the buyer
      if (trade.buyerId.toString() !== userId) {
        res.status(403).json({ message: 'Only buyer can confirm payment' });
        return;
      }

      // Deduct cash from buyer's portfolio
      const portfolio = await Portfolio.findOne({ userId });
      if (!portfolio) {
        res.status(404).json({ message: 'Portfolio not found' });
        return;
      }

      if (portfolio.cash < trade.totalAmount) {
        res.status(400).json({ 
          message: 'Insufficient cash balance',
          available: portfolio.cash,
          required: trade.totalAmount 
        });
        return;
      }

      portfolio.cash -= trade.totalAmount;
      portfolio.totalValue -= trade.totalAmount;
      await portfolio.save();
    }

    // Update trade status
    trade.status = 'ACCEPTED';
    trade.acceptedAt = new Date();
    await trade.save();

    // Mark initiated notifications as no longer requiring action
    await markP2PNotificationsActionComplete(trade._id);

    // Send notifications
    await createNotification({
      userId,
      type: 'P2P_PAYMENT_SENT',
      title: 'P2P Trade Update',
      message: `Payment confirmed for ${trade.quantity} shares of ${trade.stockSymbol}`,
      p2pTradeId: trade._id,
      stockSymbol: trade.stockSymbol,
      quantity: trade.quantity,
      amount: trade.totalAmount,
      requiresAction: false
    });

    await createNotification({
      userId: trade.sellerId,
      type: 'P2P_PAYMENT_RECEIVED',
      title: 'Payment Received',
      message: `Payment of $${trade.totalAmount.toFixed(2)} received for ${trade.quantity} shares of ${trade.stockSymbol}`,
      p2pTradeId: trade._id,
      stockSymbol: trade.stockSymbol,
      quantity: trade.quantity,
      amount: trade.totalAmount,
      requiresAction: true
    });

    res.json({
      success: true,
      message: 'Payment confirmed',
      trade
    });
  } catch (error) {
    console.error('Error confirming payment:', error);
    res.status(500).json({ message: 'Failed to confirm payment' });
  }
};

/**
 * POST /api/p2p/trades/:tradeId/payment-sent
 * Mark payment as sent
 */
export const markPaymentSent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tradeId = req.params.tradeId;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trade = await P2PTrade.findById(tradeId);
    if (!trade) {
      res.status(404).json({ message: 'Trade not found' });
      return;
    }

    if (trade.buyerId.toString() !== userId) {
      res.status(403).json({ message: 'Only buyer can mark payment as sent' });
      return;
    }

    trade.status = 'PAYMENT_SENT';
    trade.paymentSentAt = new Date();
    await trade.save();

    // Notify buyer
    await createNotification({
      userId,
      type: 'P2P_PAYMENT_SENT',
      title: 'P2P Trade Update',
      message: `Payment marked as sent for ${trade.quantity} shares of ${trade.stockSymbol}`,
      p2pTradeId: trade._id,
      stockSymbol: trade.stockSymbol,
      quantity: trade.quantity,
      amount: trade.totalAmount,
      requiresAction: false
    });

    // Notify seller
    await createNotification({
      userId: trade.sellerId,
      type: 'P2P_PAYMENT_SENT',
      title: 'P2P Trade Update',
      message: `Buyer marked payment as sent for ${trade.quantity} shares of ${trade.stockSymbol}`,
      p2pTradeId: trade._id,
      stockSymbol: trade.stockSymbol,
      quantity: trade.quantity,
      amount: trade.totalAmount,
      requiresAction: true  // ← Seller should verify and complete
    });

    res.json({ success: true, trade });
  } catch (error) {
    console.error('Error marking payment sent:', error);
    res.status(500).json({ message: 'Failed to update payment status' });
  }
};

/**
 * POST /api/p2p/trades/:tradeId/cancel
 * Cancel a trade
 */
export const cancelTrade = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    const tradeId = req.params.tradeId;
    const { reason } = req.body;

    if (!userId) {
      res.status(401).json({ message: 'User not authenticated' });
      return;
    }

    const trade = await P2PTrade.findById(tradeId);
    if (!trade) {
      res.status(404).json({ message: 'Trade not found' });
      return;
    }

    // Verify user is part of trade
    if (trade.buyerId.toString() !== userId && trade.sellerId.toString() !== userId) {
      res.status(403).json({ message: 'Unauthorized' });
      return;
    }

    // Refund if payment was already deducted
    if (trade.status === 'ACCEPTED' || trade.status === 'PAYMENT_SENT') {
      const user = await User.findById(trade.buyerId);
      if (user) {
        if (trade.isSwapTrade) {
          // Refund swap stock
          const portfolio = await Portfolio.findOne({ userId: trade.buyerId });
          const swapStock = portfolio?.stocks.find(s => s.symbol === trade.swapStockSymbol);
          if (swapStock) {
            swapStock.shares += trade.swapQuantity || 0;
            await portfolio?.save();
          }
        } else {
          user.balance += trade.totalAmount;
          await user.save();
        }
      }
    }

    trade.status = 'CANCELLED';
    trade.cancelledAt = new Date();
    trade.cancelledBy = new mongoose.Types.ObjectId(userId);
    trade.cancellationReason = reason;
    await trade.save();

    // Mark all related notifications as no longer requiring action
    await markP2PNotificationsActionComplete(trade._id);

    // Notify both parties
    const otherPartyId = trade.buyerId.toString() === userId ? trade.sellerId : trade.buyerId;

    await createP2PTradeCancelledNotification(
      userId,
      trade._id,
      trade.stockSymbol,
      reason
    );

    await createP2PTradeCancelledNotification(
      otherPartyId,
      trade._id,
      trade.stockSymbol,
      reason
    );

    res.json({ success: true, message: 'Trade cancelled and refunded' });
  } catch (error) {
    console.error('Error cancelling trade:', error);
    res.status(500).json({ message: 'Failed to cancel trade' });
  }
};

/**
 * POST /api/p2p/trades/:tradeId/complete
 * Complete a P2P trade
 */
export const completeTrade = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tradeId = req.params.tradeId;

    const trade = await P2PTrade.findById(tradeId);
    if (!trade) {
      res.status(404).json({ message: 'Trade not found' });
      return;
    }

    // Only proceed if trade is not already completed
    if (trade.status === 'COMPLETED') {
      res.status(400).json({ message: 'Trade is already completed' });
      return;
    }

    // Verify payment was sent/accepted
    if (trade.status !== 'PAYMENT_SENT' && trade.status !== 'ACCEPTED') {
      res.status(400).json({ message: 'Payment must be sent/accepted before completing trade' });
      return;
    }

    // Get the offer to determine who the initiator is
    const offer = await P2POffer.findById(trade.offerId);
    if (!offer) {
      res.status(404).json({ message: 'Offer not found' });
      return;
    }

    // Determine trade initiator based on offer type
    let initiatorId;
    if (offer.offerType === 'BUY') {
      initiatorId = trade.buyerId;
    } else if (offer.offerType === 'SELL') {
      initiatorId = trade.sellerId;
    } else {
      // SWAP
      initiatorId = trade.buyerId;
    }
    
    // Update portfolios based on trade type
    if (trade.isSwapTrade) {
      // SWAP: deduct swap stock from initiator
      const initiatorPortfolio = await Portfolio.findOne({ userId: initiatorId });
      if (!initiatorPortfolio) {
        res.status(404).json({ message: 'Portfolio not found' });
        return;
      }

      const swapStock = initiatorPortfolio.stocks.find(s => s.symbol === trade.swapStockSymbol);
      if (!swapStock || swapStock.shares < (trade.swapQuantity || 0)) {
        res.status(400).json({ message: 'Insufficient shares' });
        return;
      }

      swapStock.shares -= trade.swapQuantity || 0;
      await initiatorPortfolio.save();
    } else if (offer.offerType === 'BUY') {
      // BUY: buyer receives stock and cash was already deducted in confirmPayment
      const buyerPortfolio = await Portfolio.findOne({ userId: initiatorId });
      if (!buyerPortfolio) {
        res.status(404).json({ message: 'Portfolio not found' });
        return;
      }

      const existingStock = buyerPortfolio.stocks.find(s => s.symbol === trade.stockSymbol);
      if (existingStock) {
        const newTotalInvested = existingStock.totalInvested + trade.totalAmount;
        const newShares = existingStock.shares + trade.quantity;
        existingStock.avgPrice = newTotalInvested / newShares;
        existingStock.shares = newShares;
        existingStock.totalInvested = newTotalInvested;
      } else {
        buyerPortfolio.stocks.push({
          symbol: trade.stockSymbol,
          name: trade.stockSymbol,
          shares: trade.quantity,
          avgPrice: trade.pricePerShare,
          totalInvested: trade.totalAmount
        } as any);
      }
      buyerPortfolio.totalValue += trade.totalAmount;
      await buyerPortfolio.save();
    } else if (offer.offerType === 'SELL') {
      // SELL: seller deducts stock and receives cash
      const sellerPortfolio = await Portfolio.findOne({ userId: initiatorId });
      if (!sellerPortfolio) {
        res.status(404).json({ message: 'Portfolio not found' });
        return;
      }

      const stock = sellerPortfolio.stocks.find(s => s.symbol === trade.stockSymbol);
      if (!stock || stock.shares < trade.quantity) {
        res.status(400).json({ message: 'Insufficient shares' });
        return;
      }

      stock.shares -= trade.quantity;
      sellerPortfolio.cash += trade.totalAmount;
      sellerPortfolio.totalValue += trade.totalAmount;
      await sellerPortfolio.save();
    }

    // Update trade status
    trade.status = 'COMPLETED';
    trade.completedAt = new Date();
    await trade.save();

    // Mark all P2P notifications for this trade as no longer requiring action
    await markP2PNotificationsActionComplete(trade._id);

    // Update offer stats
    offer.completedTrades += 1;
    await offer.save();

    // Notify both parties
    await createP2PTradeCompletedNotification(
      trade.buyerId,
      trade._id,
      trade.stockSymbol,
      trade.quantity,
      trade.totalAmount
    );

    await createP2PTradeCompletedNotification(
      trade.sellerId,
      trade._id,
      trade.stockSymbol,
      trade.quantity,
      trade.totalAmount
    );

    res.json({
      success: true,
      message: 'Trade completed successfully',
      trade
    });
  } catch (error) {
    console.error('Error completing trade:', error);
    res.status(500).json({ message: 'Failed to complete trade' });
  }
};