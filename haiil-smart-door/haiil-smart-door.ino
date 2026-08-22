#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// --- Configuration ---
const char* ssid = "YOUR_WIFI_NAME";
const char* password = "YOUR_WIFI_PASSWORD";
const char* gymId = "demo_gym_123"; // Replace with actual Gym ID
const String backendUrl = "https://haiil-backend.onrender.com/api/hardware";

// --- Hardware Pins ---
const int RELAY_PIN = 4; // GPIO pin connected to the relay

// --- Cache ---
String activeUsers[100]; // Simple array to hold up to 100 active user IDs for the prototype
int activeUsersCount = 0;

// --- Timers ---
unsigned long lastCacheUpdate = 0;
const unsigned long CACHE_UPDATE_INTERVAL = 3600000; // 1 hour in milliseconds
unsigned long lastStatusPoll = 0;
const unsigned long STATUS_POLL_INTERVAL = 1000; // 1 second

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW); // Ensure locked initially

  Serial.println("Starting Haiil Smart Door...");
  
  // Connect to Wi-Fi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  Serial.println("Connected to WiFi!");

  // Initial Cache fetch
  updateCache();
}

void loop() {
  // 1. Update Cache every hour
  if (millis() - lastCacheUpdate > CACHE_UPDATE_INTERVAL) {
    updateCache();
    lastCacheUpdate = millis();
  }

  // 2. Poll for Manual Unlock every second
  if (millis() - lastStatusPoll > STATUS_POLL_INTERVAL) {
    pollManualUnlock();
    lastStatusPoll = millis();
  }

  // 3. Check for Local QR Scan (Simulated via Serial Input)
  if (Serial.available() > 0) {
    String scannedId = Serial.readStringUntil('\n');
    scannedId.trim();
    if (scannedId.length() > 0) {
      Serial.println("Scanned QR: " + scannedId);
      processLocalScan(scannedId);
    }
  }
}

void processLocalScan(String userId) {
  // Check local RAM cache instantly
  bool isAuthorized = false;
  for (int i = 0; i < activeUsersCount; i++) {
    if (activeUsers[i] == userId) {
      isAuthorized = true;
      break;
    }
  }

  if (isAuthorized) {
    Serial.println("User Authorized (Local Cache). Unlocking...");
    unlockDoor();
    logCheckIn(userId);
  } else {
    Serial.println("Access Denied.");
  }
}

void unlockDoor() {
  digitalWrite(RELAY_PIN, HIGH); // Trigger Relay
  delay(3000); // Keep open for 3 seconds
  digitalWrite(RELAY_PIN, LOW); // Lock again
  Serial.println("Door Locked.");
}

void logCheckIn(String userId) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(backendUrl + "/check-in");
    http.addHeader("Content-Type", "application/json");

    String jsonPayload = "{\"gymId\":\"" + String(gymId) + "\",\"userId\":\"" + userId + "\"}";
    int httpResponseCode = http.POST(jsonPayload);
    
    if (httpResponseCode > 0) {
      Serial.println("Check-in synced to cloud.");
    } else {
      Serial.println("Error syncing check-in: " + String(httpResponseCode));
    }
    http.end();
  }
}

void pollManualUnlock() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(backendUrl + "/door-status?gymId=" + String(gymId));
    int httpResponseCode = http.GET();
    
    if (httpResponseCode == 200) {
      String response = http.getString();
      // Expecting response to be {"status": "UNLOCK"} or {"status": "LOCKED"}
      DynamicJsonDocument doc(1024);
      deserializeJson(doc, response);
      String status = doc["status"];
      
      if (status == "UNLOCK") {
        Serial.println("Manual Override Received. Unlocking...");
        unlockDoor();
      }
    }
    http.end();
  }
}

void updateCache() {
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("Updating local active users cache...");
    HTTPClient http;
    http.begin(backendUrl + "/active-users?gymId=" + String(gymId));
    int httpResponseCode = http.GET();
    
    if (httpResponseCode == 200) {
      String response = http.getString();
      
      // Parse JSON array of user IDs
      DynamicJsonDocument doc(4096);
      DeserializationError error = deserializeJson(doc, response);
      
      if (!error) {
        JsonArray array = doc.as<JsonArray>();
        activeUsersCount = 0;
        for (JsonVariant v : array) {
          if (activeUsersCount < 100) {
            activeUsers[activeUsersCount] = v.as<String>();
            activeUsersCount++;
          }
        }
        Serial.println("Cache updated. Active users: " + String(activeUsersCount));
      }
    } else {
      Serial.println("Failed to fetch cache. HTTP Code: " + String(httpResponseCode));
    }
    http.end();
  }
}
