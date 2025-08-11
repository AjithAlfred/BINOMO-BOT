/*
  Express backend - No login required.
  - GET  /api/assets -> returns platforms+assets
  - GET  /api/signals?asset=...&expiry=... -> returns a generated signal (RSI+Bollinger calc on synthetic data)
  - POST /api/auto-trade -> simulate placing trade (no auth)
  Serves static frontend files from ../frontend
*/
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const helmet = require("helmet");
const path = require("path");

const app = express();
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());

const PORT = process.env.PORT || 3000;

// Assets & platforms (sample comprehensive list)
app.get("/api/assets", (req, res) => {
  const platforms = [
    {
      name: "BINOMO",
      assets: [
        "CRYPTO IDX","BTC/USD","ETH/USD","LTC/USD","DOGE/USD",
        "EUR/USD","GBP/USD","USD/JPY","AUD/USD","USD/INR","USD/PKR","USD/PHP",
        "GOLD","SILVER","OIL","NASDAQ","AAPL","TSLA"
      ]
    },
    {
      name: "OTC",
      assets: ["EUR/USD (OTC)","USD/JPY (OTC)","USD/INR (OTC)","Gold (OTC)"]
    },
    {
      name: "VIP",
      assets: ["CRYPTO VIP 1","CRYPTO VIP 2","GOLD VIP"]
    }
  ];
  res.json({ ok:true, platforms });
});

// Utility: simple RSI and Bollinger from price array (JS)
function calculateRSI(closes, period=14) {
  if (closes.length < period+1) return null;
  let gains=0, losses=0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[closes.length - 1 - (period - i)] - closes[closes.length - 2 - (period - i)];
    if (diff>0) gains += diff; else losses += Math.abs(diff);
  }
  const avgGain = gains/period;
  const avgLoss = losses/period;
  if (avgLoss === 0) return 100;
  const rs = avgGain/avgLoss;
  const rsi = 100 - (100/(1+rs));
  return Math.round(rsi*100)/100;
}
function calculateBollinger(closes, period=20, mult=2) {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const mean = slice.reduce((a,b)=>a+b,0)/period;
  const variance = slice.reduce((a,b)=>a + Math.pow(b-mean,2),0)/period;
  const sd = Math.sqrt(variance);
  return {
    middle: Math.round(mean*100000)/100000,
    upper: Math.round((mean + mult*sd)*100000)/100000,
    lower: Math.round((mean - mult*sd)*100000)/100000,
    sd: Math.round(sd*100000)/100000
  };
}

// generate synthetic price series for demo (a quick sine+noise)
function generatePrices(n=100, base=100) {
  const arr=[];
  for (let i=0;i<n;i++) {
    const noise = (Math.random()-0.5)*2;
    const val = base + Math.sin(i/5)*2 + noise;
    arr.push(Math.round(val*100000)/100000);
  }
  return arr;
}

app.get("/api/signals", (req, res) => {
  const asset = req.query.asset || "BTC/USD";
  const expiry = parseInt(req.query.expiry) || 1;
  // generate sample prices and compute indicators
  const prices = generatePrices(100, 100 + Math.random()*50);
  const closes = prices;
  const rsi = calculateRSI(closes, 14) || 50;
  const bb = calculateBollinger(closes, 20, 2) || {upper:0,lower:0,middle:0};
  // crude rule: if last close > upper -> DOWN (reversion), if last close < lower -> UP, else use RSI
  const last = closes[closes.length-1];
  let direction = "NEUTRAL";
  if (last > bb.upper) direction = "DOWN";
  else if (last < bb.lower) direction = "UP";
  else direction = (rsi < 40) ? "UP" : (rsi > 60 ? "DOWN" : "NEUTRAL");
  // confidence heuristic
  let confidence = 50 + (Math.abs(rsi-50)/50)*30;
  if (direction==="NEUTRAL") confidence = 40 + Math.random()*20;
  confidence = Math.round(Math.min(99, confidence));
  const signal = {
    asset, expiry: expiry + "m", direction, confidence, timestamp: Date.now(), rsi, bollinger: bb, last
  };
  res.json({ ok:true, signal });
});

// Auto-trade simulation (no auth)
app.post("/api/auto-trade", (req, res) => {
  const { asset, expiry, direction, amount } = req.body || {};
  const tradeId = "TID" + Math.floor(Math.random()*1000000);
  const placedAt = Date.now();
  return res.json({ ok:true, tradeId, status:"placed", asset, expiry, direction, amount, placedAt });
});

// serve frontend static files (if any)
const frontendPath = path.join(__dirname, "..", "frontend");
app.use(express.static(frontendPath));
app.get("/", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

app.listen(PORT, ()=>{
  console.log("WinInOne backend (no-login) listening on port", PORT);
});