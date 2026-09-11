#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include "driver/gpio.h"
#include <ESP32QRCodeReader.h>

// --- DOOR PINS (V1 Wiring) ---
#define GREEN_LED 2   // Mapped to IO2
#define RED_LED 12    // Moved to IO12 (Safe pull-down at boot)
#define RELAY_PIN 13  // V1 Relay
#define FLASH_LED 4
#define BUILTIN_LED 33 // The tiny red LED on the back of the board

// --- CONFIG ---
const char* ssid = "TAHIR";
const char* password = "12345678";
const char* gymId = "83a775a7-8070-49cf-8561-265d57633904";
const String backendUrl = "https://haiil-backend.onrender.com/hardware";

// --- QR SCANNER ---
// Reverting back to QVGA (320x240) because it successfully scanned your Master Key earlier!
ESP32QRCodeReader reader(CAMERA_MODEL_AI_THINKER, FRAMESIZE_QVGA);
struct QRCodeData qrCodeData;

// --- CACHE ---
String activeUsers[50];
int activeUsersCount = 0;
unsigned long lastCacheUpdate = 0;
const unsigned long CACHE_UPDATE_INTERVAL = 60000;

// --- DOOR STATE ---
bool doorUnlocking = false;
unsigned long lastUnlockTime = 0; // Cooldown timer to prevent infinite scanning loop

// ============================================================
// CACHE - Fetch active users from backend
// ============================================================
void updateCache() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi dropped! Attempting to reconnect...");
    WiFi.reconnect();
    int retries = 0;
    while (WiFi.status() != WL_CONNECTED && retries < 10) {
      delay(500);
      Serial.print(".");
      retries++;
    }
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("\nWiFi reconnect failed! Skipping cache sync.");
      return;
    }
    Serial.println("\nWiFi Reconnected!");
  }

  WiFiClientSecure client;
  client.setInsecure(); // Prevent HTTPS memory crashes
  HTTPClient http;
  http.setTimeout(30000);

  String url = backendUrl + "/active-users?gymId=" + gymId;
  Serial.println("Syncing cache...");
  Serial.flush(); // Force print before any potential HTTPS crashes

  int httpCode = -1;
  int retries = 0;
  while (httpCode <= 0 && retries < 3) {
    http.begin(client, url);
    httpCode = http.GET();
    if (httpCode <= 0) {
      Serial.print("Attempt ");
      Serial.print(retries + 1);
      Serial.print(" failed: ");
      Serial.println(http.errorToString(httpCode).c_str());
      delay(3000);
    }
    retries++;
  }

  if (httpCode == 200) {
    String payload = http.getString();
    StaticJsonDocument<2048> doc;
    DeserializationError error = deserializeJson(doc, payload);
    if (!error) {
      activeUsersCount = 0;
      JsonArray users = doc.as<JsonArray>();
      for (JsonVariant v : users) {
        if (activeUsersCount < 50) {
          String userStr = v.as<String>();
          userStr.trim(); // Remove any invisible spaces/newlines
          activeUsers[activeUsersCount++] = userStr;
        }
      }
      Serial.print("Cache OK! Users: ");
      Serial.println(activeUsersCount);
    } else {
      Serial.print("JSON error: ");
      Serial.println(error.c_str());
    }
  } else {
    Serial.print("Cache failed. Code: ");
    Serial.println(httpCode);
  }
  http.end();
}

// ============================================================
// DOOR CONTROL
// ============================================================
void triggerUnlock(String userId) {
  doorUnlocking = true;
  Serial.println("ACCESS GRANTED! Opening door...");

  // 1. Red stays OFF
  digitalWrite(RED_LED, LOW);

  // 2. Green ON
  digitalWrite(GREEN_LED, HIGH);

  // 3. Power Shortage Fix (from V1)
  delay(500);

  // 4. Fire Relay
  // BRUTE FORCE: The camera scanner library is likely reducing the power of GPIO 13.
  // We force it back to OUTPUT and Maximum Power (40mA) right before clicking!
  pinMode(RELAY_PIN, OUTPUT);
  gpio_set_drive_capability((gpio_num_t)RELAY_PIN, GPIO_DRIVE_CAP_3);
  digitalWrite(RELAY_PIN, HIGH);

  // 5. Hold 3 seconds
  delay(3000);

  // 6. Lock up: Red OFF, Green OFF, Relay OFF
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(RED_LED, LOW);
  digitalWrite(GREEN_LED, LOW);

  doorUnlocking = false;
  lastUnlockTime = millis(); // Start the cooldown timer so it doesn't instantly rescan!

  // 7. Log attendance (best-effort)
  if (WiFi.status() == WL_CONNECTED) {
    WiFiClientSecure client;
    client.setInsecure(); // Prevent HTTPS memory crashes
    HTTPClient http;
    http.setTimeout(15000);
    http.begin(client, backendUrl + "/door/qr-check-in");
    http.addHeader("Content-Type", "application/json");
    String json = "{\"gymId\":\"" + String(gymId) + "\",\"appUserId\":\"" + userId + "\"}";
    http.POST(json);
    http.end();
  }
}

void triggerError() {
  digitalWrite(RED_LED, HIGH); // Turn ON
  delay(200);
  digitalWrite(RED_LED, LOW);  // Turn OFF
  delay(200);
  digitalWrite(RED_LED, HIGH); // Turn ON
  delay(200);
  digitalWrite(RED_LED, LOW);  // Turn OFF
}

// ============================================================
// SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  Serial.println("\n=== HAIIL Smart Door ===");

  // --- 1. Set up GPIO FIRST (same order as V1) ---
  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(FLASH_LED, OUTPUT);

  // Boost pins to Maximum Power (40mA) so the Relay triggers properly!
  gpio_set_drive_capability((gpio_num_t)GREEN_LED, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)RED_LED, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)RELAY_PIN, GPIO_DRIVE_CAP_3);

  // Initial state (Locked): Red OFF, Green OFF, Relay OFF
  digitalWrite(RED_LED, LOW);
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(FLASH_LED, LOW);

  // --- 2. WiFi ---
  // LOWER TX POWER: This stops the ESP32 from drawing 500mA and crashing your weak power supply!
  WiFi.setTxPower(WIFI_POWER_8_5dBm); 
  WiFi.begin(ssid, password);
  WiFi.setSleep(false);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi OK! IP: " + WiFi.localIP().toString());
  delay(3000);

  // (Moved cache sync to after camera init so PSRAM is available for HTTPS)

  // --- 4. Init QR Scanner ---
  Serial.println("Starting scanner...");
  
  // Turn off deep debug logs so the serial monitor stays clean!
  reader.setDebug(false);
  
  // Check for setup errors (like missing PSRAM or broken camera)
  int setupStatus = reader.setup();
  Serial.print("Scanner Setup Status (0 is OK): ");
  Serial.println(setupStatus);
  
  if (setupStatus != 0) {
    Serial.println("CRITICAL ERROR: Scanner failed to initialize! Check PSRAM settings in Arduino IDE or Camera connection.");
  } else {
    // Match the exact natural colors that you just saw in the focus tool!
    sensor_t *s = esp_camera_sensor_get();
    if (s) {
      s->set_vflip(s, 1);       // Match V1 orientation
    }

    // Run the heavy math on Core 0 so Core 1 is free for Wi-Fi and the main loop!
    reader.beginOnCore(0);
    Serial.println("Scanner ready! Waiting for QR codes...");
    Serial.flush();
  }

  // --- 5. Fetch cache (AFTER camera enables PSRAM) ---
  // The moment of truth! Re-enabling the internet cache sync.
  updateCache();
  lastCacheUpdate = millis();

  // Force all board lights OFF one last time (in case the camera driver turned them on)
  pinMode(BUILTIN_LED, OUTPUT);
  digitalWrite(BUILTIN_LED, HIGH); // Built-in Red LED is active-low (HIGH = OFF)
  digitalWrite(FLASH_LED, LOW);    // Front Flash LED is active-high (LOW = OFF)
}

// ============================================================
// MAIN LOOP
// ============================================================
void loop() {
  // 1. Periodic cache update
  if (millis() - lastCacheUpdate >= CACHE_UPDATE_INTERVAL) {
    updateCache();
    lastCacheUpdate = millis();
  }

  // QR Scan check
  if (reader.receiveQrCode(&qrCodeData, 100)) {
    if (qrCodeData.valid) {
            // COOLDOWN: Ignore any scans that happen within 5 seconds of the last unlock!
        // This prevents the "infinite queue" of scans from keeping the door open forever.
        if (lastUnlockTime > 0 && millis() - lastUnlockTime < 5000) {
          Serial.println("Scan ignored (Cooldown Active)");
          return;
        }

      // Create a clean String using the exact payload length so we don't read garbage memory!
      String payload = "";
      for (int i = 0; i < qrCodeData.payloadLen; i++) {
        payload += (char)qrCodeData.payload[i];
      }
      payload.trim();
      
      Serial.print("\n=== SCANNED QR: '");
      Serial.print(payload);
      Serial.println("' ===");

      bool authorized = false;
      
      // 1. MASTER KEY TEST
      if (payload == "MASTER-KEY-123") {
        Serial.println("MASTER KEY DETECTED! Bypassing cache...");
        authorized = true;
      } 
      // 2. CACHE CHECK
      else {
        for (int i = 0; i < activeUsersCount; i++) {
          if (activeUsers[i] == payload) {
            Serial.println("MATCH FOUND IN CACHE!");
            authorized = true;
            break;
          }
        }
      }

      if (authorized) {
        triggerUnlock(payload);
      } else {
        Serial.println("ACCESS DENIED - Not found in cache.");
        triggerError();
      }
    }
  }
}
