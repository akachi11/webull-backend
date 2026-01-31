// backend/src/models/Portfolio.ts
import mongoose, { Document } from 'mongoose';

export interface IPortfolioStock {
  symbol: string;
  name: string;
  shares: number;
  avgPrice: number;
  totalInvested: number;
}

export interface IPortfolio extends Document {
  userId: mongoose.Types.ObjectId;
  stocks: IPortfolioStock[];
  cash: number;
  totalValue: number;
}

const portfolioStockSchema = new mongoose.Schema({
  symbol: { type: String, required: true },
  name: { type: String, required: true },
  shares: { type: Number, required: true },
  avgPrice: { type: Number, required: true },
  totalInvested: { type: Number, required: true }
});

const portfolioSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  stocks: [portfolioStockSchema],
  cash: {
    type: Number,
    default: 100000 // Starting cash: $100,000
  },
  totalValue: {
    type: Number,
    default: 100000
  }
}, { timestamps: true });

export default mongoose.model<IPortfolio>('Portfolio', portfolioSchema);