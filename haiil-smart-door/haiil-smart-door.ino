#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include "driver/gpio.h"
#include <ESP32QRCodeReader.h>

// --- DOOR PINS (V1 Wiring) ---
#define GREEN_LED 14  // V1 Green LED
#define RED_LED 12    // V1 Red LED
#define RELAY_PIN 13  // V1 Relay
#define FLASH_LED 4

// --- CONFIG ---
const char* ssid = "TAHIR";
const char* password = "12345678";
const char* gymId = "83a775a7-8070-49cf-8561-265d57633904";
const String backendUrl = "https://haiil-backend.onrender.com/hardware";

// --- QR SCANNER ---
// Using VGA (640x480) instead of default QVGA (320x240) for much higher QR reading accuracy
ESP32QRCodeReader reader(CAMERA_MODEL_AI_THINKER, FRAMESIZE_VGA);
struct QRCodeData qrCodeData;

// --- CACHE ---
String activeUsers[50];
int activeUsersCount = 0;
unsigned long lastCacheUpdate = 0;
const unsigned long CACHE_UPDATE_INTERVAL = 60000;

// --- DOOR STATE ---
bool doorUnlocking = false;

// ============================================================
// CACHE - Fetch active users from backend
// ============================================================
void updateCache() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setTimeout(30000);

  String url = backendUrl + "/active-users?gymId=" + gymId;
  Serial.println("Syncing cache...");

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
          activeUsers[activeUsersCount++] = v.as<String>();
        }
      }
      Serial.print("Cache OK! Users: ");
      Serial.println(activeUsersCount);
      for (int i = 0; i < activeUsersCount; i++) {
        Serial.print("  - ");
        Serial.println(activeUsers[i]);
      }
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

  // 1. Red OFF
  digitalWrite(RED_LED, LOW);

  // 2. Green ON
  digitalWrite(GREEN_LED, HIGH);

  // 3. Power Shortage Fix (from V1)
  delay(500);

  // 4. Fire Relay
  digitalWrite(RELAY_PIN, HIGH);

  // 5. Hold 3 seconds
  delay(3000);

  // 6. Lock up
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, HIGH);

  doorUnlocking = false;

  // 7. Log attendance (best-effort)
  if (WiFi.status() == WL_CONNECTED) {
    WiFiClientSecure client;
    client.setInsecure();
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
  digitalWrite(RED_LED, LOW);
  delay(200);
  digitalWrite(RED_LED, HIGH);
  delay(200);
  digitalWrite(RED_LED, LOW);
  delay(200);
  digitalWrite(RED_LED, HIGH);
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

  gpio_set_drive_capability((gpio_num_t)GREEN_LED, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)RED_LED, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)RELAY_PIN, GPIO_DRIVE_CAP_3);

  // Initial state (V1 style)
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(RED_LED, HIGH);
  digitalWrite(FLASH_LED, LOW);

  // --- 2. WiFi ---
  WiFi.begin(ssid, password);
  WiFi.setSleep(false);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi OK! IP: " + WiFi.localIP().toString());
  delay(3000);

  // --- 3. Fetch cache (before camera uses RAM) ---
  updateCache();
  lastCacheUpdate = millis();

  // --- 4. Init QR Scanner ---
  Serial.println("Starting scanner...");
  
  // Enable library debug logs so we can see what the camera is doing
  reader.setDebug(true); 
  
  // Check for setup errors (like missing PSRAM or broken camera)
  int setupStatus = reader.setup();
  Serial.print("Scanner Setup Status (0 is OK): ");
  Serial.println(setupStatus);
  
  if (setupStatus != 0) {
    Serial.println("CRITICAL ERROR: Scanner failed to initialize! Check PSRAM settings in Arduino IDE or Camera connection.");
  } else {
    // Boost image quality for the QR reader!
    sensor_t *s = esp_camera_sensor_get();
    if (s) {
      s->set_vflip(s, 1);       // Match V1 orientation
      s->set_brightness(s, 1);  // Slightly brighter
      s->set_contrast(s, 2);    // High contrast helps QR reading immensely
    }

    reader.beginOnCore(1);
    Serial.println("Scanner ready! Waiting for QR codes...");
  }
}

// ============================================================
// MAIN LOOP
// ============================================================
void loop() {
  // Cache refresh
  if (millis() - lastCacheUpdate > CACHE_UPDATE_INTERVAL) {
    updateCache();
    lastCacheUpdate = millis();
  }

  // QR Scan check
  if (reader.receiveQrCode(&qrCodeData, 100)) {
    if (qrCodeData.valid) {
      String payload = (const char *)qrCodeData.payload;
      payload.trim();
      Serial.print("SCAN: ");
      Serial.println(payload);

      bool authorized = false;
      for (int i = 0; i < activeUsersCount; i++) {
        if (activeUsers[i] == payload) {
          authorized = true;
          break;
        }
      }

      if (authorized) {
        triggerUnlock(payload);
      } else {
        Serial.println("ACCESS DENIED - not in cache");
        triggerError();
      }
    }
  }
}
