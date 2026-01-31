import axios from 'axios';

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY;
const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

interface StockQuote {
  c: number; // Current price
  d: number; // Change
  dp: number; // Percent change
  h: number; // High price of the day
  l: number; // Low price of the day
  o: number; // Open price of the day
  pc: number; // Previous close price
  t: number; // Timestamp
}

interface StockPriceCache {
  [symbol: string]: {
    price: number;
    timestamp: number;
  };
}

// Cache prices for 1 minute to avoid rate limits
const priceCache: StockPriceCache = {};
const CACHE_DURATION = 60 * 1000; // 1 minute

export const getStockPrice = async (symbol: string): Promise<number | null> => {
  try {
    // Check cache first
    const cached = priceCache[symbol];
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.price;
    }

    // Fetch from Finnhub
    const response = await axios.get<StockQuote>(`${FINNHUB_BASE_URL}/quote`, {
      params: {
        symbol: symbol.toUpperCase(),
        token: FINNHUB_API_KEY
      }
    });

    const price = response.data.c;

    // Cache the price
    if (price && price > 0) {
      priceCache[symbol] = {
        price,
        timestamp: Date.now()
      };
      return price;
    }

    return null;
  } catch (error) {
    console.error(`Error fetching price for ${symbol}:`, error);
    return null;
  }
};

export const getMultipleStockPrices = async (symbols: string[]): Promise<{ [symbol: string]: number }> => {
  try {
    // Remove duplicates
    const uniqueSymbols = [...new Set(symbols)];
    
    // Fetch all prices in parallel
    const pricePromises = uniqueSymbols.map(async (symbol) => {
      const price = await getStockPrice(symbol);
      return { symbol, price };
    });

    const results = await Promise.all(pricePromises);

    // Build price map
    const priceMap: { [symbol: string]: number } = {};
    results.forEach(({ symbol, price }) => {
      if (price !== null) {
        priceMap[symbol] = price;
      }
    });

    return priceMap;
  } catch (error) {
    console.error('Error fetching multiple stock prices:', error);
    return {};
  }
};

// Clear cache periodically (optional, for long-running servers)
export const clearPriceCache = () => {
  const now = Date.now();
  Object.keys(priceCache).forEach(symbol => {
    if (priceCache[symbol] && now - priceCache[symbol].timestamp > CACHE_DURATION) {
      delete priceCache[symbol];
    }
  });
};