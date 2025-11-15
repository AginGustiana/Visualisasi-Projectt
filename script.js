/* script.js
 - Loads data.csv
 - Provides filtering by branch and date range
 - Draws Plotly bar, line, pie and a Leaflet map
*/

async function loadData() {
  const resp = await fetch('data.csv');
  const txt = await resp.text();
  return parseCSV(txt);
}

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const header = lines.shift().split(',');
  return lines.map(line => {
    const cols = line.split(',');
    return {
      Date: cols[0],
      Branch: cols[1],
      Category: cols[2],
      Sales: +cols[3],
      Payment: cols[4],
      Latitude: +cols[5],
      Longitude: +cols[6]
    };
  });
}

function uniq(arr) {
  return Array.from(new Set(arr));
}

function filterData(data) {
  const branch = document.getElementById('branchSelect').value;
  const from = document.getElementById('dateFrom').value;
  const to = document.getElementById('dateTo').value;
  return data.filter(d => {
    if (branch !== 'All' && d.Branch !== branch) return false;
    if (from && d.Date < from) return false;
    if (to && d.Date > to) return false;
    return true;
  });
}

function sumBy(data, key) {
  const out = {};
  data.forEach(d => {
    const k = d[key];
    out[k] = (out[k] || 0) + d.Sales;
  });
  return out;
}

function sumPayments(data) {
  const out = {};
  data.forEach(d => {
    const k = d.Payment;
    out[k] = (out[k] || 0) + d.Sales;
  });
  return out;
}

function aggregateTimeSeries(data) {
  const out = {};
  data.forEach(d => {
    const k = d.Date;
    out[k] = (out[k] || 0) + d.Sales;
  });
  // sort by date
  const keys = Object.keys(out).sort();
  return {dates: keys, totals: keys.map(k => out[k])};
}

let mapInstance, markersLayer;

function initMap() {
  mapInstance = L.map('map').setView([-6.2, 106.82], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(mapInstance);
  markersLayer = L.layerGroup().addTo(mapInstance);
}

function updateMap(data) {
  markersLayer.clearLayers();
  // group by branch
  const branchSales = {};
  const coords = {};
  data.forEach(d => {
    branchSales[d.Branch] = (branchSales[d.Branch] || 0) + d.Sales;
    coords[d.Branch] = [d.Latitude, d.Longitude];
  });
  Object.keys(branchSales).forEach(b => {
    const s = branchSales[b];
    const latlng = coords[b] || [-6.2, 106.82];
    const marker = L.circleMarker(latlng, {radius: 8 + Math.log(s+1), fillOpacity:0.7});
    marker.bindPopup(`<strong>${b}</strong><br>Total Sales: ${s}`);
    marker.addTo(markersLayer);
  });
}

function drawBar(data) {
  const agg = sumBy(data, 'Category');
  const x = Object.keys(agg);
  const y = x.map(k => agg[k]);
  const trace = { x, y, type: 'bar', hovertemplate: '%{x}: %{y}<extra></extra>'};
  const layout = {margin:{t:20,l:40,r:20,b:40}, yaxis:{title:'Total Sales'}};
  Plotly.newPlot('barChart',[trace],layout,{responsive:true});
}

function drawLine(data) {
  const ts = aggregateTimeSeries(data);
  const trace = { x: ts.dates, y: ts.totals, type: 'scatter', mode:'lines+markers', hovertemplate:'%{x}: %{y}<extra></extra>'};
  const layout = {margin:{t:20,l:40,r:20,b:40}, xaxis:{title:'Date'}, yaxis:{title:'Sales'}};
  Plotly.newPlot('lineChart',[trace],layout,{responsive:true});
}

function drawPie(data) {
  const agg = sumPayments(data);
  const labels = Object.keys(agg);
  const values = labels.map(l => agg[l]);
  const trace = { labels, values, type: 'pie', textinfo:'label+percent', hoverinfo:'label+value'};
  const layout = {margin:{t:10,b:10}};
  Plotly.newPlot('pieChart',[trace],layout,{responsive:true});
}

async function main() {
  const data = await loadData();
  // populate branch select
  const branches = ['All'].concat(uniq(data.map(d=>d.Branch)));
  const sel = document.getElementById('branchSelect');
  branches.forEach(b => {
    const opt = document.createElement('option'); opt.value=b; opt.textContent=b; sel.appendChild(opt);
  });
  // set default date range
  const dates = data.map(d=>d.Date).sort();
  document.getElementById('dateFrom').value = dates[0];
  document.getElementById('dateTo').value = dates[dates.length-1];

  initMap();

  function refresh() {
    const filtered = filterData(data);
    drawBar(filtered);
    drawLine(filtered);
    drawPie(filtered);
    updateMap(filtered);
  }

  // event listeners
  document.getElementById('branchSelect').addEventListener('change', refresh);
  document.getElementById('dateFrom').addEventListener('change', refresh);
  document.getElementById('dateTo').addEventListener('change', refresh);

  refresh();
}

main();