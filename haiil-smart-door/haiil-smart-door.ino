#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include "driver/gpio.h"
#include <ESP32QRCodeReader.h>
#include <Preferences.h>

Preferences preferences;

// --- DOOR PINS (V1 Wiring) ---
#define GREEN_LED 2   // Mapped to IO2
#define RED_LED 12    // Moved to IO12 (Safe pull-down at boot)
#define RELAY_PIN 13  // V1 Relay
#define FLASH_LED 4
#define BUILTIN_LED 33 // The tiny red LED on the back of the board

// --- SWITCH & BUZZER ---
#define SWITCH_PIN 14
#define BUZZER_PIN 15

// --- CONFIG ---
const char* ssid = "TAHIR";
const char* password = "12345678";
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
// CACHE - Fetch active users from backend (NON-BLOCKING)
// ============================================================
bool isSyncing = false;

void syncTaskCode(void * parameter) {
  isSyncing = true;
  
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi dropped! Attempting to reconnect...");
    WiFi.reconnect();
    // Exit immediately so we don't block. Next cycle will check again.
    isSyncing = false;
    vTaskDelete(NULL);
    return;
  }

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
          String json = "{\"gymId\":\"" + String(gymId) + "\",\"appUserId\":\"" + uId + "\"}";
          int httpCode = http.POST(json);
          http.end();
          
          if (httpCode == 200 || httpCode == 201) {
            successfulLogs++;
          } else {
            handleNetworkFailover(httpCode);
            break; // Internet down or server error, stop trying
          }
        }
        
        // Shift array and update flash if we had successes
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
    client.setInsecure(); // Prevent HTTPS memory crashes
    HTTPClient http;
    http.setTimeout(5000); // 5 seconds max (reduced from 30s)

    String url = backendUrl + "/active-users?gymId=" + gymId;
    Serial.println("Syncing cache (background task)...");

    http.begin(client, url);
    int httpCode = http.GET(); // Now running in background, doesn't block scanner!

    if (httpCode == 200) {
      String payload = http.getString();
      StaticJsonDocument<2048> doc;
      DeserializationError error = deserializeJson(doc, payload);
      
      if (!error) {
        // Store in temp array first to prevent race conditions with the scanner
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
        
        // Fast atomic-like copy to the main array
        preferences.begin("door-cache", false);
        preferences.putInt("count", tempCount);
        
        for(int i=0; i<tempCount; i++) {
          activeUsers[i] = tempUsers[i];
          preferences.putString(String("user" + String(i)).c_str(), tempUsers[i]);
        }
        
        activeUsersCount = tempCount;
        preferences.end();
        
        Serial.print("Cache OK & Saved to Flash! Users: ");
        Serial.println(activeUsersCount);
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
  
  isSyncing = false;
  vTaskDelete(NULL);
}

void updateCache() {
  if (isSyncing) return; // Prevent overlapping syncs
  
  // Launch the HTTPS request in a dedicated FreeRTOS task with 8KB stack
  xTaskCreatePinnedToCore(
    syncTaskCode,   // Task function
    "SyncTask",     // Name
    8192,           // Stack size (HTTPS requires a lot)
    NULL,           // Parameter
    1,              // Priority
    NULL,           // Handle
    1               // Core 1 (same as loop, leaving Core 0 for QR scanning)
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
      String json = "{\"gymId\":\"" + String(gymId) + "\",\"appUserId\":\"" + userId + "\"}";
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
  Serial.println("ACCESS GRANTED! Opening door...");

  // 1. Red OFF, Green ON, Relay ON
  digitalWrite(RED_LED, HIGH);
  digitalWrite(FLASH_LED, LOW);
  
  digitalWrite(GREEN_LED, LOW);
  pinMode(RELAY_PIN, OUTPUT);
  gpio_set_drive_capability((gpio_num_t)RELAY_PIN, GPIO_DRIVE_CAP_3);
  digitalWrite(RELAY_PIN, HIGH);

  // 2. Beep for 3 seconds while door is open (this replaces the old delay!)
  buzzerBeep(3000);

  // 3. Lock up: Red ON (LOW), Green OFF (HIGH), Relay OFF
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(RED_LED, LOW); // Active Low ON
  digitalWrite(GREEN_LED, HIGH);

  doorUnlocking = false;
  lastUnlockTime = millis(); // Start the cooldown timer so it doesn't instantly rescan!

  // 7. Log attendance (best-effort, in background to prevent scanner deadlock)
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

  // --- 2. WiFi ---
  // LOWER TX POWER: This stops the ESP32 from drawing 500mA and crashing your weak power supply!
  WiFi.setTxPower(WIFI_POWER_8_5dBm); 
  WiFi.begin(ssid, password);
  WiFi.setSleep(false);
  
  Serial.print("Connecting to WiFi ");
  int wifiRetries = 0;
  while (WiFi.status() != WL_CONNECTED && wifiRetries < 20) { // Wait max 10 seconds
    delay(500);
    Serial.print(".");
    wifiRetries++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi OK! IP: " + WiFi.localIP().toString());
  } else {
    Serial.println("\nWiFi not found! Booting in OFFLINE mode. Will keep trying in background.");
  }
  delay(3000);

  // --- 3. Load Offline Cache & Queue ---
  preferences.begin("door-cache", true); // true = Read-only mode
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

    Serial.println("Scanner setup complete. Putting camera into Deep Sleep until phone is inserted...");
    
    // Completely tear down the camera driver (stops the 20MHz clock)
    esp_camera_deinit();
    Serial.flush();
  }

  // FORCE POWER DOWN: Physically cut power to the camera sensor (kills all heat).
  // We do this REGARDLESS of setupStatus so the camera never overheats on failure.
  pinMode(CAMERA_PWDN_PIN, OUTPUT);
  digitalWrite(CAMERA_PWDN_PIN, HIGH); // HIGH = Power Down
  cameraSleeping = true;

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

  // 2. Read Switch 
  // IO14 is wired to the White wire, GND is wired to the Black wire.
  bool phoneInserted = (digitalRead(SWITCH_PIN) == LOW); 
  
  // Handle Camera Power Up / Power Down exactly once when state changes
  if (phoneInserted != lastPhoneState) {
    lastSwitchPrintTime = millis();
    if (phoneInserted) {
      Serial.println("\n✅ [PHONE INSERTED] Waking up Camera Hardware...");
      
      // 1. Physically power up the camera sensor
      digitalWrite(CAMERA_PWDN_PIN, LOW); // LOW = Power On
      delay(300); // Wait 300ms for camera chip to boot up!
      
      // 2. Re-initialize the entire camera driver
      reader.setup();
      
      // 3. Start the QR reader task on Core 0
      reader.beginOnCore(0);
      cameraSleeping = false;
      Serial.println("Camera is ON and Scanning!");
      
    } else {
      Serial.println("\n❌ [PHONE REMOVED] Stopping Scanner and powering down Camera...");
      
      // 1. Kill the heavy QR reader task
      reader.end();
      
      // 2. Completely destroy the camera driver to STOP ALL CLOCKS
      esp_camera_deinit();
      
      // 3. Physically cut power to the camera sensor to STOP ALL HEAT
      digitalWrite(CAMERA_PWDN_PIN, HIGH); // HIGH = Power Down
      
      cameraSleeping = true;
      Serial.println("Camera is completely OFF (0 Heat). Wi-Fi remains active.");
    }
    lastPhoneState = phoneInserted;
  }
  
  // 3. Process QR Codes ONLY if camera is awake
  if (phoneInserted && !cameraSleeping) {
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
    } // Close if (qrCodeData.valid)
  } // Close if (reader.receiveQrCode...)
  } // Close if (phoneInserted)
  else {
    // Switch not pressed. Save power and prevent false reads by just sleeping.
    delay(100);
  }
} // Close void loop()
