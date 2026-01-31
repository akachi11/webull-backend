// controllers/stockController.ts
import { Request, Response } from 'express';
import axios from 'axios';

const FINNHUB_API_KEY: string = process.env.FINNHUB_API_KEY || '';
const FINNHUB_BASE_URL: string = 'https://finnhub.io/api/v1';

// Interfaces
interface StockQuote {
  c: number;  // Current price
  h: number;  // High price of the day
  l: number;  // Low price of the day
  o: number;  // Open price of the day
  pc: number; // Previous close price
  t: number;  // Timestamp
}

interface Stock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  high?: number;
  low?: number;
  open?: number;
  previousClose?: number;
  logo?: string;
}

interface CacheItem {
  data: any;
  timestamp: number;
}

interface StockCache {
  [key: string]: CacheItem;
}

// Cache
const stockCache: StockCache = {};
const CACHE_DURATION: number = 60000; // 1 minute
const LOGO_CACHE_DURATION: number = 86400000; // 24 hours

// Popular stocks list (hardcoded)
const POPULAR_STOCKS = [
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'MSFT', name: 'Microsoft Corporation' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.' },
  { symbol: 'TSLA', name: 'Tesla Inc.' },
  { symbol: 'META', name: 'Meta Platforms Inc.' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.' },
  { symbol: 'V', name: 'Visa Inc.' },
  { symbol: 'WMT', name: 'Walmart Inc.' }
];

/**
 * Helper: Get stock logo
 * Uses multiple fallback sources for logo
 */
async function getStockLogo(symbol: string): Promise<string> {
  const cacheKey = `logo_${symbol}`;
  const now = Date.now();

  // Check cache
  if (stockCache[cacheKey] && now - stockCache[cacheKey].timestamp < LOGO_CACHE_DURATION) {
    return stockCache[cacheKey].data;
  }

  try {
    // Try Finnhub company profile first
    const profileResponse = await axios.get(`${FINNHUB_BASE_URL}/stock/profile2`, {
      params: {
        symbol: symbol,
        token: FINNHUB_API_KEY
      }
    });

    if (profileResponse.data?.logo) {
      stockCache[cacheKey] = { data: profileResponse.data.logo, timestamp: now };
      return profileResponse.data.logo;
    }
  } catch (error) {
    console.error(`Error fetching logo from Finnhub for ${symbol}`);
  }

  // Fallback to Logo.dev (free service)
  const fallbackLogo = `https://img.logo.dev/ticker/${symbol}?token=pk_X-ejUFjGQEWaPTSani-pUQ`;
  stockCache[cacheKey] = { data: fallbackLogo, timestamp: now };
  return fallbackLogo;
}

/**
 * Helper: Get stock quote from Finnhub
 */
async function getStockQuote(symbol: string): Promise<StockQuote | null> {
  try {
    const response = await axios.get<StockQuote>(`${FINNHUB_BASE_URL}/quote`, {
      params: {
        symbol: symbol,
        token: FINNHUB_API_KEY
      }
    });
    return response.data;
  } catch (error) {
    console.error(`Error fetching quote for ${symbol}:`, error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

async function getUSStockSymbols(limit: number): Promise<{ symbol: string; description: string }[]> {
  try {
    const response = await axios.get(`${FINNHUB_BASE_URL}/stock/symbol`, {
      params: {
        exchange: 'US',
        token: FINNHUB_API_KEY
      }
    });

    return response.data
      .filter((s: any) => s.type === 'Common Stock')
      .slice(0, limit);
  } catch (error) {
    console.error('Error fetching US stock symbols:', error);
    return [];
  }
}

async function buildStock(symbol: string, name: string, quote: StockQuote): Promise<Stock> {
  const change = quote.c - quote.pc;
  const changePercent = (change / quote.pc) * 100;

  // Get logo
  const logo = await getStockLogo(symbol);

  return {
    symbol,
    name,
    price: quote.c,
    change: parseFloat(change.toFixed(2)),
    changePercent: parseFloat(changePercent.toFixed(2)),
    high: quote.h,
    low: quote.l,
    open: quote.o,
    previousClose: quote.pc,
    logo
  };
}

/**
 * GET /api/stocks/popular
 * Get popular stocks with live prices
 */
export const getPopularStocks = async (req: Request, res: Response): Promise<void> => {
  try {
    const now = Date.now();
    if (stockCache.popular && now - stockCache.popular.timestamp < CACHE_DURATION) {
      res.json({ stocks: stockCache.popular.data });
      return;
    }

    const stocks = (
      await Promise.all(
        POPULAR_STOCKS.map(async (s) => {
          const quote = await getStockQuote(s.symbol);
          if (!quote || quote.c === 0) return null;
          return await buildStock(s.symbol, s.name, quote);
        })
      )
    ).filter(Boolean) as Stock[];

    stockCache.popular = { data: stocks, timestamp: now };
    res.json({ stocks });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch popular stocks' });
  }
};

export const getAllStocks = async (req: Request, res: Response): Promise<void> => {
  try {
    const cacheKey = 'all_stocks';
    const now = Date.now();

    if (stockCache[cacheKey] && now - stockCache[cacheKey].timestamp < CACHE_DURATION) {
      res.json({ stocks: stockCache[cacheKey].data });
      return;
    }

    const symbols = await getUSStockSymbols(50);

    const stocks = (
      await Promise.all(
        symbols.map(async (s) => {
          const quote = await getStockQuote(s.symbol);
          if (!quote || quote.c === 0) return null;
          return await buildStock(s.symbol, s.description, quote);
        })
      )
    ).filter(Boolean) as Stock[];

    stockCache[cacheKey] = { data: stocks, timestamp: now };
    res.json({ stocks });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch all stocks' });
  }
};

/**
 * GET /api/stocks/quote/:symbol
 * Get real-time quote for a specific stock
 */
export const getSingleStockQuote = async (req: Request, res: Response): Promise<void> => {
  try {
    const { symbol } = req.params;
    const upperSymbol: string = (symbol as string).toUpperCase();

    // Check cache
    const cacheKey: string = `quote_${upperSymbol}`;
    const now: number = Date.now();
    if (stockCache[cacheKey] && (now - stockCache[cacheKey].timestamp) < CACHE_DURATION) {
      res.json(stockCache[cacheKey].data);
      return;
    }

    const quote = await getStockQuote(upperSymbol);

    if (!quote || quote.c === 0) {
      res.status(404).json({ message: 'Stock not found' });
      return;
    }

    const currentPrice: number = quote.c;
    const previousClose: number = quote.pc;
    const change: number = currentPrice - previousClose;
    const changePercent: number = (change / previousClose) * 100;

    // Get logo
    const logo = await getStockLogo(upperSymbol);

    const stockData = {
      symbol: upperSymbol,
      name: upperSymbol,
      price: currentPrice,
      change: parseFloat(change.toFixed(2)),
      changePercent: parseFloat(changePercent.toFixed(2)),
      high: quote.h,
      low: quote.l,
      open: quote.o,
      previousClose: quote.pc,
      timestamp: quote.t,
      logo
    };

    // Update cache
    stockCache[cacheKey] = {
      data: stockData,
      timestamp: now
    };

    res.json(stockData);
  } catch (error) {
    console.error('Error fetching stock quote:', error);
    res.status(500).json({ message: 'Failed to fetch stock quote' });
  }
};

/**
 * GET /api/stocks/search/:query
 * Search for stocks by symbol or name
 */
export const searchStocks = async (req: Request, res: Response): Promise<void> => {
  try {
    const { query } = req.params;
    
    const response = await axios.get(`${FINNHUB_BASE_URL}/search`, {
      params: {
        q: query,
        token: FINNHUB_API_KEY
      }
    });

    const results: any[] = response.data.result || [];
    
    // Filter for US stocks only and limit to 10 results
    const filteredResults = await Promise.all(
      results
        .filter((stock: any) => stock.type === 'Common Stock')
        .slice(0, 10)
        .map(async (stock: any) => {
          const logo = await getStockLogo(stock.symbol);
          return {
            symbol: stock.symbol,
            name: stock.description,
            type: stock.type,
            logo
          };
        })
    );

    res.json({ results: filteredResults });
  } catch (error) {
    console.error('Error searching stocks:', error);
    res.status(500).json({ message: 'Failed to search stocks' });
  }
};

/**
 * POST /api/stocks/batch-quotes
 * Get quotes for multiple symbols at once
 */
export const getBatchQuotes = async (req: Request, res: Response): Promise<void> => {
  try {
    const { symbols }: { symbols?: string[] } = req.body;

    if (!Array.isArray(symbols) || symbols.length === 0) {
      res.status(400).json({ message: 'Invalid symbols array' });
      return;
    }

    const quotes = await Promise.all(
      symbols.map(async (symbol: string) => {
        const quote = await getStockQuote(symbol);
        
        if (!quote || quote.c === 0) return null;

        const currentPrice: number = quote.c;
        const previousClose: number = quote.pc;
        const change: number = currentPrice - previousClose;
        const changePercent: number = (change / previousClose) * 100;

        // Get logo
        const logo = await getStockLogo(symbol);

        return {
          symbol,
          price: currentPrice,
          change: parseFloat(change.toFixed(2)),
          changePercent: parseFloat(changePercent.toFixed(2)),
          logo
        };
      })
    );

    const validQuotes = quotes.filter((q): q is NonNullable<typeof q> => q !== null);
    res.json({ quotes: validQuotes });
  } catch (error) {
    console.error('Error fetching batch quotes:', error);
    res.status(500).json({ message: 'Failed to fetch batch quotes' });
  }
};

// backend/src/controllers/stockController.ts - Add to existing file

/**
 * GET /api/stocks/details/:symbol
 * Get comprehensive stock details including company info
 */
export const getStockDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const { symbol } = req.params;
    const upperSymbol = (symbol as string).toUpperCase();

    const cacheKey = `details_${upperSymbol}`;
    const now = Date.now();

    if (stockCache[cacheKey] && now - stockCache[cacheKey].timestamp < CACHE_DURATION) {
      res.json(stockCache[cacheKey].data);
      return;
    }

    // Get quote
    const quote = await getStockQuote(upperSymbol);
    if (!quote || quote.c === 0) {
      res.status(404).json({ message: 'Stock not found' });
      return;
    }

    // Get company profile
    let profile: any = {};
    try {
      const profileResponse = await axios.get(`${FINNHUB_BASE_URL}/stock/profile2`, {
        params: { symbol: upperSymbol, token: FINNHUB_API_KEY }
      });
      profile = profileResponse.data || {};
    } catch (error) {
      console.error('Error fetching profile:', error);
    }

    // Get company news
    let news: any[] = [];
    try {
      const newsResponse = await axios.get(`${FINNHUB_BASE_URL}/company-news`, {
        params: {
          symbol: upperSymbol,
          from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          to: new Date().toISOString().split('T')[0],
          token: FINNHUB_API_KEY
        }
      });
      news = (newsResponse.data || []).slice(0, 5);
    } catch (error) {
      console.error('Error fetching news:', error);
    }

    const logo = await getStockLogo(upperSymbol);

    const stockDetails = {
      symbol: upperSymbol,
      name: profile.name || upperSymbol,
      logo,
      price: quote.c,
      change: parseFloat((quote.c - quote.pc).toFixed(2)),
      changePercent: parseFloat((((quote.c - quote.pc) / quote.pc) * 100).toFixed(2)),
      high: quote.h,
      low: quote.l,
      open: quote.o,
      previousClose: quote.pc,
      marketCap: profile.marketCapitalization,
      sharesOutstanding: profile.shareOutstanding,
      country: profile.country,
      currency: profile.currency,
      exchange: profile.exchange,
      ipo: profile.ipo,
      industry: profile.finnhubIndustry,
      weburl: profile.weburl,
      news
    };

    stockCache[cacheKey] = { data: stockDetails, timestamp: now };
    res.json(stockDetails);
  } catch (error) {
    console.error('Error fetching stock details:', error);
    res.status(500).json({ message: 'Failed to fetch stock details' });
  }
};

// backend/src/controllers/stockController.ts

/**
 * GET /api/stocks/candles/:symbol
 * Get historical price data for charts using Alpha Vantage (free alternative)
 */
export const getStockCandles = async (req: Request, res: Response): Promise<void> => {
  try {
    const { symbol } = req.params;
    const { resolution = 'D' } = req.query;

    const upperSymbol = (symbol as string).toUpperCase();
    
    // Use Alpha Vantage for free historical data
    // Get your free API key from: https://www.alphavantage.co/support/#api-key
    const ALPHA_VANTAGE_KEY = process.env.ALPHA_VANTAGE_API_KEY || 'demo';
    
    let interval = 'TIME_SERIES_DAILY';
    if (resolution === '5' || resolution === '15' || resolution === '30') {
      interval = 'TIME_SERIES_INTRADAY';
    }

    const cacheKey = `candles_${upperSymbol}_${resolution}`;
    const now = Date.now();
    
    if (stockCache[cacheKey] && now - stockCache[cacheKey].timestamp < CACHE_DURATION * 5) {
      res.json(stockCache[cacheKey].data);
      return;
    }

    let url = '';
    if (interval === 'TIME_SERIES_INTRADAY') {
      url = `https://www.alphavantage.co/query?function=TIME_SERIES_INTRADAY&symbol=${upperSymbol}&interval=5min&apikey=${ALPHA_VANTAGE_KEY}`;
    } else {
      url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${upperSymbol}&apikey=${ALPHA_VANTAGE_KEY}`;
    }

    const response = await axios.get(url);

    if (response.data['Error Message'] || response.data['Note']) {
      res.status(429).json({ message: 'API rate limit reached. Please try again later.' });
      return;
    }

    const timeSeries = response.data['Time Series (Daily)'] || 
                       response.data['Time Series (5min)'] || 
                       {};

    if (Object.keys(timeSeries).length === 0) {
      // Fallback: return mock data based on current price
      const quote = await getStockQuote(upperSymbol);
      if (quote && quote.c > 0) {
        const mockData = generateMockChartData(quote.c, quote.pc);
        stockCache[cacheKey] = { data: mockData, timestamp: now };
        res.json(mockData);
        return;
      }
      
      res.status(404).json({ message: 'No data available' });
      return;
    }

    // Convert to our format
    const dates = Object.keys(timeSeries).reverse().slice(-100); // Last 100 data points
    const chartData = {
      t: dates.map(date => new Date(date).getTime() / 1000),
      c: dates.map(date => parseFloat(timeSeries[date]['4. close'])),
      o: dates.map(date => parseFloat(timeSeries[date]['1. open'])),
      h: dates.map(date => parseFloat(timeSeries[date]['2. high'])),
      l: dates.map(date => parseFloat(timeSeries[date]['3. low'])),
      v: dates.map(date => parseFloat(timeSeries[date]['5. volume'] || '0')),
      s: 'ok'
    };

    stockCache[cacheKey] = { data: chartData, timestamp: now };
    res.json(chartData);
  } catch (error) {
    console.error('Error fetching candles:', error);
    
    // Fallback to mock data
    try {
      const quote = await getStockQuote((req.params.symbol as string).toUpperCase());
      if (quote && quote.c > 0) {
        const mockData = generateMockChartData(quote.c, quote.pc);
        res.json(mockData);
        return;
      }
    } catch (e) {
      console.error('Error generating mock data:', e);
    }
    
    res.status(500).json({ message: 'Failed to fetch chart data' });
  }
};

/**
 * Helper function to generate realistic mock chart data
 */
function generateMockChartData(currentPrice: number, previousClose: number) {
  const days = 30;
  const now = Math.floor(Date.now() / 1000);
  const dayInSeconds = 24 * 60 * 60;
  
  const times: number[] = [];
  const closes: number[] = [];
  const opens: number[] = [];
  const highs: number[] = [];
  const lows: number[] = [];
  
  let price = previousClose;
  const volatility = currentPrice * 0.02; // 2% daily volatility
  
  for (let i = days; i >= 0; i--) {
    const timestamp = now - (i * dayInSeconds);
    times.push(timestamp);
    
    // Generate realistic price movement
    const change = (Math.random() - 0.5) * volatility;
    const open = price;
    const close = i === 0 ? currentPrice : price + change;
    const high = Math.max(open, close) * (1 + Math.random() * 0.01);
    const low = Math.min(open, close) * (1 - Math.random() * 0.01);
    
    opens.push(open);
    closes.push(close);
    highs.push(high);
    lows.push(low);
    
    price = close;
  }
  
  return {
    t: times,
    c: closes,
    o: opens,
    h: highs,
    l: lows,
    s: 'ok'
  };
}