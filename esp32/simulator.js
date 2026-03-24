const http = require('http');

// Configuration
const DEVICE_ID = 'ESP32_SIMULATOR';
const SERVER_HOST = 'localhost';
const SERVER_PORT = 5000;
const DATA_INTERVAL_MS = 5000;   // Send data every 5 seconds
const COMMAND_INTERVAL_MS = 2000; // Check commands every 2 seconds

// State variables
let currentRelayState = 'OFF';
let currentAqi = 400; // Start with Good AQI
let aqiTrend = 1;     // 1 for increasing, -1 for decreasing

/**
 * Simulates reading an analog sensor
 * It gradually increases the AQI to simulate rising pollution, then drops it when the relay turns ON
 */
function simulateSensorReading() {
  // If the extractor fan (relay) is ON, air quality improves quickly
  if (currentRelayState === 'ON') {
    currentAqi -= Math.floor(Math.random() * 30 + 10); // Drop by 10-40 points
  } else {
    // Normal operation: AQI drifts up or down randomly, but trends upward over time
    if (Math.random() > 0.8) aqiTrend *= -1; // Randomly change trend direction occasionally
    
    // Add upward bias
    const drift = Math.floor(Math.random() * 20); // 0-20 points
    currentAqi += (drift * aqiTrend) + 5; 
  }

  // Bound the AQI between 0 and 1000
  if (currentAqi < 0) currentAqi = 0;
  if (currentAqi > 1000) currentAqi = 1000;

  return currentAqi;
}

/**
 * Maps an AQI value to its status level
 */
function getStatusFromAqi(aqi) {
  if (aqi < 500) return 'GOOD';
  if (aqi >= 500 && aqi <= 850) return 'MODERATE';
  return 'POOR';
}

/**
 * Hardware logic simulator: adjust the relay based on AQI automatically
 */
function updateHardwareState(aqi, status) {
  if (status === 'POOR') {
    currentRelayState = 'ON';
  } else if (status === 'GOOD') {
    // Optionally auto-turn off the fan when air is clean again
    currentRelayState = 'OFF';
  }
}

/**
 * Helper to make HTTP POST requests
 */
function postData(path, data) {
  const payload = JSON.stringify(data);
  const options = {
    hostname: SERVER_HOST,
    port: SERVER_PORT,
    path: path,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };

  const req = http.request(options, (res) => {
    let responseData = '';
    res.on('data', chunk => responseData += chunk);
    res.on('end', () => {
      if (res.statusCode === 201) {
        console.log(`[DATA LOOP] -> Sent AQI: ${data.aqi} | Status: ${data.status} | Relay: ${data.relay_state}`);
      } else {
        console.log(`[DATA LOOP] -> Error: Server responded with ${res.statusCode}`);
      }
    });
  });

  req.on('error', (e) => {
    console.error(`[DATA LOOP] -> Connection Error: Is the backend server running? (${e.message})`);
  });

  req.write(payload);
  req.end();
}

/**
 * Helper to make HTTP GET requests to check for commands
 */
function checkCommands(path) {
  const options = {
    hostname: SERVER_HOST,
    port: SERVER_PORT,
    path: path,
    method: 'GET'
  };

  const req = http.request(options, (res) => {
    let responseData = '';
    res.on('data', chunk => responseData += chunk);
    res.on('end', () => {
      if (res.statusCode === 200) {
        try {
          const result = JSON.parse(responseData);
          if (result.command) {
            console.log(`\n*** [COMMAND LOOP] -> Received Dashboard Command: ${result.command} ***\n`);
            currentRelayState = result.command;
          }
        } catch (e) {
          console.error('[COMMAND LOOP] -> Error parsing command response');
        }
      }
    });
  });

  req.on('error', (e) => {
    // Suppress error logs here to prevent spamming if the server is off
  });

  req.end();
}

// ======================================
// Main execution loops
// ======================================

console.log('=======================================');
console.log(' starting ESP32 Software Simulator... ');
console.log('=======================================');

// 1. Data Sending Loop
setInterval(() => {
  const aqi = simulateSensorReading();
  const status = getStatusFromAqi(aqi);
  
  // Apply "hardware" logic
  updateHardwareState(aqi, status);

  const payload = {
    device_id: DEVICE_ID,
    aqi: aqi,
    status: status,
    relay_state: currentRelayState
  };

  postData('/api/sensor-data', payload);
}, DATA_INTERVAL_MS);

// 2. Command Checking Loop
setInterval(() => {
  checkCommands('/api/relay-status');
}, COMMAND_INTERVAL_MS);
