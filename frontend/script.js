// Configuration
const API_BASE_URL = 'http://localhost:5000/api';
let mainChart = null;
let sparklineChart = null;

// DOM Elements - Top Card
const topAqiValue = document.getElementById('top-aqi-value');
const topStatusText = document.getElementById('top-status-text');
const topUpdatedTime = document.getElementById('top-updated-time');
const statusDot = document.getElementById('status-dot');

// DOM Elements - Mid Card
const midCircle = document.getElementById('mid-circle');
const midAqiValue = document.getElementById('mid-aqi-value');
const midAqiDesc = document.getElementById('mid-aqi-desc');

// DOM Elements - Relay
const btnRelayOn = document.getElementById('btn-relay-on');
const btnRelayOff = document.getElementById('btn-relay-off');
const relayBadge = document.getElementById('relay-status-badge');
const rangeButtons = document.querySelectorAll('.range-btn');

// Initialize
async function init() {
  initCharts();
  await fetchLatestData();
  await fetchHistoryData('24h');
  
  // Set up polling (every 5 seconds)
  setInterval(fetchLatestData, 5000);
  
  // Event Listeners for Relay Controls
  btnRelayOn.addEventListener('click', () => sendRelayCommand('ON'));
  btnRelayOff.addEventListener('click', () => sendRelayCommand('OFF'));
  
  // Event Listeners for Chart Time Range
  rangeButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Update active state
      rangeButtons.forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      
      // Fetch new history range
      const range = e.target.getAttribute('data-range');
      fetchHistoryData(range);
    });
  });
}

// Fetch Latest Data
async function fetchLatestData() {
  try {
    const response = await fetch(`${API_BASE_URL}/latest`);
    
    if (!response.ok) {
      if(response.status === 404) {
        updateUIWithNoData();
        return;
      }
      throw new Error('Network error');
    }
    
    const data = await response.json();
    updateDashboardUI(data);
  } catch (error) {
    console.error('Error fetching latest data:', error);
  }
}

// Fetch History Data
async function fetchHistoryData(range) {
  try {
    const response = await fetch(`${API_BASE_URL}/history?range=${range}`);
    if (!response.ok) throw new Error('Failed to fetch history');
    
    const data = await response.json();
    updateMainChart(data);
    updateSparkline(data);
  } catch (error) {
    console.error('Error fetching history data:', error);
  }
}

// Send Manual Relay Command to backend
async function sendRelayCommand(command) {
  try {
    const response = await fetch(`${API_BASE_URL}/relay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ command })
    });
    
    const result = await response.json();
    console.log(result.message);
    updateRelayBadge(command);
  } catch (error) {
    console.error(`Error sending command ${command}:`, error);
  }
}

// --- UI Logic ---

function updateDashboardUI(data) {
  const { aqi, status, relay_state, timestamp } = data;
  
  // Set Values
  topAqiValue.textContent = aqi;
  midAqiValue.textContent = aqi;
  topStatusText.textContent = status;
  
  // Reset all status classes
  const statusElms = [topAqiValue, topStatusText, statusDot, midCircle, midAqiDesc];
  statusElms.forEach(el => {
    el.classList.remove('text-good', 'text-moderate', 'text-poor', 'good', 'moderate', 'poor');
  });

  // Apply colors based on status
  if (status === 'GOOD') {
    topAqiValue.classList.add('text-good');
    topStatusText.classList.add('text-good');
    statusDot.classList.add('good');
    midCircle.classList.add('good');
    midAqiDesc.textContent = "Air Quality is Safe";
  } else if (status === 'MODERATE') {
    topAqiValue.classList.add('text-moderate');
    topStatusText.classList.add('text-moderate');
    statusDot.classList.add('moderate');
    midCircle.classList.add('moderate');
    midAqiDesc.textContent = "Air Quality is Acceptable";
  } else {
    topAqiValue.classList.add('text-poor');
    topStatusText.classList.add('text-poor');
    statusDot.classList.add('poor');
    midCircle.classList.add('poor');
    midAqiDesc.textContent = "Air Quality is Unhealthy";
  }
  
  // Time updated
  const date = new Date(timestamp);
  const timeStr = `Updated at ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  topUpdatedTime.textContent = timeStr;
  
  // Relay status
  updateRelayBadge(relay_state);
}

function updateRelayBadge(state) {
  relayBadge.textContent = `RELAY: ${state}`;
  if (state === 'ON') {
    relayBadge.classList.add('active');
    relayBadge.classList.remove('off');
  } else {
    relayBadge.classList.remove('active');
    relayBadge.classList.add('off');
  }
}

function updateUIWithNoData() {
  topAqiValue.textContent = '--';
  midAqiValue.textContent = '--';
  topStatusText.textContent = 'NO DATA';
  midAqiDesc.textContent = 'Awaiting connection...';
}

// --- Charts Logic ---

function initCharts() {
  // Main trend Chart
  const mainCtx = document.getElementById('aqiChart').getContext('2d');
  
  const mainGradient = mainCtx.createLinearGradient(0, 0, 0, 250);
  mainGradient.addColorStop(0, 'rgba(74, 222, 128, 0.4)'); /* Green gradient */
  mainGradient.addColorStop(1, 'rgba(74, 222, 128, 0.0)');
  
  Chart.defaults.color = '#8b949e';
  Chart.defaults.font.family = "'Inter', sans-serif";

  mainChart = new Chart(mainCtx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'AQI',
        data: [],
        borderColor: '#4ade80',
        backgroundColor: mainGradient,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        fill: true,
        tension: 0.4 
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255, 255, 255, 0.03)' } },
        y: { 
          grid: { color: 'rgba(255, 255, 255, 0.03)' },
          suggestedMax: 500,
          beginAtZero: true
        }
      }
    }
  });

  // Miniature Sparkline Chart
  const sparkCtx = document.getElementById('sparklineChart').getContext('2d');
  sparklineChart = new Chart(sparkCtx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        data: [],
        borderColor: '#4ade80',
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: {
        x: { display: false },
        y: { display: false }
      }
    }
  });
}

function updateMainChart(historyData) {
  if (!mainChart) return;
  const labels = historyData.map(entry => {
    const d = new Date(entry.timestamp);
    return `${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`;
  });
  const data = historyData.map(entry => entry.aqi);
  
  mainChart.data.labels = labels;
  mainChart.data.datasets[0].data = data;
  mainChart.update();
}

function updateSparkline(historyData) {
  if (!sparklineChart || historyData.length === 0) return;
  
  // Just take the last 20 points for the sparkline
  const recentData = historyData.slice(-20);
  const labels = recentData.map(() => '');
  const data = recentData.map(entry => entry.aqi);
  
  sparklineChart.data.labels = labels;
  sparklineChart.data.datasets[0].data = data;
  sparklineChart.update();
}

// Start Application on Load
window.addEventListener('DOMContentLoaded', init);
