// Frontend logic (no login required)
const API_BASE = "";
const platformSelect = document.getElementById("platform");
const assetSelect = document.getElementById("asset");
const expirySelect = document.getElementById("expiry");
const signalTxt = document.getElementById("signalTxt");
const signalMeta = document.getElementById("signalMeta");
const signalBox = document.getElementById("signalBox");
const placeTradeBtn = document.getElementById("placeTradeBtn");
const logBox = document.getElementById("log");
const startAuto = document.getElementById("startAuto");
const stopAuto = document.getElementById("stopAuto");
const amountInput = document.getElementById("amount");
const beep = document.getElementById("beep");

let pollInterval = 5000;
let poller = null;
let autoRunning = false;
let lastSignal = null;

async function loadAssets() {
  const resp = await fetch("/api/assets");
  const j = await resp.json();
  platformSelect.innerHTML = "";
  j.platforms.forEach(p => {
    const opt = document.createElement("option");
    opt.value = p.name;
    opt.textContent = p.name;
    platformSelect.appendChild(opt);
  });
  populateAssets();
}
function populateAssets() {
  const selected = platformSelect.value;
  fetch("/api/assets").then(r=>r.json()).then(j=>{
    const p = j.platforms.find(x=>x.name===selected) || j.platforms[0];
    assetSelect.innerHTML = "";
    p.assets.forEach(a=>{
      const opt = document.createElement("option");
      opt.value = a; opt.textContent = a;
      assetSelect.appendChild(opt);
    });
  });
}

async function pollSignal() {
  const asset = assetSelect.value;
  const expiry = expirySelect.value;
  try {
    const resp = await fetch(`/api/signals?asset=${encodeURIComponent(asset)}&expiry=${expiry}`);
    const j = await resp.json();
    if (j.ok && j.signal) {
      lastSignal = j.signal;
      showSignal(j.signal);
      if (Notification && Notification.permission === "granted") {
        new Notification("Signal: " + j.signal.asset, { body: `${j.signal.direction} | ${j.signal.confidence}% | expiry ${j.signal.expiry}` });
      }
      try { beep.currentTime = 0; beep.play(); } catch(e){}
      if (autoRunning) {
        placeAutoTrade(j.signal);
      }
    }
  } catch (e) {}
}

function showSignal(sig) {
  signalTxt.textContent = `${sig.direction}`;
  signalMeta.textContent = `Asset: ${sig.asset} | RSI: ${sig.rsi} | Confidence: ${sig.confidence}% | Last: ${sig.last}`;
}

async function placeAutoTrade(signal) {
  const payload = {
    asset: signal.asset,
    expiry: document.getElementById("expiry").value,
    direction: signal.direction,
    amount: Number(amountInput.value) || 100
  };
  try {
    const resp = await fetch("/api/auto-trade", {method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(payload)});
    const j = await resp.json();
    if (j.ok) {
      addLog(`Auto-trade placed: ${j.tradeId} ${j.asset} ${j.direction} ${j.amount} at expiry ${j.expiry}`);
      notify(`Trade placed: ${j.tradeId}`);
    } else {
      addLog("Auto-trade failed: " + (j.message||"unknown"));
    }
  } catch (e) {
    addLog("Auto-trade network error");
  }
}

async function placeManualTrade() {
  if (!lastSignal) { addLog("No signal to place"); return; }
  const payload = {
    asset: lastSignal.asset,
    expiry: document.getElementById("expiry").value,
    direction: lastSignal.direction,
    amount: Number(amountInput.value) || 100
  };
  try {
    const resp = await fetch("/api/auto-trade", {method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(payload)});
    const j = await resp.json();
    if (j.ok) {
      addLog(`Manual trade placed: ${j.tradeId} ${j.asset} ${j.direction} ${j.amount}`);
      notify(`Manual trade placed: ${j.tradeId}`);
    } else {
      addLog("Manual trade failed");
    }
  } catch (e) {
    addLog("Manual trade network error");
  }
}

function addLog(txt) {
  const d = new Date();
  const line = document.createElement("div");
  line.textContent = `[${d.toLocaleTimeString()}] ${txt}`;
  logBox.prepend(line);
}

function notify(txt) {
  if (Notification && Notification.permission === "granted") {
    new Notification("WinInOne", { body: txt });
  } else {
    alert(txt);
  }
}

function startPolling() {
  if (poller) clearInterval(poller);
  poller = setInterval(pollSignal, 5000);
  pollSignal();
}

platformSelect.addEventListener("change", populateAssets);
placeTradeBtn.addEventListener("click", placeManualTrade);

startAuto.addEventListener("click", ()=>{
  autoRunning = true;
  startAuto.classList.add("hidden");
  stopAuto.classList.remove("hidden");
  addLog("Auto-trade started");
});
stopAuto.addEventListener("click", ()=>{
  autoRunning = false;
  startAuto.classList.remove("hidden");
  stopAuto.classList.add("hidden");
  addLog("Auto-trade stopped");
});

// On load
loadAssets().then(()=>{ startPolling(); });

// request notification permission
if (Notification && Notification.permission !== "granted") {
  Notification.requestPermission();
}