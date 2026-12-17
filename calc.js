// Landed-cost calculator. landedCost() is pure so it can be checked on its own (node calc.js --test).
function landedCost(i) {
  const feeAmt = i.bid * i.fee / 100;
  const taxAmt = (i.bid + feeAmt) * i.tax / 100;
  const landed = i.bid + feeAmt + taxAmt + i.ship + i.other;
  const pct = i.retail > 0 ? landed / i.retail * 100 : null;
  const sellable = Math.max(0, i.units * (1 - i.dead / 100));
  const perUnit = i.units > 0 ? landed / i.units : null;
  const perSellable = sellable > 0 ? landed / sellable : null;

  // Highest bid whose landed cost is exactly target% of retail.
  const targetLanded = i.retail * i.target / 100;
  const maxBid = Math.max(0, (targetLanded - i.ship - i.other) / ((1 + i.fee / 100) * (1 + i.tax / 100)));

  // Selling: every sellable unit goes at the average price.
  const avgRetail = i.units > 0 ? i.retail / i.units : 0;
  const price = avgRetail * i.sell / 100;
  const netPerSale = price * (1 - i.mfee / 100) - i.out;
  const revenue = price * sellable;
  const sellCosts = revenue * i.mfee / 100 + i.out * sellable;
  const profit = revenue - sellCosts - landed;
  const roi = landed > 0 ? profit / landed * 100 : null;
  const breakEven = netPerSale > 0 ? Math.ceil(landed / netPerSale - 1e-9) : null;

  return { landed, over: landed - i.bid, pct, sellable, perUnit, perSellable, maxBid, price, netPerSale,
    revenue, sellCosts, profit, roi, breakEven };
}

if (typeof document !== 'undefined') (function () {
  const $ = function (id) { return document.getElementById(id); };
  const ids = { bid: 'c-bid', fee: 'c-fee', ship: 'c-ship', tax: 'c-tax', other: 'c-other', retail: 'c-retail',
    units: 'c-units', dead: 'c-dead', sell: 'c-sell', mfee: 'c-mfee', out: 'c-out', target: 'c-target' };
  const usd = function (n) {
    if (n === null || !isFinite(n)) return 'n/a';
    const s = Math.abs(n).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 });
    return n < 0 ? '-' + s : s;
  };
  const pc = function (n) { return n === null || !isFinite(n) ? 'n/a' : (Math.round(n * 10) / 10) + '%'; };

  function read() {
    const i = {};
    Object.keys(ids).forEach(function (k) {
      const v = parseFloat($(ids[k]).value);
      i[k] = isFinite(v) && v >= 0 ? v : 0;
    });
    return i;
  }

  function render() {
    const i = read(), r = landedCost(i);
    $('r-pct').textContent = pc(r.pct);
    $('r-landed').textContent = usd(r.landed);
    $('r-over').textContent = '+' + usd(r.over);
    $('r-unit').textContent = usd(r.perUnit);
    $('r-sellunit').textContent = usd(r.perSellable);
    $('r-maxbid').textContent = usd(r.maxBid);
    $('r-rev').textContent = usd(r.revenue);
    $('r-costs').textContent = usd(r.sellCosts);
    $('r-profit').textContent = usd(r.profit);
    $('r-profit').className = r.profit < 0 ? 'neg' : '';
    $('r-roi').textContent = pc(r.roi);
    $('r-roi').className = r.roi !== null && r.roi < 0 ? 'neg' : '';
    $('r-be').textContent = r.breakEven === null ? 'Never at this price'
      : r.breakEven > r.sellable ? r.breakEven + ' (more than the ' + Math.floor(r.sellable) + ' you have)'
      : r.breakEven + ' of ' + Math.floor(r.sellable);

    // Verdict against the buyer's own rule.
    let state = 'good', text;
    if (r.pct === null) { state = 'warn'; text = 'Enter the total retail from the manifest.'; }
    else if (r.pct <= i.target) text = 'Inside your ' + pc(i.target) + ' limit, with ' + usd(r.maxBid - i.bid) + ' of room on the bid.';
    else if (r.pct <= i.target * 1.2) { state = 'warn'; text = 'Over your ' + pc(i.target) + ' limit. The bid would need to be ' + usd(r.maxBid) + ' or less.'; }
    else { state = 'bad'; text = 'Well over your ' + pc(i.target) + ' limit. The bid would need to be ' + usd(r.maxBid) + ' or less.'; }
    $('r-verdict').className = 'verdict ' + state;
    $('r-verdict-text').textContent = text;

    // Meter runs 0 to 50% of retail.
    const scale = 50;
    const fill = $('r-fill');
    fill.style.width = Math.min(100, (r.pct || 0) / scale * 100) + '%';
    fill.className = 'fill' + (state === 'good' ? '' : ' ' + state);
    $('r-mark').style.left = Math.min(100, i.target / scale * 100) + '%';
    $('r-mark-label').textContent = 'your limit, ' + pc(i.target);
  }

  $('calc').addEventListener('input', render);
  render();
})();

if (typeof module !== 'undefined' && require.main === module && process.argv.includes('--test')) {
  const r = landedCost({ bid: 650, fee: 5, ship: 210, tax: 0, other: 0, retail: 4180, units: 46, dead: 10, sell: 40, mfee: 13, out: 2, target: 25 });
  const near = function (a, b) { return Math.abs(a - b) < 0.01; };
  const checks = [
    ['landed', near(r.landed, 892.5)],
    ['pct', near(r.pct, 892.5 / 4180 * 100)],
    ['maxBid', near(r.maxBid, (1045 - 210) / 1.05)],
    ['maxBid lands on target', near(landedCost({ bid: r.maxBid, fee: 5, ship: 210, tax: 0, other: 0, retail: 4180, units: 46, dead: 10, sell: 40, mfee: 13, out: 2, target: 25 }).pct, 25)],
    ['sellable', near(r.sellable, 41.4)],
    ['profit', near(r.profit, r.revenue - r.sellCosts - r.landed)],
    ['breakEven', r.breakEven === Math.ceil(892.5 / (4180 / 46 * 0.4 * 0.87 - 2))],
    ['tax compounds on fee', near(landedCost({ bid: 100, fee: 10, ship: 0, tax: 10, other: 0, retail: 1000, units: 1, dead: 0, sell: 50, mfee: 0, out: 0, target: 25 }).landed, 121)]
  ];
  checks.forEach(function (c) { console.log((c[1] ? 'ok   ' : 'FAIL ') + c[0]); });
  console.log(JSON.stringify(r, null, 1));
  process.exit(checks.every(function (c) { return c[1]; }) ? 0 : 1);
}
