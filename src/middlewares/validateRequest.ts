import { Request, Response, NextFunction } from 'express';

/**
 * Validate buy stock request
 */
export const validateBuyStock = (req: Request, res: Response, next: NextFunction): void => {
  const { symbol, shares, price } = req.body;

  if (!symbol || typeof symbol !== 'string' || symbol.trim().length === 0) {
    res.status(400).json({ message: 'Valid stock symbol is required' });
    return;
  }

  if (!shares || typeof shares !== 'number' || shares <= 0) {
    res.status(400).json({ message: 'Number of shares must be greater than 0' });
    return;
  }

  if (!price || typeof price !== 'number' || price <= 0) {
    res.status(400).json({ message: 'Price must be greater than 0' });
    return;
  }

  // Validate reasonable limits
  if (shares > 10000) {
    res.status(400).json({ message: 'Cannot buy more than 10,000 shares at once' });
    return;
  }

  if (price > 1000000) {
    res.status(400).json({ message: 'Price seems unreasonably high' });
    return;
  }

  next();
};

/**
 * Validate sell stock request
 */
export const validateSellStock = (req: Request, res: Response, next: NextFunction): void => {
  const { symbol, shares, price } = req.body;

  if (!symbol || typeof symbol !== 'string' || symbol.trim().length === 0) {
    res.status(400).json({ message: 'Valid stock symbol is required' });
    return;
  }

  if (!shares || typeof shares !== 'number' || shares <= 0) {
    res.status(400).json({ message: 'Number of shares must be greater than 0' });
    return;
  }

  if (!price || typeof price !== 'number' || price <= 0) {
    res.status(400).json({ message: 'Price must be greater than 0' });
    return;
  }

  // Validate reasonable limits
  if (shares > 10000) {
    res.status(400).json({ message: 'Cannot sell more than 10,000 shares at once' });
    return;
  }

  next();
};

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const validateSignup = (req: Request, res: Response, next: NextFunction) => {
  const { firstName, lastName, email, password } = req.body;

  if (!firstName?.trim() || firstName.trim().length < 2) {
    return res.status(400).json({ message: 'First name must be at least 2 characters' });
  }

  if (!lastName?.trim() || lastName.trim().length < 2) {
    return res.status(400).json({ message: 'Last name must be at least 2 characters' });
  }

  if (!email?.trim() || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address' });
  }

  if (!password || password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }

  if (!/[A-Z]/.test(password)) {
    return res.status(400).json({ message: 'Password must contain at least one uppercase letter' });
  }

  if (!/[a-z]/.test(password)) {
    return res.status(400).json({ message: 'Password must contain at least one lowercase letter' });
  }

  if (!/[0-9]/.test(password)) {
    return res.status(400).json({ message: 'Password must contain at least one number' });
  }

  next();
};

export const validateSignin = (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  if (!email?.trim() || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address' });
  }

  if (!password) {
    return res.status(400).json({ message: 'Password is required' });
  }

  next();
};

export const validateCreateOffer = (req: Request, res: Response, next: NextFunction): void => {
  const {
    offerType,
    stockSymbol,
    stockName,
    minQuantity,
    maxQuantity,
    pricePerShare,
    paymentMethods
  } = req.body;

  // Validate offer type
  if (!offerType || !['BUY', 'SELL', 'SWAP'].includes(offerType)) {
    res.status(400).json({ message: 'Invalid offer type. Must be BUY, SELL, or SWAP' });
    return;
  }

  // Validate stock info
  if (!stockSymbol || typeof stockSymbol !== 'string' || stockSymbol.trim().length === 0) {
    res.status(400).json({ message: 'Valid stock symbol is required' });
    return;
  }

  if (!stockName || typeof stockName !== 'string' || stockName.trim().length === 0) {
    res.status(400).json({ message: 'Stock name is required' });
    return;
  }

  // Validate quantities
  if (!minQuantity || typeof minQuantity !== 'number' || minQuantity < 1) {
    res.status(400).json({ message: 'Minimum quantity must be at least 1' });
    return;
  }

  if (!maxQuantity || typeof maxQuantity !== 'number' || maxQuantity < minQuantity) {
    res.status(400).json({ message: 'Maximum quantity must be greater than or equal to minimum quantity' });
    return;
  }

  // Validate price
  if (!pricePerShare || typeof pricePerShare !== 'number' || pricePerShare <= 0) {
    res.status(400).json({ message: 'Price per share must be greater than 0' });
    return;
  }

  // Validate payment methods
  if (!Array.isArray(paymentMethods) || paymentMethods.length === 0) {
    res.status(400).json({ message: 'At least one payment method is required' });
    return;
  }

  // Additional validation for SWAP offers
  if (offerType === 'SWAP') {
    const { swapStockSymbol, swapStockName, swapRatio } = req.body;

    if (!swapStockSymbol || typeof swapStockSymbol !== 'string') {
      res.status(400).json({ message: 'Swap stock symbol is required for SWAP offers' });
      return;
    }

    if (!swapStockName || typeof swapStockName !== 'string') {
      res.status(400).json({ message: 'Swap stock name is required for SWAP offers' });
      return;
    }

    if (!swapRatio || typeof swapRatio !== 'number' || swapRatio <= 0) {
      res.status(400).json({ message: 'Valid swap ratio is required for SWAP offers' });
      return;
    }
  }

  next();
};

/**
 * Validate initiate trade request
 */
export const validateInitiateTrade = (req: Request, res: Response, next: NextFunction): void => {
  const { offerId, quantity, paymentMethod } = req.body;

  if (!offerId || typeof offerId !== 'string') {
    res.status(400).json({ message: 'Valid offer ID is required' });
    return;
  }

  if (!quantity || typeof quantity !== 'number' || quantity < 1) {
    res.status(400).json({ message: 'Quantity must be at least 1' });
    return;
  }

  if (!paymentMethod || typeof paymentMethod !== 'string') {
    res.status(400).json({ message: 'Payment method is required' });
    return;
  }

  next();
};