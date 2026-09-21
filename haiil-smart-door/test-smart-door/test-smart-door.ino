#define RADAR_PIN 14

bool lastState = false;

void setup() {
  Serial.begin(115200);
  pinMode(RADAR_PIN, INPUT);
  
  Serial.println("\n=== RCWL-0516 Radar Test Tool ===");
  Serial.println("Waiting 3 seconds for radar to warm up...");
  delay(3000); // Radars are unstable for the first few seconds
  Serial.println("Ready! Walk away or move your hand.");
}

void loop() {
  bool currentState = digitalRead(RADAR_PIN);
  
  // Only print when the state changes so we don't spam the monitor!
  if (currentState != lastState) {
    if (currentState == HIGH) {
      Serial.println("⚠️ MOTION DETECTED!");
    } else {
      Serial.println("💤 Idle... (Motion stopped)");
    }
    lastState = currentState;
  }
  
  delay(50); 
}
