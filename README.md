# Smart Air Quality Monitoring IoT Web Platform

## System Overview

The Smart Air Quality Monitoring System is an IoT-based environmental monitoring platform designed to measure air quality levels, analyze pollution conditions, and provide real-time monitoring through a web dashboard. The system integrates **embedded hardware, cloud backend services, and a web-based user interface** to create a complete monitoring ecosystem.

The system consists of three main layers:

1. **Hardware Layer (ESP32 Device)** – collects air quality data and performs local control actions.
2. **Backend Layer (Server + Database)** – receives sensor data, stores it, and provides APIs.
3. **Frontend Layer (Web Dashboard)** – displays real-time air quality information and allows remote device control.

The goal of the system is to provide **real-time environmental monitoring, automated alerts, and remote control capabilities** through a connected IoT platform.

---

## Hardware Layer (Data Acquisition)

The hardware component of the system is built around an **ESP32 microcontroller**, which serves as the main controller responsible for reading sensor inputs, processing air quality data, and communicating with the backend server.

### Hardware Components

The system uses the following components:

* ESP32 microcontroller
* 16x2 LCD display
* Potentiometer (used as a simulated air quality sensor in the simulation)
* Three LEDs (Green, Yellow, Red)
* Piezo buzzer
* Single channel relay module
* External load (fan or ventilation system)

### Sensor Simulation

In the simulation environment, a **potentiometer is used to simulate air quality sensor readings**. When the knob is rotated, it changes the analog voltage sent to the ESP32. The ESP32 reads this voltage using its **ADC (Analog to Digital Converter)** and converts the value into an AQI-like pollution index.

In a real implementation, the potentiometer can be replaced with sensors such as:
* MQ-135 gas sensor
* MQ-2 smoke sensor
* PMS5003 particulate matter sensor

---

## Air Quality Classification Logic

The ESP32 processes the sensor value and classifies air quality into three levels based on threshold values.

| AQI Range | Status   | LED Indicator | Buzzer      | Relay |
| --------- | -------- | ------------- | ----------- | ----- |
| < 500     | Good     | Green LED     | OFF         | OFF   |
| 500–850   | Moderate | Yellow LED    | Single beep | OFF   |
| > 850     | Poor     | Red LED       | Alarm       | ON    |

When air quality becomes dangerous, the relay activates an external device such as an **exhaust fan or air purifier** to improve ventilation.

---

## Local Hardware Response

The ESP32 performs the following tasks continuously:

1. Reads sensor data from the potentiometer or gas sensor.
2. Converts the sensor value into an AQI index.
3. Determines the pollution level using threshold values.
4. Updates LED indicators.
5. Displays information on the LCD screen.
6. Activates the buzzer when pollution is high.
7. Turns the relay on or off depending on air quality conditions.
8. Sends the sensor data to the backend server.

The LCD screen displays real-time data such as:
```
AQI: 640
STATUS: MODERATE
```

This ensures the system can **operate independently even without internet connectivity**.

---

## Cloud Integration

To enable remote monitoring, the ESP32 connects to a WiFi network and sends sensor data to a backend server using HTTP requests.

Every few seconds, the ESP32 sends a POST request containing the current sensor readings.

Example data packet sent by the ESP32:

```json
{
  "device_id": "ESP32_NODE_01",
  "aqi": 640,
  "status": "MODERATE",
  "relay_state": "OFF",
  "timestamp": "2026-03-10T20:30:00"
}
```

This allows the server to maintain a **continuous stream of air quality data**.

---

## Backend Layer (Server + Database)

The backend system acts as the **central data processing and storage platform**.

### Technologies Used
* **Backend Server**: Node.js with Express.js
* **Database**: MongoDB
* **API Communication**: REST APIs

### Backend Responsibilities

The backend performs several key tasks:
* Receives sensor data from ESP32 devices.
* Stores air quality readings in a database.
* Provides APIs for the frontend dashboard.
* Maintains historical pollution data.
* Sends relay control commands to devices.

---

## Database Structure

The backend stores sensor readings in a database collection called **sensor_data**.

Each record contains the following fields:
* `device_id`
* `aqi_value`
* `status_level`
* `relay_state`
* `timestamp`

Example database entry:

```json
{
 "device_id": "ESP32_NODE_01",
 "aqi_value": 630,
 "status_level": "MODERATE",
 "relay_state": "OFF",
 "timestamp": "2026-03-10 20:30"
}
```

This database enables **long-term environmental analysis and visualization**.

---

## Backend API Endpoints

The server provides multiple API endpoints.

### Receive Sensor Data
`POST /api/sensor-data`
Receives sensor readings from ESP32 devices and stores them in the database.

### Get Latest Air Quality Data
`GET /api/latest`
Returns the most recent sensor reading for display on the dashboard.

### Get Historical Data
`GET /api/history?range=24h`
`GET /api/history?range=7d`
`GET /api/history?range=30d`
Used for generating graphs.

### Relay Control
`POST /api/relay`
Allows the frontend dashboard to remotely turn the relay ON or OFF.

### Device Command Check
`GET /api/relay-status`
ESP32 periodically checks this endpoint to determine whether a relay command has been issued.

---

## Frontend Layer (Web Dashboard)

The frontend is a web-based monitoring interface that allows users to visualize real-time air quality information.

### Technologies Used
* HTML
* CSS
* JavaScript
* Chart.js for data visualization

The dashboard communicates with the backend using REST APIs.

---

## Dashboard Interface

The web dashboard contains several sections.

### Top Section

Displays the current air quality index prominently.

Example display:
```
AQI: 640
STATUS: MODERATE
RELAY: OFF
```

The status is color-coded:
* Green – Good
* Yellow – Moderate
* Red – Poor

### Sensor Information Cards

The dashboard displays sensor data in card format, including:
* AQI value
* Temperature
* Humidity
* Relay status
* Last update time

These cards provide quick insight into environmental conditions.

### Graph Section

The dashboard includes an interactive line graph showing AQI values over time.

The graph supports multiple time ranges:
* Last 24 hours
* Last 7 days
* Last 30 days

Chart.js is used to generate dynamic visualizations.

---

## Alerts and Notifications

The platform maintains a log of pollution alerts.

Example alert history:

| Time  | AQI | Status   | Action          |
| ----- | --- | -------- | --------------- |
| 18:30 | 900 | Poor     | Relay Activated |
| 17:10 | 720 | Moderate | Warning         |

This helps identify pollution trends and critical events.

---

## Remote Relay Control

The dashboard includes buttons allowing users to manually control the relay.

Example controls:
```
Turn Relay ON
Turn Relay OFF
```

When a user presses a button, the frontend sends a command to the backend server. The ESP32 checks the command status and activates or deactivates the relay accordingly.

This enables **remote environmental control**.

---

## Complete Data Flow

The entire system operates using the following workflow:

1. The air quality sensor or potentiometer generates an analog signal.
2. The ESP32 reads the analog value and converts it into an AQI index.
3. The ESP32 determines the air quality status.
4. LEDs, buzzer, and relay respond based on the pollution level.
5. The ESP32 sends sensor data to the backend server via WiFi.
6. The backend stores the data in a database.
7. The frontend dashboard requests the latest data from the backend.
8. The dashboard displays real-time air quality information and graphs.
9. If the user sends a relay command, the backend forwards it to the ESP32.
10. The ESP32 executes the command and updates the relay state.

---

## Final System Outcome

The completed platform functions as a **full IoT environmental monitoring solution**.

It combines:
* Embedded hardware sensing
* Automated pollution control
* Cloud data storage
* Real-time web monitoring
* Remote device management

This architecture transforms a basic sensor system into a **scalable smart air monitoring platform suitable for smart homes, industrial environments, and smart city applications**.
