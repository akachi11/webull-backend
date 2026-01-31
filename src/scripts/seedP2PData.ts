// scripts/seedP2PData.ts
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Trader from '../models/Trader.js';
import P2POffer from '../models/P2POffer.js';

dotenv.config();

const STOCKS = [
  { symbol: 'AAPL', name: 'Apple Inc.', basePrice: 178.50 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', basePrice: 374.20 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', basePrice: 140.85 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', basePrice: 155.30 },
  { symbol: 'TSLA', name: 'Tesla Inc.', basePrice: 242.80 },
  { symbol: 'META', name: 'Meta Platforms Inc.', basePrice: 485.20 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', basePrice: 495.40 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', basePrice: 178.90 },
  { symbol: 'V', name: 'Visa Inc.', basePrice: 258.40 },
  { symbol: 'WMT', name: 'Walmart Inc.', basePrice: 165.80 }
];

const TRADERS_DATA = [
  // Elite Traders (10)
  { firstName: 'Marcus', lastName: 'Johnson', rating: 4.9, totalTrades: 342, completedTrades: 338, isVerified: true },
  { firstName: 'Sarah', lastName: 'Williams', rating: 4.95, totalTrades: 289, completedTrades: 287, isVerified: true },
  { firstName: 'David', lastName: 'Chen', rating: 4.85, totalTrades: 256, completedTrades: 251, isVerified: true },
  { firstName: 'Jennifer', lastName: 'Martinez', rating: 4.92, totalTrades: 312, completedTrades: 309, isVerified: true },
  { firstName: 'Michael', lastName: 'Thompson', rating: 4.88, totalTrades: 278, completedTrades: 275, isVerified: true },
  { firstName: 'Emily', lastName: 'Anderson', rating: 4.93, totalTrades: 301, completedTrades: 299, isVerified: true },
  { firstName: 'James', lastName: 'Rodriguez', rating: 4.87, totalTrades: 267, completedTrades: 263, isVerified: true },
  { firstName: 'Ashley', lastName: 'Davis', rating: 4.91, totalTrades: 294, completedTrades: 292, isVerified: true },
  { firstName: 'Christopher', lastName: 'Lee', rating: 4.89, totalTrades: 283, completedTrades: 280, isVerified: true },
  { firstName: 'Jessica', lastName: 'Wilson', rating: 4.94, totalTrades: 318, completedTrades: 316, isVerified: true },

  // Experienced Traders (15)
  { firstName: 'Robert', lastName: 'Brown', rating: 4.75, totalTrades: 198, completedTrades: 192, isVerified: true },
  { firstName: 'Michelle', lastName: 'Taylor', rating: 4.78, totalTrades: 215, completedTrades: 210, isVerified: true },
  { firstName: 'Daniel', lastName: 'Garcia', rating: 4.72, totalTrades: 187, completedTrades: 181, isVerified: true },
  { firstName: 'Amanda', lastName: 'Moore', rating: 4.81, totalTrades: 234, completedTrades: 230, isVerified: true },
  { firstName: 'Kevin', lastName: 'Jackson', rating: 4.76, totalTrades: 206, completedTrades: 200, isVerified: true },
  { firstName: 'Lisa', lastName: 'White', rating: 4.79, totalTrades: 223, completedTrades: 218, isVerified: true },
  { firstName: 'Brian', lastName: 'Harris', rating: 4.74, totalTrades: 195, completedTrades: 189, isVerified: true },
  { firstName: 'Nicole', lastName: 'Martin', rating: 4.82, totalTrades: 241, completedTrades: 237, isVerified: true },
  { firstName: 'Ryan', lastName: 'Thompson', rating: 4.77, totalTrades: 212, completedTrades: 207, isVerified: false },
  { firstName: 'Stephanie', lastName: 'Young', rating: 4.73, totalTrades: 189, completedTrades: 183, isVerified: true },
  { firstName: 'Jason', lastName: 'King', rating: 4.80, totalTrades: 228, completedTrades: 224, isVerified: true },
  { firstName: 'Rachel', lastName: 'Wright', rating: 4.71, totalTrades: 176, completedTrades: 170, isVerified: false },
  { firstName: 'Brandon', lastName: 'Lopez', rating: 4.83, totalTrades: 247, completedTrades: 243, isVerified: true },
  { firstName: 'Samantha', lastName: 'Hill', rating: 4.75, totalTrades: 201, completedTrades: 196, isVerified: true },
  { firstName: 'Andrew', lastName: 'Scott', rating: 4.78, totalTrades: 219, completedTrades: 214, isVerified: true },

  // Good Traders (15)
  { firstName: 'Matthew', lastName: 'Green', rating: 4.65, totalTrades: 145, completedTrades: 138, isVerified: true },
  { firstName: 'Brittany', lastName: 'Adams', rating: 4.68, totalTrades: 156, completedTrades: 150, isVerified: false },
  { firstName: 'Joshua', lastName: 'Baker', rating: 4.62, totalTrades: 132, completedTrades: 125, isVerified: true },
  { firstName: 'Megan', lastName: 'Nelson', rating: 4.70, totalTrades: 167, completedTrades: 162, isVerified: true },
  { firstName: 'Justin', lastName: 'Carter', rating: 4.64, totalTrades: 142, completedTrades: 135, isVerified: false },
  { firstName: 'Lauren', lastName: 'Mitchell', rating: 4.69, totalTrades: 161, completedTrades: 156, isVerified: true },
  { firstName: 'Tyler', lastName: 'Perez', rating: 4.61, totalTrades: 128, completedTrades: 121, isVerified: false },
  { firstName: 'Kayla', lastName: 'Roberts', rating: 4.67, totalTrades: 153, completedTrades: 147, isVerified: true },
  { firstName: 'Nathan', lastName: 'Turner', rating: 4.63, totalTrades: 139, completedTrades: 132, isVerified: false },
  { firstName: 'Amber', lastName: 'Phillips', rating: 4.71, totalTrades: 172, completedTrades: 167, isVerified: true },
  { firstName: 'Eric', lastName: 'Campbell', rating: 4.66, totalTrades: 149, completedTrades: 142, isVerified: false },
  { firstName: 'Crystal', lastName: 'Parker', rating: 4.68, totalTrades: 158, completedTrades: 152, isVerified: true },
  { firstName: 'Jordan', lastName: 'Evans', rating: 4.60, totalTrades: 124, completedTrades: 117, isVerified: false },
  { firstName: 'Tiffany', lastName: 'Edwards', rating: 4.72, totalTrades: 178, completedTrades: 173, isVerified: true },
  { firstName: 'Derek', lastName: 'Collins', rating: 4.65, totalTrades: 147, completedTrades: 140, isVerified: true },

  // Moderate Traders (10)
  { firstName: 'Gregory', lastName: 'Stewart', rating: 4.52, totalTrades: 95, completedTrades: 87, isVerified: false },
  { firstName: 'Heather', lastName: 'Morris', rating: 4.58, totalTrades: 108, completedTrades: 101, isVerified: false },
  { firstName: 'Jeremy', lastName: 'Rogers', rating: 4.50, totalTrades: 89, completedTrades: 81, isVerified: false },
  { firstName: 'Monica', lastName: 'Reed', rating: 4.55, totalTrades: 102, completedTrades: 95, isVerified: false },
  { firstName: 'Travis', lastName: 'Cook', rating: 4.53, totalTrades: 98, completedTrades: 90, isVerified: false },
  { firstName: 'Vanessa', lastName: 'Morgan', rating: 4.59, totalTrades: 112, completedTrades: 106, isVerified: true },
  { firstName: 'Patrick', lastName: 'Bell', rating: 4.51, totalTrades: 92, completedTrades: 84, isVerified: false },
  { firstName: 'Danielle', lastName: 'Murphy', rating: 4.56, totalTrades: 105, completedTrades: 98, isVerified: false },
  { firstName: 'Keith', lastName: 'Bailey', rating: 4.54, totalTrades: 100, completedTrades: 93, isVerified: false },
  { firstName: 'Christina', lastName: 'Rivera', rating: 4.57, totalTrades: 110, completedTrades: 103, isVerified: true }
];

const PAYMENT_METHODS = [
  ['Cash Balance', 'Bank Transfer'],
  ['Cash Balance', 'Bank Transfer', 'PayPal'],
  ['Cash Balance', 'PayPal'],
  ['Cash Balance', 'Bank Transfer', 'Crypto'],
  ['Cash Balance'],
  ['Stock Swap']
];

function randomFromArray<T>(array: T[]): T {
  if (array.length === 0) {
    throw new Error('Array must not be empty');
  }
  const index = Math.floor(Math.random() * array.length);
  return array[index]!;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number, decimals: number = 2): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

async function seedDatabase() {
  try {
    console.log('🌱 Starting P2P database seeding...');

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI as string);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    console.log('🗑️  Clearing existing P2P data...');
    await P2POffer.deleteMany({});
    await Trader.deleteMany({});
    
    // Don't delete all users, just find or create P2P traders
    const existingUsers = await User.find({ email: { $regex: /@p2ptrader\.com$/ } });
    await User.deleteMany({ email: { $regex: /@p2ptrader\.com$/ } });
    
    console.log('✅ Cleared existing data');

    // Create Users and Traders
    console.log('👥 Creating traders...');
    const traders = [];
    
    for (const traderData of TRADERS_DATA) {
      // Create user account
      const user = await User.create({
        firstName: traderData.firstName,
        lastName: traderData.lastName,
        email: `${traderData.firstName.toLowerCase()}.${traderData.lastName.toLowerCase()}@p2ptrader.com`,
        password: await bcrypt.hash('Password123!', 10),
        isVerified: true,
        balance: randomInt(50000, 500000)
      });

      // Calculate stats
      const cancelledTrades = traderData.totalTrades - traderData.completedTrades;
      const completionRate = (traderData.completedTrades / traderData.totalTrades) * 100;
      const avgResponseTime = traderData.rating >= 4.8 ? randomInt(10, 25) : 
                              traderData.rating >= 4.7 ? randomInt(20, 40) :
                              traderData.rating >= 4.6 ? randomInt(30, 60) :
                              randomInt(45, 90);
      const tradingVolume = traderData.completedTrades * randomInt(50000, 200000);
      const totalReviews = Math.floor(traderData.totalTrades * 0.7); // 70% of trades get reviewed

      // Create trader profile
      const traderCreateData: any = {
        userId: user._id,
        totalTrades: traderData.totalTrades,
        completedTrades: traderData.completedTrades,
        cancelledTrades,
        rating: traderData.rating,
        totalReviews,
        completionRate,
        isVerified: traderData.isVerified,
        averageResponseTime: avgResponseTime,
        preferredPaymentMethods: randomFromArray(PAYMENT_METHODS),
        tradingVolume,
        joinedDate: new Date(Date.now() - randomInt(180, 730) * 24 * 60 * 60 * 1000), // 6 months to 2 years ago
        lastActiveDate: new Date(Date.now() - randomInt(1, 48) * 60 * 60 * 1000) // Within last 48 hours
      };

      if (traderData.isVerified) {
        traderCreateData.verificationDate = new Date(Date.now() - randomInt(30, 365) * 24 * 60 * 60 * 1000);
      }

      const trader = (await Trader.create(traderCreateData)) as any;

      // Auto-assign badges
      trader.updateBadges();
      await trader.save();

      traders.push({
        trader,
        user,
        firstName: traderData.firstName,
        lastName: traderData.lastName
      });
    }

    console.log(`✅ Created ${traders.length} traders`);

    // Create P2P Offers
    console.log('📝 Creating P2P offers...');
    const offers: any[] = [];
    
    // Create 100-120 offers
    const offerCount = randomInt(100, 120);
    
    for (let i = 0; i < offerCount; i++) {
      const traderInfo = randomFromArray(traders);
      const stock = randomFromArray(STOCKS);
      const offerType = randomFromArray(['BUY', 'SELL', 'SWAP']) as 'BUY' | 'SELL' | 'SWAP';
      
      // Price variation: ±5% from base price
      const priceVariation = randomFloat(-0.05, 0.05);
      const pricePerShare = parseFloat((stock.basePrice * (1 + priceVariation)).toFixed(2));
      
      // Quantity ranges based on trader level
      let minQty, maxQty;
      if (traderInfo.trader.rating >= 4.8) {
        // Elite traders: larger volumes
        minQty = randomInt(5, 20);
        maxQty = randomInt(50, 200);
      } else if (traderInfo.trader.rating >= 4.7) {
        // Good traders: medium volumes
        minQty = randomInt(3, 15);
        maxQty = randomInt(30, 100);
      } else {
        // Regular traders: smaller volumes
        minQty = randomInt(1, 10);
        maxQty = randomInt(10, 50);
      }

      const totalMatches = randomInt(0, Math.floor(traderInfo.trader.completedTrades * 0.3));
      const completedTrades = randomInt(0, totalMatches);

      let offerData: any = {
        traderId: traderInfo.trader._id,
        offerType,
        stockSymbol: stock.symbol,
        stockName: stock.name,
        minQuantity: minQty,
        maxQuantity: maxQty,
        pricePerShare: offerType === 'SWAP' ? 0 : pricePerShare,
        paymentMethods: traderInfo.trader.preferredPaymentMethods,
        minTradeAmount: minQty * pricePerShare,
        maxTradeAmount: maxQty * pricePerShare,
        totalValue: maxQty * pricePerShare,
        totalMatches,
        completedTrades,
        isActive: Math.random() > 0.1, // 90% active
        createdAt: new Date(Date.now() - randomInt(1, 30) * 24 * 60 * 60 * 1000) // Within last 30 days
      };

      // For SWAP offers, add swap details
      if (offerType === 'SWAP') {
        const swapStock = randomFromArray(STOCKS.filter(s => s.symbol !== stock.symbol));
        offerData.swapStockSymbol = swapStock.symbol;
        offerData.swapStockName = swapStock.name;
        offerData.swapRatio = randomFloat(0.5, 3, 2); // Ratio between 0.5 and 3
        offerData.paymentMethods = ['Stock Swap'];
        offerData.minTradeAmount = 0;
        offerData.maxTradeAmount = maxQty * stock.basePrice;
      }

      // Add some offers with terms and conditions
      if (Math.random() > 0.6) {
        const terms = [
          'Payment required within 24 hours',
          'Serious buyers only. No time wasters.',
          'Bank transfer preferred. Fast response guaranteed.',
          'Negotiable on bulk orders (100+ shares)',
          'Looking for long-term trading partners',
          'Quick settlement. Payment within 12 hours.',
          'Flexible on payment method. Contact me first.'
        ];
        offerData.termsAndConditions = randomFromArray(terms);
      }

      // Some offers expire
      if (Math.random() > 0.7) {
        offerData.expiresAt = new Date(Date.now() + randomInt(7, 30) * 24 * 60 * 60 * 1000);
      }

      const offer = await P2POffer.create(offerData) as any;
      offers.push(offer);
    }

    console.log(`✅ Created ${offers.length} P2P offers`);

    // Display summary
    console.log('\n📊 SEEDING SUMMARY');
    console.log('===================');
    console.log(`Total Traders: ${traders.length}`);
    console.log(`  - Verified: ${traders.filter(t => t.trader.isVerified).length}`);
    console.log(`  - Elite (4.8+ rating): ${traders.filter(t => t.trader.rating >= 4.8).length}`);
    console.log(`  - Experienced (4.7+): ${traders.filter(t => t.trader.rating >= 4.7).length}`);
    console.log(`Total Offers: ${offers.length}`);
    console.log(`  - BUY: ${offers.filter(o => o.offerType === 'BUY').length}`);
    console.log(`  - SELL: ${offers.filter(o => o.offerType === 'SELL').length}`);
    console.log(`  - SWAP: ${offers.filter(o => o.offerType === 'SWAP').length}`);
    console.log(`  - Active: ${offers.filter(o => o.isActive).length}`);
    
    console.log('\n📈 OFFERS BY STOCK');
    STOCKS.forEach(stock => {
      const stockOffers = offers.filter(o => o.stockSymbol === stock.symbol);
      console.log(`  ${stock.symbol}: ${stockOffers.length} offers`);
    });

    console.log('\n👤 TOP TRADERS');
    const topTraders = traders
      .sort((a, b) => b.trader.rating - a.trader.rating)
      .slice(0, 5);
    
    topTraders.forEach((t, i) => {
      console.log(`  ${i + 1}. ${t.firstName} ${t.lastName}`);
      console.log(`     Rating: ${t.trader.rating} ⭐ | Trades: ${t.trader.completedTrades} | Verified: ${t.trader.isVerified ? '✓' : '✗'}`);
      console.log(`     Badges: ${t.trader.badges.join(', ')}`);
    });

    console.log('\n✅ Database seeding completed successfully!');
    console.log('\n💡 You can now browse P2P offers in your app');
    console.log('🔐 Test trader login: marcus.johnson@p2ptrader.com / Password123!');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
}

// Run the seed function
seedDatabase();