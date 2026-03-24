#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <LiquidCrystal.h> // Ensure you have installed the LiquidCrystal library

// --- WiFi Credentials ---
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// --- Backend API Configuration ---
// Update this directly to your computer's local IP address
// E.g., const char* serverName = "http://192.168.1.100:5000";
const String serverUrlData = "http://YOUR_SERVER_IP:5000/api/sensor-data"; 
const String serverUrlCommand = "http://YOUR_SERVER_IP:5000/api/relay-status";

// --- Device Info ---
const String deviceId = "ESP32_NODE_01";

// --- Pin Definitions ---
const int potPin = 34;      // Analog input for simulated sensor
const int greenLedPin = 12; // Good AQI
const int yellowLedPin = 14;// Moderate AQI
const int redLedPin = 27;   // Poor AQI
const int buzzerPin = 26;   // Piezo Buzzer
const int relayPin = 25;    // Extractor fan/Relay

// LCD pins: RS, E, D4, D5, D6, D7
const int rs = 22, en = 23, d4 = 5, d5 = 18, d6 = 19, d7 = 21;
LiquidCrystal lcd(rs, en, d4, d5, d6, d7);

// --- Global Variables ---
String currentStatus = "GOOD";
String currentRelayState = "OFF";
int lastAqi = 0;

// Timing variables
unsigned long lastDataSendTime = 0;
const unsigned long dataSendInterval = 5000; // Send data every 5 seconds

unsigned long lastCommandCheckTime = 0;
const unsigned long commandCheckInterval = 2000; // Check commands every 2 seconds

void setup() {
  Serial.begin(115200);

  // Initialize Pins
  pinMode(potPin, INPUT);
  pinMode(greenLedPin, OUTPUT);
  pinMode(yellowLedPin, OUTPUT);
  pinMode(redLedPin, OUTPUT);
  pinMode(buzzerPin, OUTPUT);
  pinMode(relayPin, OUTPUT);

  // Initial State
  setRelayState("OFF");
  
  // Initialize LCD
  lcd.begin(16, 2);
  lcd.clear();
  lcd.print("EcoMonitor Boot");
  delay(1000);

  // Connect to WiFi
  connectToWiFi();
}

void loop() {
  // Reconnect if WiFi goes down
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
  }

  // 1. Read Sensor
  int sensorValue = analogRead(potPin); 
  // Map ADC value (0-4095 on ESP32) to an AQI range (e.g., 0-1000)
  int aqi = map(sensorValue, 0, 4095, 0, 1000);
  lastAqi = aqi;

  // 2. Determine Status and Update Hardware
  updateHardwareState(aqi);

  // 3. Update LCD
  updateDisplay(aqi, currentStatus);

  unsigned long currentMillis = millis();

  // 4. Send Data to Server periodically
  if (currentMillis - lastDataSendTime >= dataSendInterval) {
    lastDataSendTime = currentMillis;
    sendSensorData(aqi, currentStatus, currentRelayState);
  }

  // 5. Check Server for Remote Manual Commands
  if (currentMillis - lastCommandCheckTime >= commandCheckInterval) {
    lastCommandCheckTime = currentMillis;
    checkRemoteCommands();
  }

  delay(100); // Small delay for stability
}

// ---------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------

void connectToWiFi() {
  Serial.print("Connecting to WiFi");
  lcd.clear();
  lcd.print("Connecting WiFi");
  
  WiFi.begin(ssid, password);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if(WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected!");
    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());
    lcd.clear();
    lcd.print("WiFi Connected!");
    delay(1000);
  } else {
    Serial.println("\nWiFi Failed. Running local.");
    lcd.clear();
    lcd.print("WiFi Failed");
    delay(1000);
  }
}

void updateHardwareState(int aqi) {
  // Turn off all LEDs initially
  digitalWrite(greenLedPin, LOW);
  digitalWrite(yellowLedPin, LOW);
  digitalWrite(redLedPin, LOW);
  noTone(buzzerPin);

  if (aqi < 500) {
    // GOOD
    currentStatus = "GOOD";
    digitalWrite(greenLedPin, HIGH);
    // If it was turned ON automatically by poor air, turn it OFF now.
    // If it was forced ON manually, we might want to respect the manual override.
    // For simplicity, we auto-turn off below safe limits
    setRelayState("OFF"); 
    
  } else if (aqi >= 500 && aqi <= 850) {
    // MODERATE
    currentStatus = "MODERATE";
    digitalWrite(yellowLedPin, HIGH);
    tone(buzzerPin, 1000, 100); // Short single beep periodically (delay in loop restricts frequency, ideally make non-blocking)
    // Optional: Leave relay as-is during moderate
    
  } else {
    // POOR
    currentStatus = "POOR";
    digitalWrite(redLedPin, HIGH);
    tone(buzzerPin, 2000); // Continuous alarm while poor
    // Auto turn ON relay for exhaust fan
    setRelayState("ON");
  }
}

void setRelayState(String state) {
  currentRelayState = state;
  if(state == "ON") {
    digitalWrite(relayPin, HIGH); // Assuming active-high relay
  } else {
    digitalWrite(relayPin, LOW);
  }
}

void updateDisplay(int aqi, String status) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("AQI: ");
  lcd.print(aqi);

  lcd.setCursor(0, 1);
  lcd.print("STS: ");
  lcd.print(status);
}

void sendSensorData(int aqi, String status, String relayState) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverUrlData);
    http.addHeader("Content-Type", "application/json");

    // Creating JSON Payload
    StaticJsonDocument<200> doc;
    doc["device_id"] = deviceId;
    doc["aqi"] = aqi;
    doc["status"] = status;
    doc["relay_state"] = relayState;

    String jsonPayload;
    serializeJson(doc, jsonPayload);

    int httpResponseCode = http.POST(jsonPayload);
    
    if (httpResponseCode > 0) {
      Serial.print("Data Sent. HTTP Code: ");
      Serial.println(httpResponseCode);
    } else {
      Serial.print("Error code: ");
      Serial.println(httpResponseCode);
    }
    http.end();
  }
}

void checkRemoteCommands() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverUrlCommand);
    
    int httpResponseCode = http.GET();
    
    if (httpResponseCode > 0) {
      String payload = http.getString();
      
      // Parse JSON
      StaticJsonDocument<200> doc;
      DeserializationError error = deserializeJson(doc, payload);
      
      if (!error) {
        String command = doc["command"].as<String>();
        // Only act if there is a pending command ("ON" or "OFF")
        if (command == "ON" || command == "OFF") {
          Serial.print("Received Remote Command: ");
          Serial.println(command);
          setRelayState(command);
        }
      }
    }
    http.end();
  }
}
