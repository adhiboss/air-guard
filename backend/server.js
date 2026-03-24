const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// --- IN-MEMORY DATABASE ---
// Since MongoDB is not installed, we use a simple array to hold the data
let sensorDataArray = [];
let pendingRelayCommand = 'OFF';

// Function to calculate Status from AQI
function calculateStatus(aqi) {
  if (aqi < 500) return 'GOOD';
  if (aqi <= 850) return 'MODERATE';
  return 'POOR';
}

// 1. Receive Sensor Data from ESP32/Simulator
app.post('/api/sensor-data', (req, res) => {
  try {
    const { device_id, aqi, status, relay_state } = req.body;

    const newData = {
      device_id: device_id || 'ESP32_NODE_01',
      aqi: aqi,
      status: status || calculateStatus(aqi),
      relay_state: relay_state || 'OFF',
      timestamp: new Date()
    };

    // Keep only the last 1000 records in memory to prevent memory leaks
    if (sensorDataArray.length > 1000) {
      sensorDataArray.shift();
    }
    
    sensorDataArray.push(newData);
    
    console.log(`[Backend Data Received] AQI: ${aqi} | Status: ${newData.status} | Relay: ${newData.relay_state}`);
    res.status(201).json({ message: 'Data saved successfully (in-memory)', data: newData });
  } catch (error) {
    console.error('Error saving data:', error);
    res.status(500).json({ error: 'Failed to save data' });
  }
});

// 2. Get Latest Air Quality Data (for Dashboard Top Section)
app.get('/api/latest', (req, res) => {
  try {
    if (sensorDataArray.length === 0) {
      return res.status(404).json({ message: 'No data found' });
    }
    // Return the very last element added to the array
    const latestData = sensorDataArray[sensorDataArray.length - 1];
    res.json(latestData);
  } catch (error) {
    console.error('Error fetching latest data:', error);
    res.status(500).json({ error: 'Failed to fetch latest data' });
  }
});

// 3. Get Historical Data (for Chart.js)
app.get('/api/history', (req, res) => {
  try {
    const range = req.query.range || '24h';
    let timeLimit = new Date();

    if (range === '24h') {
      timeLimit.setHours(timeLimit.getHours() - 24);
    } else if (range === '7d') {
      timeLimit.setDate(timeLimit.getDate() - 7);
    } else if (range === '30d') {
      timeLimit.setDate(timeLimit.getDate() - 30);
    }

    // Filter array based on timestamp
    const historyData = sensorDataArray.filter(entry => new Date(entry.timestamp) >= timeLimit);
    res.json(historyData);
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch historical data' });
  }
});

// 4. Relay Control (From Frontend Dashboard)
app.post('/api/relay', (req, res) => {
  const { command } = req.body; // 'ON' or 'OFF'
  if (['ON', 'OFF'].includes(command)) {
    pendingRelayCommand = command;
    console.log(`Manual relay command received from Dashboard: ${command}`);
    res.json({ message: `Relay command ${command} queued for device` });
  } else {
    res.status(400).json({ error: 'Invalid command. Use ON or OFF' });
  }
});

// 5. Device Command Check (ESP32 polls this)
app.get('/api/relay-status', (req, res) => {
  res.json({ command: pendingRelayCommand });
});

// Start Server
app.listen(PORT, () => {
  console.log(`=====================================`);
  console.log(`Backend Server running on port ${PORT}`);
  console.log(`Running in IN-MEMORY Mode (No MongoDB req)`);
  console.log(`=====================================`);
});
