const mongoose = require('mongoose');

const sensorDataSchema = new mongoose.Schema({
  device_id: {
    type: String,
    required: true,
    default: 'ESP32_NODE_01'
  },
  aqi: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    required: true,
    enum: ['GOOD', 'MODERATE', 'POOR']
  },
  relay_state: {
    type: String,
    required: true,
    enum: ['ON', 'OFF'],
    default: 'OFF'
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('SensorData', sensorDataSchema);
