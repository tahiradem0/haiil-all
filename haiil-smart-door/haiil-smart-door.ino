#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include "driver/gpio.h"
#include "esp_sleep.h"
#include <ESP32QRCodeReader.h>
#include <Preferences.h>

Preferences preferences;

// --- DOOR PINS (V1 Wiring) ---
#define GREEN_LED 2   // Mapped to IO2
#define RED_LED 12    // Moved to IO12 (Safe pull-down at boot)
#define RELAY_PIN 14  // Swapped to IO14 (Output is safe here)
#define FLASH_LED 4
#define BUILTIN_LED 33 // The tiny red LED on the back of the board

// --- SWITCH & BUZZER ---
#define SWITCH_PIN 13 // Swapped to IO13 (Safe for Input)
#define BUZZER_PIN 15

// --- CONFIG ---
// Set these to match DEVICE_API_KEY and DEVICE_MASTER_KEY on the backend.
// Never commit real credentials; override via build flags or a local header.
#ifndef DEVICE_API_KEY
#define DEVICE_API_KEY "REPLACE_WITH_DEVICE_API_KEY"
#endif
#ifndef DEVICE_MASTER_QR
#define DEVICE_MASTER_QR "REPLACE_WITH_DEVICE_MASTER_KEY"
#endif
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* gymId = "83a775a7-8070-49cf-8561-265d57633904";
// --- AUTOMATIC FAILOVER: Two Render accounts ---
// ESP32 will try the primary server first. If it fails, it switches to backup.
// When an account gets suspended, just unsuspend it later — no code changes needed!
const String serverUrls[] = {
  "https://haiil-backend-2.onrender.com/hardware",  // Account 2 (currently active)
  "https://haiil-backend-2.onrender.com/hardware"      // Account 1 (backup)
};
const int NUM_SERVERS = 2;
int activeServer = 0;  // Start with the first server in the list
String backendUrl = serverUrls[activeServer];

void handleNetworkFailover(int httpCode) {
  // If network error (<0), Render suspended (404), or Render sleeping/starting (502/503), switch servers
  if (httpCode <= 0 || httpCode == 404 || httpCode >= 500) {
    activeServer = (activeServer + 1) % NUM_SERVERS;
    backendUrl = serverUrls[activeServer];
    Serial.print("⚠️ Failover triggered! Switching to backup server: ");
    Serial.println(backendUrl);
  }
}

// --- QR SCANNER ---
// Reverting back to QVGA (320x240) because VGA causes DMA frame buffer corruption (FB-SIZE errors)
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
SemaphoreHandle_t networkMutex;

// --- SWITCH & CAMERA STATE TRACKING ---
bool lastPhoneState = false; 
bool cameraSleeping = false; // Tracks if the camera driver is fully deinitialized
const int CAMERA_PWDN_PIN = 32; // AI-Thinker Power Down Pin
unsigned long lastSwitchPrintTime = 0;

// --- WIFI STATE TRACKING ---
bool wifiIsOff = false;       // Tracks if the radio is physically off
bool syncDoneThisCycle = false; // Prevents multiple syncs per phone insertion

// --- OFFLINE QUEUE ---
String offlineQueue[50];
int offlineQueueCount = 0;
SemaphoreHandle_t queueMutex;

void pushToOfflineQueue(String userId) {
  if (xSemaphoreTake(queueMutex, portMAX_DELAY) == pdTRUE) {
    if (offlineQueueCount < 50) {
      offlineQueue[offlineQueueCount] = userId;
      offlineQueueCount++;
      
      preferences.begin("offline-queue", false);
      preferences.putInt("count", offlineQueueCount);
      preferences.putString(String("q" + String(offlineQueueCount-1)).c_str(), userId);
      preferences.end();
      Serial.println("Added to offline queue. Total pending: " + String(offlineQueueCount));
    } else {
      Serial.println("Offline queue full! Dropping log.");
    }
    xSemaphoreGive(queueMutex);
  }
}

// ============================================================
// WIFI POWER MANAGEMENT
// ============================================================
void wifiPowerOn() {
  if (!wifiIsOff) return; // Already on
  Serial.println("📡 Wi-Fi Radio ON...");
  WiFi.mode(WIFI_STA);
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
  WiFi.begin(ssid, password);
  wifiIsOff = false;
}

void wifiPowerOff() {
  if (wifiIsOff) return; // Already off
  WiFi.disconnect(true);  // Disconnect and erase stored credentials
  WiFi.mode(WIFI_OFF);    // Completely turn off the radio hardware
  wifiIsOff = true;
  Serial.println("📡 Wi-Fi Radio OFF (0 Heat)");
}

// Wait for Wi-Fi connection with a timeout. Returns true if connected.
bool waitForWifi(int timeoutMs) {
  if (WiFi.status() == WL_CONNECTED) return true;
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < (unsigned long)timeoutMs) {
    delay(100);
  }
  return WiFi.status() == WL_CONNECTED;
}

// ============================================================
// CACHE - Fetch active users from backend (NON-BLOCKING)
// ============================================================
bool isSyncing = false;

// Synchronous sync function (runs on the calling thread).
// Returns true if sync was successful.
bool syncNow() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Sync skipped: Wi-Fi not connected.");
    return false;
  }

  bool success = false;

  if (xSemaphoreTake(networkMutex, pdMS_TO_TICKS(15000)) == pdTRUE) {
    
    // --- 1. PROCESS OFFLINE QUEUE FIRST ---
    if (xSemaphoreTake(queueMutex, portMAX_DELAY) == pdTRUE) {
      if (offlineQueueCount > 0) {
        Serial.println("Processing offline queue: " + String(offlineQueueCount) + " logs");
        int successfulLogs = 0;
        
        for (int i = 0; i < offlineQueueCount; i++) {
          String uId = offlineQueue[i];
          
          WiFiClientSecure client;
          client.setInsecure();
          HTTPClient http;
          http.setTimeout(5000);
          http.begin(client, backendUrl + "/door/qr-check-in");
          http.addHeader("Content-Type", "application/json");
          http.addHeader("X-Device-Key", DEVICE_API_KEY);
          StaticJsonDocument<256> reqDoc;
          reqDoc["gymId"] = gymId;
          reqDoc["userId"] = uId;
          String json;
          serializeJson(reqDoc, json);
          int httpCode = http.POST(json);
          http.end();
          
          if (httpCode == 200 || httpCode == 201) {
            successfulLogs++;
          } else {
            handleNetworkFailover(httpCode);
            break;
          }
        }
        
        if (successfulLogs > 0) {
          int remaining = offlineQueueCount - successfulLogs;
          for (int i = 0; i < remaining; i++) {
            offlineQueue[i] = offlineQueue[i + successfulLogs];
          }
          offlineQueueCount = remaining;
          
          preferences.begin("offline-queue", false);
          preferences.putInt("count", offlineQueueCount);
          for(int i=0; i<offlineQueueCount; i++) {
            preferences.putString(String("q" + String(i)).c_str(), offlineQueue[i]);
          }
          preferences.end();
          Serial.println("Sent offline logs. Remaining: " + String(offlineQueueCount));
        }
      }
      xSemaphoreGive(queueMutex);
    }

    // --- 2. SYNC CACHE ---
    WiFiClientSecure client;
    client.setInsecure();
    HTTPClient http;
    http.setTimeout(5000);

    String url = backendUrl + "/active-users?gymId=" + gymId;
    Serial.println("Syncing cache...");

    http.begin(client, url);
    http.addHeader("X-Device-Key", DEVICE_API_KEY);
    int httpCode = http.GET();

    if (httpCode == 200) {
      String payload = http.getString();
      StaticJsonDocument<2048> doc;
      DeserializationError error = deserializeJson(doc, payload);
      
      if (!error) {
        String tempUsers[50];
        int tempCount = 0;
        JsonArray users = doc.as<JsonArray>();
        for (JsonVariant v : users) {
          if (tempCount < 50) {
            String userStr = v.as<String>();
            userStr.trim(); 
            tempUsers[tempCount++] = userStr;
          }
        }
        
        preferences.begin("door-cache", false);
        preferences.putInt("count", tempCount);
        for(int i=0; i<tempCount; i++) {
          activeUsers[i] = tempUsers[i];
          preferences.putString(String("user" + String(i)).c_str(), tempUsers[i]);
        }
        activeUsersCount = tempCount;
        preferences.end();
        
        Serial.print("Cache OK & Saved! Users: ");
        Serial.println(activeUsersCount);
        success = true;
      } else {
        Serial.print("JSON error: ");
        Serial.println(error.c_str());
      }
    } else {
      Serial.print("Cache failed. Code: ");
      Serial.println(httpCode);
      handleNetworkFailover(httpCode);
    }
    
    http.end();
    xSemaphoreGive(networkMutex);
  } else {
    Serial.println("Cache sync skipped: Network busy.");
  }
  
  return success;
}

// Background sync task: syncs and then deletes itself.
void syncAndShutdownTask(void * parameter) {
  isSyncing = true;
  
  // Wait for Wi-Fi to connect (max 8 seconds)
  if (waitForWifi(8000)) {
    syncNow();
  } else {
    Serial.println("Wi-Fi failed to connect. Logs queued for next attempt.");
  }
  
  // Note: We intentionally DO NOT call wifiPowerOff() here!
  // Turning off the Wi-Fi radio while the camera is actively scanning
  // causes a hardware bug where the camera clock dies and freezes the ESP32.
  // Wi-Fi will stay on until the phone is removed, and then the ESP.restart() will kill it safely!
  
  syncDoneThisCycle = true;
  isSyncing = false;
  vTaskDelete(NULL);
}

void launchBackgroundSync() {
  if (isSyncing) return;
  
  xTaskCreatePinnedToCore(
    syncAndShutdownTask,
    "SyncTask",
    8192,
    NULL,
    1,
    NULL,
    1
  );
}

// ============================================================
// DOOR CONTROL & BUZZER
// ============================================================

void buzzerBeep(int durationMs) {
  // Manual PWM loop to force passive buzzer to beep without ESP32 timer bugs!
  pinMode(BUZZER_PIN, OUTPUT);
  unsigned long start = millis();
  while (millis() - start < (unsigned long)durationMs) {
    digitalWrite(BUZZER_PIN, LOW);
    delayMicroseconds(250);
    digitalWrite(BUZZER_PIN, HIGH);
    delayMicroseconds(250);
  }
  
  // Disconnect the pin internally to prevent ANY humming and ensure it STOPS!
  pinMode(BUZZER_PIN, INPUT); // High-Impedance = completely silent
}

void logAttendanceTask(void * parameter) {
  char* userIdStr = (char*)parameter;
  String userId = String(userIdStr);
  free(userIdStr);

  bool success = false;

  if (WiFi.status() == WL_CONNECTED) {
    if (xSemaphoreTake(networkMutex, pdMS_TO_TICKS(5000)) == pdTRUE) {
      WiFiClientSecure client;
      client.setInsecure();
      HTTPClient http;
      http.setTimeout(10000);
      http.begin(client, backendUrl + "/door/qr-check-in");
      http.addHeader("Content-Type", "application/json");
      http.addHeader("X-Device-Key", DEVICE_API_KEY);
      StaticJsonDocument<256> reqDoc;
      reqDoc["gymId"] = gymId;
      reqDoc["userId"] = userId;
      String json;
      serializeJson(reqDoc, json);
      int httpCode = http.POST(json);
      Serial.print("Attendance log HTTP Code: ");
      Serial.println(httpCode);
      http.end();
      xSemaphoreGive(networkMutex);
      
      if (httpCode == 200 || httpCode == 201) {
        success = true;
      } else {
        handleNetworkFailover(httpCode);
      }
    } else {
      Serial.println("Network busy, will queue attendance log.");
    }
  } else {
    Serial.println("WiFi disconnected, will queue attendance log.");
  }

  if (!success) {
    pushToOfflineQueue(userId);
  }
  
  vTaskDelete(NULL);
}

void triggerUnlock(String userId) {
  doorUnlocking = true;
  Serial.println("ACCESS GRANTED! Executing Phase 1 (Feedback)...");

  // === PHASE 1: Feedback (Tell the user it worked) ===
  digitalWrite(RED_LED, HIGH);  // Red OFF
  digitalWrite(FLASH_LED, LOW);
  digitalWrite(GREEN_LED, LOW); // Green ON (Active Low)
  
  // Happy success beep (500ms)
  buzzerBeep(500);

  Serial.println("Executing Phase 2 (Load Shedding)...");
  // === PHASE 2: Load Shedding (Kill all power hogs) ===
  digitalWrite(GREEN_LED, HIGH);       // Green OFF
  digitalWrite(CAMERA_PWDN_PIN, HIGH); // Kill Camera
  wifiPowerOff();                      // Kill Wi-Fi
  
  // Give the 12V adapter a moment to completely recharge its internal capacitors
  delay(250);

  Serial.println("Executing Phase 3 (Unlock)...");
  // === PHASE 3: Action (Fire the Solenoid) ===
  pinMode(RELAY_PIN, OUTPUT);
  gpio_set_drive_capability((gpio_num_t)RELAY_PIN, GPIO_DRIVE_CAP_3);
  digitalWrite(RELAY_PIN, HIGH); // *CLICK* Door Opens!

  // Hold the door open for 3 seconds
  delay(3000);

  // === LOCK UP ===
  digitalWrite(RELAY_PIN, LOW); // Turn off relay
  digitalWrite(RED_LED, LOW);   // Red back ON (Active Low)

  doorUnlocking = false;
  lastUnlockTime = millis(); // Start the cooldown timer

  // Log attendance (best-effort, in background to prevent scanner deadlock)
  char* userIdStr = strdup(userId.c_str());
  if (userIdStr != NULL) {
    xTaskCreatePinnedToCore(
      logAttendanceTask,
      "LogTask",
      8192,
      (void*)userIdStr,
      1,
      NULL,
      1
    );
  }
}

void triggerError() {
  // 3 fast beeps for error
  for (int i = 0; i < 3; i++) {
    digitalWrite(RED_LED, LOW); // Active Low ON
    buzzerBeep(150);
    digitalWrite(RED_LED, HIGH);  // Active Low OFF
    delay(150);
  }
  
  // Return Red to default ON state after error flashing
  digitalWrite(RED_LED, LOW);
}

// ============================================================
// SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  Serial.println("\n=== HAIIL Smart Door ===");
  
  networkMutex = xSemaphoreCreateMutex();
  queueMutex = xSemaphoreCreateMutex();

  // --- 1. Set up GPIO FIRST (same order as V1) ---
  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(FLASH_LED, OUTPUT);
  
  pinMode(SWITCH_PIN, INPUT_PULLUP); // Use internal resistor to prevent floating signals
  pinMode(BUZZER_PIN, OUTPUT);

  // Boost pins to Maximum Power (40mA) so the Relay and Buzzer trigger properly!
  gpio_set_drive_capability((gpio_num_t)GREEN_LED, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)RED_LED, GPIO_DRIVE_CAP_3);
  gpio_set_drive_capability((gpio_num_t)RELAY_PIN, GPIO_DRIVE_CAP_3);

  // Initial state (Locked): Red ON, Green OFF, Relay OFF, Buzzer completely disconnected
  digitalWrite(RED_LED, LOW); // Active Low ON
  digitalWrite(GREEN_LED, HIGH); // Active Low OFF
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(FLASH_LED, LOW);
  pinMode(BUZZER_PIN, INPUT); // High-Z state = dead silent!

  // --- 2. WiFi: Force OFF at Boot (Zero Heat) ---
  WiFi.mode(WIFI_OFF);
  wifiIsOff = true;
  Serial.println("📡 Wi-Fi Radio forced OFF at boot.");

  // --- 3. Load Offline Cache & Queue from Flash ---
  preferences.begin("door-cache", true);
  activeUsersCount = preferences.getInt("count", 0);
  Serial.print("Loaded Offline Cache! Users remembered: ");
  Serial.println(activeUsersCount);
  for (int i = 0; i < activeUsersCount; i++) {
    activeUsers[i] = preferences.getString(String("user" + String(i)).c_str(), "");
  }
  preferences.end();

  preferences.begin("offline-queue", true);
  offlineQueueCount = preferences.getInt("count", 0);
  Serial.print("Loaded Offline Logs Queue! Pending: ");
  Serial.println(offlineQueueCount);
  for (int i = 0; i < offlineQueueCount; i++) {
    offlineQueue[i] = preferences.getString(String("q" + String(i)).c_str(), "");
  }
  preferences.end();

  // --- 4. Camera: STAY OFF until phone is inserted ---
  pinMode(CAMERA_PWDN_PIN, OUTPUT);
  digitalWrite(CAMERA_PWDN_PIN, HIGH); // HIGH = Power Down = ZERO HEAT
  cameraSleeping = true;
  reader.setDebug(false);
  Serial.println("Camera is OFF (Deep Sleep Mode). Will wake up when phone is inserted.");

  Serial.println("\n=== SYSTEM READY (Zero Heat Mode) ===");
  Serial.println("Waiting for phone insertion (IO14 -> GND)...");

  // Force all board lights OFF
  pinMode(BUILTIN_LED, OUTPUT);
  digitalWrite(BUILTIN_LED, HIGH);
  digitalWrite(FLASH_LED, LOW);
}

// ============================================================
// MAIN LOOP
// ============================================================
void loop() {
  // 1. Read Switch
  bool phoneInserted = (digitalRead(SWITCH_PIN) == LOW); 
  
  // === STATE CHANGE: Phone Inserted or Removed ===
  if (phoneInserted != lastPhoneState) {
    lastSwitchPrintTime = millis();
    
    if (phoneInserted) {
      // ========== PHONE INSERTED ==========
      Serial.println("\n✅ [PHONE INSERTED] Waking up Camera + Wi-Fi...");
      syncDoneThisCycle = false;
      
      // 1. Wake up Camera
      digitalWrite(CAMERA_PWDN_PIN, LOW); // Power On
      delay(200); // Ultra-fast boot: Wait only 200ms for camera chip to power up!
      int status = reader.setup();
      if (status != 0) {
        Serial.println("Camera init FAILED! Powering back down.");
        digitalWrite(CAMERA_PWDN_PIN, HIGH);
        cameraSleeping = true;
      } else {
        sensor_t *s = esp_camera_sensor_get();
        if (s) { s->set_vflip(s, 1); }
        reader.beginOnCore(0);
        cameraSleeping = false;
        Serial.println("Camera is ON and Scanning!");
      }
      
      // 2. Wake up Wi-Fi (connects in background while camera scans)
      wifiPowerOn();
      
    } else {
      // ========== PHONE REMOVED ==========
      Serial.println("\n❌ [PHONE REMOVED] Performing HARD RESET via Deep Sleep to guarantee ZERO HEAT...");
      Serial.flush();
      delay(100);
      
      // 1. HARD REBOOT via Deep Sleep: 
      // Deep sleep powers down the entire digital core of the ESP32 (including the
      // clock generator), exactly like pushing the physical RESET button!
      // We sleep for just 10 milliseconds, then wake up completely fresh.
      esp_sleep_enable_timer_wakeup(10000); // 10,000 microseconds = 10ms
      esp_deep_sleep_start();
    }
    lastPhoneState = phoneInserted;
  }
  
  // === BACKGROUND SYNC: After Wi-Fi connects, sync once then kill Wi-Fi ===
  if (phoneInserted && !syncDoneThisCycle && !isSyncing && !wifiIsOff) {
    if (WiFi.status() == WL_CONNECTED) {
      // Wi-Fi just connected! Launch background sync.
      launchBackgroundSync();
    }
  }
  
  // === PROCESS QR CODES ===
  if (phoneInserted && !cameraSleeping) {
    if (reader.receiveQrCode(&qrCodeData, 100)) {
      if (qrCodeData.valid) {
        // COOLDOWN: Ignore scans within 1 second of last unlock (Ultra-Fast)
        if (lastUnlockTime > 0 && millis() - lastUnlockTime < 1000) {
          Serial.println("Scan ignored (Cooldown Active)");
          return;
        }

        // Extract QR payload
        String payload = "";
        for (int i = 0; i < qrCodeData.payloadLen; i++) {
          payload += (char)qrCodeData.payload[i];
        }
        payload.trim();
        
        Serial.print("\n=== SCANNED QR: '");
        Serial.print(payload);
        Serial.println("' ===");

        bool authorized = false;
        
        // === FAST PATH: Check offline cache FIRST (instant!) ===
        bool masterKeyConfigured =
          (String(DEVICE_MASTER_QR) != "REPLACE_WITH_DEVICE_MASTER_KEY") &&
          (String(DEVICE_MASTER_QR).length() >= 8);
        if (masterKeyConfigured && payload == DEVICE_MASTER_QR) {
          Serial.println("MASTER KEY DETECTED!");
          authorized = true;
        } else {
          for (int i = 0; i < activeUsersCount; i++) {
            if (activeUsers[i] == payload) {
              Serial.println("✅ MATCH FOUND IN CACHE! (Instant unlock)");
              authorized = true;
              break;
            }
          }
        }
        
        // === SLOW PATH: Cache miss -> Wait for Wi-Fi and check live server ===
        if (!authorized && !wifiIsOff) {
          Serial.println("Not in cache. Checking live server...");
          if (waitForWifi(5000)) {
            if (xSemaphoreTake(networkMutex, pdMS_TO_TICKS(5000)) == pdTRUE) {
              WiFiClientSecure client;
              client.setInsecure();
              HTTPClient http;
              http.setTimeout(5000);
              http.begin(client, backendUrl + "/door/validate-qr");
              http.addHeader("Content-Type", "application/json");
              http.addHeader("X-Device-Key", DEVICE_API_KEY);
              StaticJsonDocument<256> reqDoc;
              reqDoc["gymId"] = gymId;
              reqDoc["qrPayload"] = payload;
              String json;
              serializeJson(reqDoc, json);
              int httpCode = http.POST(json);
              
              if (httpCode == 200) {
                String response = http.getString();
                StaticJsonDocument<512> resDoc;
                DeserializationError resErr = deserializeJson(resDoc, response);
                if (!resErr && (resDoc["authorized"] == true || resDoc["valid"] == true)) {
                  Serial.println("✅ LIVE SERVER: Authorized!");
                  authorized = true;
                }
              } else {
                handleNetworkFailover(httpCode);
              }
              http.end();
              xSemaphoreGive(networkMutex);
            }
          } else {
            Serial.println("Wi-Fi not ready. Cannot check live server.");
          }
        }

        if (authorized) {
          triggerUnlock(payload);
        } else {
          Serial.println("ACCESS DENIED - Not in cache or server.");
          triggerError();
        }
      } // qrCodeData.valid
    } // receiveQrCode
  } // phoneInserted && !cameraSleeping
  else {
    delay(100); // Save power when idle
  }
} // loop()
