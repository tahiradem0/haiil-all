#define SWITCH_PIN 14 // White wire goes here, Black wire goes to GND

bool lastState = true; 
unsigned long stateChangeTime = 0;
unsigned long debounceDelay = 50; // 50ms debounce

void setup() {
  Serial.begin(115200);
  
  // CRITICAL: We must use INPUT_PULLUP so the pin doesn't float when the switch is open!
  pinMode(SWITCH_PIN, INPUT_PULLUP);
  
  Serial.println("\n=== HAIIL Microswitch & Copper Contacts Test Tool ===");
  Serial.println("Wire 1 (White): IO14");
  Serial.println("Wire 2 (Black): GND");
  Serial.println("\nWaiting for phone insertion (Switch = LOW)...");
}

void loop() {
  // Read the physical switch
  // LOW = Switch is pressed (circuit closed to GND) -> Phone inserted
  // HIGH = Switch is released (internal pullup) -> Phone removed
  bool currentState = digitalRead(SWITCH_PIN);
  unsigned long currentTime = millis();
  
  if (currentState != lastState) {
    // Reset the debounce timer if the state just changed
    stateChangeTime = currentTime;
    lastState = currentState;
  }
  
  // Wait 50ms to ensure this isn't physical switch bounce
  if ((currentTime - stateChangeTime) > debounceDelay) {
    // We only care about printing the moment it settles into a new state
    static bool printedState = true;
    if (currentState != printedState) {
      if (currentState == LOW) {
        Serial.println("\n✅ [PHONE INSERTED] Switch Closed to GND (IO14 = LOW) -> Camera WAKE UP!");
      } else {
        Serial.println("❌ [PHONE REMOVED] Switch Open (IO14 = HIGH) -> Camera SLEEP");
      }
      printedState = currentState;
    }
  }
  
  delay(10); 
}
