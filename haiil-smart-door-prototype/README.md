# HAiiL Smart Access — Door Prototype V1

> A low-cost, ESP32-CAM powered smart door access system for gyms.  
> QR-based entry, real-time cloud verification, and offline exit safety.

---

## Table of Contents

1. [Overview](#overview)
2. [How It Works](#how-it-works)
3. [System Architecture](#system-architecture)
4. [Hardware Specifications](#hardware-specifications)
5. [Bill of Materials (BOM)](#bill-of-materials-bom)
6. [Enclosure Design](#enclosure-design)
7. [Wiring & Connection Diagram](#wiring--connection-diagram)
8. [Pin Mapping (ESP32-CAM)](#pin-mapping-esp32-cam)
9. [Assembly Instructions](#assembly-instructions)
10. [Firmware Overview](#firmware-overview)
11. [Backend API Integration](#backend-api-integration)
12. [User App QR Generation](#user-app-qr-generation)
13. [Security Design](#security-design)
14. [Testing & Validation](#testing--validation)
15. [Build Phases](#build-phases)
16. [Troubleshooting](#troubleshooting)

---

## Overview

The HAiiL Smart Access system is a self-contained, wall-mounted device that controls gym door access using QR code scanning. Members open the HAiiL mobile app, display their dynamic QR code, and the device verifies their membership status with the HAiiL cloud backend in real-time before unlocking the door.

### Key Features

- **QR Code Scanning** via built-in ESP32-CAM camera (no separate scanner needed)
- **Wi-Fi Cloud Verification** — membership, payment, and gym hours checked in real-time
- **Offline Exit** — push-to-exit button works without internet
- **Door State Awareness** — magnetic reed sensor knows if door is open or closed
- **Audio & Visual Feedback** — buzzer beep + LED color for grant/deny
- **Flyback Protection** — 1N4007 diode protects the relay from solenoid voltage spikes
- **Brownout Prevention** — dual capacitor filtering (1000µF + 100nF) for ESP32 stability
- **Fused Power Circuit** — inline fuse prevents fire from shorts
- **Secure Tokens** — rotating, signed QR codes that expire every 30-60 seconds
- **Attendance Logging** — every scan (success or failure) is logged to HAiiL cloud

### Specifications

| Parameter           | Value                                    |
|---------------------|------------------------------------------|
| Input Power         | 12V DC (via wall adapter, 2A minimum)    |
| Internal Logic      | 5V DC (via LM2596 buck converter)        |
| QR Scanner          | ESP32-CAM (OV2640 camera module)         |
| Microcontroller     | ESP32 (built into ESP32-CAM)             |
| Connectivity        | Wi-Fi 802.11 b/g/n                       |
| Bluetooth           | BT 4.2 BR/EDR + BLE (available, unused in V1) |
| Relay               | 1-Channel 5V Relay Module                |
| Lock Output         | 12V DC to Solenoid Lock                  |
| Unlock Time         | < 1 second                               |
| Material            | Black Plastic Project Box (V1)           |
| Dimensions (approx) | 220mm (H) × 150mm (W) × 75mm (D)        |
| Mounting            | Wall-mounted (screws), next to door      |

---

## How It Works

```
Step 1: Member opens HAiiL app and taps "Show QR Code"
        ↓
Step 2: A dynamic, signed QR code appears on their phone screen
        ↓
Step 3: Member holds phone in front of the ESP32-CAM lens on the wall unit
        ↓
Step 4: ESP32-CAM reads the QR code and extracts the token
        ↓
Step 5: ESP32 sends HTTPS POST to HAiiL Cloud → /api/door/verify
        ↓
Step 6: HAiiL Cloud checks:
        ✓ Is the token valid and not expired?
        ✓ Is this user an active GymMember at this gym?
        ✓ Are their MemberBills paid up?
        ✓ Is the gym currently open (openingTime / closingTime)?
        ↓
Step 7: Cloud responds with APPROVE or DENY
        ↓
Step 8a (APPROVED):
        → Green LED on
        → Buzzer beeps once (short)
        → Relay activates → 12V flows to solenoid → door unlocks
        → Reed sensor detects door opened
        → Member walks through
        → Reed sensor detects door closed
        → Relay deactivates → door locks
        → Attendance logged: method = "Smart Door QR", status = "Success"

Step 8b (DENIED):
        → Red LED on
        → Buzzer beeps three times (error tone)
        → Door stays locked
        → Attendance logged: status = "Failed", reason = "Subscription Expired"
```

### Exit from Inside (Offline-Safe)

```
Step 1: Member presses the exit button on the inside wall
        ↓
Step 2: ESP32 locally triggers relay (NO server call needed)
        ↓
Step 3: Solenoid unlocks → member exits
        ↓
Step 4: Reed sensor detects door closed → relay locks
```

This works even if Wi-Fi is down, the server is down, or the internet is completely unavailable.

---

## System Architecture

### High-Level Architecture

```
                 ┌─────────────────────────┐
                 │      HAiiL CLOUD        │
                 │                         │
                 │  POST /api/door/verify  │
                 │  ├─ Validate token      │
                 │  ├─ Check membership    │
                 │  ├─ Check payment       │
                 │  ├─ Check gym hours     │
                 │  └─ Log attendance      │
                 └────────────┬────────────┘
                              │
                           Wi-Fi
                              │
                      ┌───────▼────────┐
                      │   ESP32-CAM    │
                      │                │
                      │  Camera → QR   │
                      │  Wi-Fi client  │
                      │  Local logic   │
                      │  LED control   │
                      │  Buzzer control│
                      └───────┬────────┘
                              │
                ┌─────────────┼──────────────────┐
                │             │                  │
           Exit Button   Reed Sensor           Relay
           (GPIO, works   (GPIO, detects       (GPIO, controls
            offline)       open/closed)         solenoid)
                │             │                  │
                └─────────────┴──────────────────┤
                                                 │
                                             SOLENOID
                                                 │
                                              GYM DOOR
```

### Power Architecture

```
          WALL OUTLET (220V AC)
                  │
           12V / 2A DC Adapter
                  │
              INLINE FUSE (2A)
                  │
           ┌──────┴──────┐
           │             │
       To RELAY       LM2596
       (COM pin)     (12V INPUT)
           │             │
           │          OUTPUT → 5V
           │             │
           │      ┌──────┼──────────┐
           │      │      │          │
           │   ESP32   Relay     Capacitors
           │   -CAM    VCC      1000µF (electrolytic)
           │                    100nF  (ceramic)
           │
        Relay NO ──→ Solenoid (+)
                         │
                     Solenoid (-) ← 1N4007 diode across (stripe to +)
                         │
                        GND
```

---

## Hardware Specifications

### ESP32-CAM Module

The ESP32-CAM is the core of the system. It serves triple duty as:
- **QR Code Scanner** (via OV2640 camera)
- **Network Client** (via built-in Wi-Fi)
- **Controller** (via GPIO pins to relay, buzzer, LEDs, sensors)

| Feature        | Detail                              |
|----------------|-------------------------------------|
| Chip           | ESP32-S (dual-core, 240MHz)         |
| Camera         | OV2640 (2MP)                        |
| RAM            | 520KB internal + 8MB PSRAM          |
| Flash          | 32Mbit SPI Flash                    |
| Wi-Fi          | 802.11 b/g/n/e/i                    |
| Bluetooth      | BT 4.2 BR/EDR + BLE                |
| IO Ports       | 9 usable GPIO                       |
| Image Output   | JPEG, BMP, Grayscale                |
| Power          | 4.75V – 5.25V                       |

### Camera Focus Adjustment

> **CRITICAL:** Out of the box, the ESP32-CAM lens is focused for distance (like a security camera). To read QR codes from a phone screen held 5-15cm away, you must adjust the focus:
>
> 1. Use a small knife to carefully break the tiny dot of glue holding the lens
> 2. Twist the lens slightly counter-clockwise
> 3. Test with a QR code on your phone at 10cm distance
> 4. Repeat until the image is sharp at close range
> 5. Once focused, re-apply a tiny dot of glue to lock it

---

## Bill of Materials (BOM)

### Electronics (Core System)

| #  | Item | Qty | Function | Est. Cost (ETB) |
|----|------|-----|----------|-----------------|
| 1  | ESP32-CAM + ESP32-CAM-MB USB Programmer | 1 | Brain, camera (QR scanner), Wi-Fi, GPIO controller | 2,500 |
| 2  | 12V Solenoid Lock | 1 | Physical door locking mechanism | 1,500 – 2,500 |
| 3  | 1-Channel 5V Relay Module | 1 | Switches 12V power to the solenoid on/off | 850 |
| 4  | 12V DC Power Supply (2A minimum) | 1 | Main power source from wall outlet | 1,200 |
| 5  | LM2596 DC-DC Step-Down Buck Converter | 1 | Safely converts 12V → 5V for ESP32 and relay | 950 |

### Safety & Stability

| #  | Item | Qty | Function | Est. Cost (ETB) |
|----|------|-----|----------|-----------------|
| 6  | 1N4007 Diode | 2 | Flyback protection across solenoid (1 spare) | 20 |
| 7  | 1000µF / 16V Electrolytic Capacitor | 1 | Prevents ESP32 brownout resets during camera/Wi-Fi bursts | 15 |
| 8  | 100nF Ceramic Capacitor | 1 | Filters high-frequency noise on the 5V rail | 10 |
| 9  | Inline Fuse + Fuse Holder (2A or 3A) | 1 | Protects 12V circuit from short circuits / fire | 100 |

### Sensors & Feedback

| #  | Item | Qty | Function | Est. Cost (ETB) |
|----|------|-----|----------|-----------------|
| 10 | Magnetic Reed Door Sensor | 1 | Detects if door is open or closed | 100 – 200 |
| 11 | Push-to-Exit Button | 1 | Allows exit without scanning (works offline) | 30 – 100 |
| 12 | Piezo Buzzer (5V) | 1 | Audio feedback: beep on grant, triple-beep on deny | 50 – 100 |
| 13 | Green LED (5mm) | 1 | Visual feedback: access granted | 10 |
| 14 | Red LED (5mm) | 1 | Visual feedback: access denied | 10 |
| 15 | 220Ω Resistor | 2 | Current limiting for LEDs | 10 |

### Installation & Wiring

| #  | Item | Qty | Function | Est. Cost (ETB) |
|----|------|-----|----------|-----------------|
| 16 | Thick 2-Core Stranded Copper Wire | 2m | For 12V solenoid power run (not jumper wires) | 100 |
| 17 | Screw Terminal Blocks | 4-6 | Reliable permanent wire connections inside enclosure | 100 |
| 18 | Female DC Power Jack Socket | 1 | Clean plug-in connection for 12V adapter | 50 |
| 19 | Heat-Shrink Tubing (assorted) | 1 pack | Insulates exposed wire joints | 50 |
| 20 | Plastic Project Enclosure Box | 1 | Houses all electronics on the wall | 200 – 500 |
| 21 | Jumper Wires (assorted F-F, M-F) | 1 pack | For desk prototyping only | 600 |
| 22 | Micro-USB Cable | 1 | Programs the ESP32-CAM via the MB base | 100 |
| 23 | Small Breadboard | 1 | For desk prototyping (Phase 1 testing) | 200 – 400 |

### Tools Required

| Tool | Purpose |
|------|---------|
| Multimeter | **ESSENTIAL** — Setting the buck converter output to exactly 5.0V |
| Small Phillips Screwdriver | Turning the LM2596 potentiometer |
| Wire Stripper or Knife | Stripping copper wire ends |
| Soldering Iron + Solder | For the final permanent build |
| Hot Glue Gun | Securing components inside the enclosure |
| Drill | Making holes in enclosure for camera, LEDs, wires |

### Total Estimated Cost

| Category | Cost (ETB) |
|----------|------------|
| Core Electronics | ~7,000 – 8,000 |
| Safety & Stability | ~145 |
| Sensors & Feedback | ~210 – 430 |
| Installation & Wiring | ~1,400 – 2,000 |
| **TOTAL** | **~8,755 – 10,575 ETB** |

> Well under the 15,000 ETB budget.

---

## Enclosure Design

### Product Design Sheet

![HAiiL Smart Access — Product Design Sheet](./design/haiil_smart_door_design.jpg)

### Dimensions

```
┌─────────────────────────┐
│                         │
│   220mm (H) × 150mm    │
│   (W) × 75mm (D)       │
│                         │
└─────────────────────────┘
```

### Outer View (Front Face)

```
    ┌───────────────────────┐
    │    ┌─────────────┐    │   ← Camera lens window
    │    │  ESP32-CAM   │    │      (small circular cutout)
    │    │   ◉ LENS     │    │
    │    └─────────────┘    │
    │                       │
    │     ● GREEN LED       │   ← Access Granted indicator
    │     ● RED LED         │   ← Access Denied indicator
    │                       │
    │   ┌───────────────┐   │
    │   │               │   │
    │   │    HAiiL       │   │   ← Branding label / sticker
    │   │  SMART ACCESS  │   │
    │   │               │   │
    │   └───────────────┘   │
    │                       │
    └───────────┬───────────┘
                │               ← Cable exit hole (bottom)
          Cable Gland           ← To solenoid lock, power, reed sensor
```

### Inside View (Component Layout)

```
    ┌───────────────────────┐
    │                       │
    │   [ESP32-CAM Module]  │   ← Top: camera faces outward through hole
    │                       │
    │   [1-Ch Relay Module] │   ← Middle-left
    │                       │
    │   [LM2596 Buck Conv.] │   ← Middle-right
    │                       │
    │   [Fuse Holder]       │   ← Bottom-left
    │                       │
    │   [Screw Terminals]   │   ← Bottom: all external wires connect here
    │   [Capacitors]        │
    │   [Diode]             │
    │                       │
    └───────────────────────┘
```

### Side View (Right — Cable Exit)

```
    ┌───────────┐
    │           │
    │           │
    │           │
    │           │
    │           │
    │           │  75mm deep
    │           │
    │           │
    │     ○     │  ← Cable gland / hole
    └───────────┘
         ↓
    Cable to Solenoid Lock (12V)
    Cable to Reed Sensor
    Cable to Exit Button
    Power cable entry
```

### Mounting Position (Wall View)

```
    ┌──────────────────────────────────────────┐
    │                  WALL                     │
    │                                          │
    │   ┌─────────────┐                        │
    │   │             │                        │
    │   │   HAiiL     │    ┌──────────────┐    │
    │   │   SMART     │    │              │    │
    │   │   ACCESS    │    │    DOOR      │    │
    │   │             │    │              │    │
    │   │   ◉ camera  │    │  [Solenoid   │    │
    │   │   ● green   │    │   Lock on    │    │
    │   │   ● red     │    │   frame]     │    │
    │   │             │    │              │    │
    │   └──────┬──────┘    │              │    │
    │          │cable      │              │    │
    │          └───────────│→ to lock     │    │
    │                      │              │    │
    │         [EXIT BTN]   │  (INSIDE)    │    │
    │          (inside     └──────────────┘    │
    │           wall)                          │
    └──────────────────────────────────────────┘
```

---

## Wiring & Connection Diagram

### Complete Wiring Schematic

```
═══════════════════════════════════════════════════════════════
                        POWER SECTION
═══════════════════════════════════════════════════════════════

  WALL 220V ──→ [12V 2A DC Adapter] ──→ [DC Jack Socket]
                                              │
                                         [FUSE 2A]
                                              │
                          ┌───────────────────┤
                          │                   │
                          │              [LM2596 IN+]
                          │                   │
                          │              [LM2596 OUT+] ──→ 5V RAIL
                          │                   │
                     12V RAIL            [LM2596 IN-]
                          │                   │
                          │              [LM2596 OUT-] ──→ GND RAIL
                          │
                          └───→ GND RAIL


═══════════════════════════════════════════════════════════════
                        5V SECTION
═══════════════════════════════════════════════════════════════

  5V RAIL ──┬──→ ESP32-CAM 5V pin
            │
            ├──→ Relay Module VCC pin
            │
            ├──→ 1000µF Capacitor (+) ──→ GND RAIL (white stripe side)
            │
            └──→ 100nF Ceramic Cap ──→ GND RAIL

  GND RAIL ─┬──→ ESP32-CAM GND pin
             │
             ├──→ Relay Module GND pin
             │
             ├──→ Buzzer (-)
             │
             ├──→ Green LED cathode (via 220Ω resistor)
             │
             └──→ Red LED cathode (via 220Ω resistor)


═══════════════════════════════════════════════════════════════
                     GPIO SECTION (ESP32-CAM)
═══════════════════════════════════════════════════════════════

  GPIO 2  ──→ Relay Module IN (signal) pin
  GPIO 13 ──→ Exit Button (other side to GND) [internal pull-up]
  GPIO 14 ──→ Reed Sensor (other side to GND) [internal pull-up]
  GPIO 15 ──→ Buzzer (+)
  GPIO 16 ──→ Green LED anode (through 220Ω resistor)
  GPIO 3  ──→ Red LED anode (through 220Ω resistor)


═══════════════════════════════════════════════════════════════
                     12V LOCK SECTION
═══════════════════════════════════════════════════════════════

  12V RAIL ──→ Relay COM terminal
                   │
              Relay NO terminal ──→ Solenoid Lock (+) RED wire
                                         │
                                    ┌────┤
                                    │    │
                               1N4007    │
                              (stripe    │
                             toward +)   │
                                    │    │
                                    └────┤
                                         │
                              Solenoid Lock (-) BLACK wire ──→ GND RAIL
```

---

## Pin Mapping (ESP32-CAM)

### Available GPIO Pins (after camera uses its pins)

The ESP32-CAM has very limited free GPIO pins because the camera module consumes most of them.

| GPIO | Assignment | Notes |
|------|-----------|-------|
| GPIO 0 | RESERVED | Used for boot mode / camera XCLK |
| GPIO 1 | TX (Serial) | Used for USB programming via MB base |
| GPIO 2 | **Relay Signal** | Safe output pin |
| GPIO 3 | **Red LED** | RX pin, but safe to use as output after boot |
| GPIO 4 | AVOID | Onboard flash LED + SD card |
| GPIO 12 | AVOID | Boot-strapping pin — can prevent ESP32 from booting |
| GPIO 13 | **Exit Button** | Safe input pin, use with internal pull-up |
| GPIO 14 | **Reed Sensor** | Safe input pin, use with internal pull-up |
| GPIO 15 | **Buzzer** | Safe output pin |
| GPIO 16 | **Green LED** | Safe output pin |

### Why these specific pins?

- **GPIO 2** for relay: It's a safe, general-purpose output. No conflicts.
- **GPIO 13** for exit button: Supports internal pull-up resistor. No boot conflicts.
- **GPIO 14** for reed sensor: Same — safe input with pull-up support.
- **GPIO 15** for buzzer: Clean output pin with no camera conflicts.
- **GPIO 16** for green LED: Available and safe.
- **GPIO 3** for red LED: This is the UART RX pin, but after the ESP32 boots and the serial console is no longer needed, it can safely be used as a GPIO output.

### Boot Safety

> **IMPORTANT:** The relay pin (GPIO 2) may float during boot. The firmware MUST set it to the LOCKED state (HIGH or LOW depending on your relay's active level) as the very first action in `setup()`.

---

## Assembly Instructions

### Phase 1: Desk Prototype

This is your development and testing phase. Do this BEFORE touching the door.

1. **Set the Buck Converter voltage**
   - Connect the 12V adapter to the LM2596 INPUT
   - Use your multimeter on the OUTPUT
   - Turn the small blue potentiometer screw with a Phillips screwdriver
   - Adjust until the multimeter reads exactly **5.0V**
   - **DO NOT connect the ESP32 until you confirm 5.0V**

2. **Power up the ESP32-CAM**
   - Connect LM2596 5V OUTPUT → ESP32-CAM 5V pin
   - Connect LM2596 GND OUTPUT → ESP32-CAM GND pin
   - Place the 1000µF capacitor across 5V and GND (white stripe to GND)
   - Place the 100nF ceramic capacitor across 5V and GND
   - The ESP32 should power on (blue LED may blink)

3. **Connect the Relay**
   - Relay VCC → 5V rail
   - Relay GND → GND rail
   - Relay IN → ESP32 GPIO 2
   - Test: upload a simple sketch that toggles GPIO 2 every 2 seconds. You should hear the relay clicking.

4. **Connect the Solenoid Lock**
   - 12V rail → Relay COM
   - Relay NO → Solenoid (+) red wire
   - Solenoid (-) black wire → GND rail
   - Wire the 1N4007 diode across the solenoid wires (silver stripe toward red/positive)
   - Test: when the relay clicks ON, the solenoid should snap open

5. **Connect Feedback Components**
   - Buzzer (+) → GPIO 15, Buzzer (-) → GND
   - Green LED anode → 220Ω resistor → GPIO 16, cathode → GND
   - Red LED anode → 220Ω resistor → GPIO 3, cathode → GND
   - Test: upload a sketch that blinks LEDs and beeps the buzzer

6. **Connect Sensors**
   - Exit button: one side → GPIO 13, other side → GND
   - Reed sensor: one side → GPIO 14, other side → GND
   - Test: use `digitalRead()` to confirm they respond

7. **Upload QR firmware and test 100+ scan cycles**

### Phase 2: Backend Integration

1. Build the `POST /api/door/verify` endpoint on HAiiL backend
2. Add QR token generation to the HAiiL user app
3. Add door access logging with `method = "Smart Door QR"`
4. Test full end-to-end: phone QR → ESP32 → backend → relay → solenoid

### Phase 3: Physical Installation

1. Replace all jumper wires with stranded copper wire + screw terminals
2. Solder permanent connections where needed
3. Apply heat-shrink tubing to all exposed joints
4. Mount all components inside the plastic enclosure
5. Drill holes for: camera lens, LEDs, buzzer sound, cable exit
6. Mount enclosure on wall next to door
7. Mount solenoid lock on door frame
8. Mount exit button on inside wall
9. Mount reed sensor on door/frame
10. Run cables through wall/conduit
11. Power on and test 50+ cycles in real environment

---

## Firmware Overview

The ESP32-CAM firmware will be written in C++ using the Arduino framework.

### Core Libraries

```
- WiFi.h              — Wi-Fi connectivity
- HTTPClient.h        — HTTPS requests to HAiiL backend
- esp_camera.h        — Camera initialization and frame capture
- quirc (or similar)  — QR code decoding library
```

### Main Loop Logic (Pseudocode)

```
setup():
    SET relay pin → LOCKED STATE (immediately, before anything else)
    Initialize serial for debugging
    Initialize camera with QR-optimized settings
    Adjust focus for close-range
    Connect to gym's Wi-Fi (SSID + password stored in flash)
    Initialize GPIO for buzzer, LEDs, exit button, reed sensor
    Flash green LED twice to indicate "ready"

loop():
    // Check exit button (ALWAYS — even if Wi-Fi is down)
    IF exit_button_pressed:
        unlock_door(3 seconds)
        RETURN

    // Capture camera frame
    frame = capture_camera_frame()

    // Attempt QR decode
    token = decode_qr(frame)

    IF token found:
        // Send to HAiiL backend
        response = HTTPS_POST("https://api.haiil.com/api/door/verify", {
            token: token,
            device_id: DEVICE_ID
        })

        IF response.status == 200:
            flash_green_led()
            beep_once()
            unlock_door_until_closed()  // Uses reed sensor
        ELSE:
            flash_red_led()
            beep_three_times()
            // Door stays locked

    // Small delay to prevent CPU overload
    delay(100)

unlock_door(duration):
    SET relay pin → UNLOCK
    WAIT duration
    SET relay pin → LOCK

unlock_door_until_closed():
    SET relay pin → UNLOCK
    WAIT for reed sensor → door opened
    WAIT for reed sensor → door closed (timeout 10 seconds)
    SET relay pin → LOCK
```

---

## Backend API Integration

### New Endpoint: `POST /api/door/verify`

This endpoint is called by the ESP32-CAM every time a QR code is scanned.

#### Request

```json
{
  "token": "HAIIL:ACCESS:7f81d9c8a3b2e4f1...",
  "deviceId": "door-001-gymXYZ"
}
```

#### Response (Approved)

```json
{
  "status": "approved",
  "memberName": "Abebe Kebede",
  "message": "Welcome!"
}
```

#### Response (Denied)

```json
{
  "status": "denied",
  "reason": "subscription_expired",
  "message": "Your membership has expired. Please renew."
}
```

#### Backend Verification Logic

```
1. Decode and validate the token (check signature, check expiry)
2. Extract user_id from the token
3. Look up GymMember where appUserId = user_id AND gymId = device's gym
4. Check GymMember.status == "active"
5. Check MemberBill — is the latest bill paid?
6. Check GymAdmin.openingTime / closingTime — is the gym open?
7. If ALL checks pass → create GymAttendanceLog entry:
     - memberId: member.id
     - gymId: gym.id
     - status: "Success"
     - method: "Smart Door QR"
     - time: now()
8. Return { status: "approved" }
```

### Database Changes Required

A new field on `GymAttendanceLog` or a new model for door devices:

```prisma
model SmartDoorDevice {
  id        String   @id @default(uuid())
  gymId     String
  gym       GymAdmin @relation(fields: [gymId], references: [id], onDelete: Cascade)
  deviceId  String   @unique  // e.g. "door-001"
  name      String   @default("Main Entrance")
  secretKey String   // For authenticating the device itself
  isActive  Boolean  @default(true)
  lastPing  DateTime?
  createdAt DateTime @default(now())
}
```

---

## User App QR Generation

### How the QR Token Works

The HAiiL user app generates a short-lived, signed token:

```
Token = HMAC-SHA256(userId + timestamp, SECRET_KEY)

QR Content = "HAIIL:" + userId + ":" + timestamp + ":" + signature

Example:
HAIIL:a3b2e4f1-...:1724680000:9f8c7d6e5a...
```

- **userId**: The app_user's UUID
- **timestamp**: Unix timestamp (seconds)
- **signature**: HMAC signature to prevent forgery
- **Expiry**: Backend rejects tokens older than 60 seconds

### Why This Is Secure

- **Can't screenshot and share**: Token expires in 60 seconds
- **Can't forge**: Without the SECRET_KEY, you can't create a valid signature
- **Can't replay**: Timestamp prevents reuse
- **No personal data**: The QR contains no name, phone, or payment info

---

## Security Design

| Threat | Mitigation |
|--------|-----------|
| Screenshot sharing | Tokens expire every 60 seconds |
| Token forgery | HMAC-SHA256 signature verification |
| Token replay | Timestamp check (reject > 60s old) |
| Device impersonation | Each door has a unique secretKey for API auth |
| Man-in-the-middle | HTTPS for all API calls |
| Power failure entry | Fail-safe vs fail-secure lock choice |
| Brute force scanning | Rate limiting on the backend endpoint |
| Physical tampering | Enclosure mounted with security screws |

---

## Testing & Validation

### Before Installing on a Real Door

- [ ] ESP32-CAM boots without brownout resets
- [ ] Camera successfully reads QR codes from phone screen
- [ ] QR codes read correctly in bright light
- [ ] QR codes read correctly in dim light
- [ ] QR codes read correctly from different phone brands
- [ ] Wi-Fi connects reliably to the gym's network
- [ ] Backend endpoint validates tokens correctly
- [ ] Backend rejects expired tokens (> 60s old)
- [ ] Backend rejects invalid/forged tokens
- [ ] Relay clicks and solenoid unlocks on approval
- [ ] Door re-locks after reed sensor detects close
- [ ] Exit button works with Wi-Fi disconnected
- [ ] Exit button works with backend server down
- [ ] Red LED + triple beep on denied access
- [ ] Green LED + single beep on granted access
- [ ] System survives 100+ consecutive unlock cycles
- [ ] System survives 24 hours of continuous running without restart
- [ ] GymAttendanceLog entries appear correctly in Gym-OS dashboard

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| ESP32 keeps restarting | Brownout — insufficient power | Check capacitor. Verify 5V output. Use stronger power supply. |
| Relay clicks but solenoid doesn't move | 12V not reaching solenoid | Check fuse. Check relay COM/NO wiring. Verify 12V with multimeter. |
| Camera shows blurry QR codes | Lens not focused for close range | Break glue on lens, twist counter-clockwise to focus closer |
| Wi-Fi won't connect | Wrong credentials or weak signal | Verify SSID/password. Move device closer to router. |
| Door unlocks briefly on ESP32 boot | Active-LOW relay issue | Ensure firmware sets relay pin to LOCKED in first line of setup() |
| QR recognized but server returns 403 | Membership/payment issue | Check GymMember status and MemberBill in database |
| Exit button doesn't work | Wiring or pull-up issue | Verify button wired to correct GPIO and GND. Enable internal pull-up. |
| Door stays unlocked | Reed sensor not detecting close | Check reed sensor alignment on door frame. Verify GPIO reading. |
| ESP32 won't boot at all | GPIO 12 held LOW during boot | Don't connect anything to GPIO 12. Use GPIO 13/14 instead. |
| Solenoid buzzes but doesn't fully open | Power supply too weak | Use 12V adapter rated for at least 2A |

---

## Build Phases Summary

```
Phase 1: DESK PROTOTYPE
├── Buy all components
├── Wire on breadboard with jumper wires
├── Upload test firmware
├── Verify relay, solenoid, camera, sensors
├── Test QR scanning 100+ times
└── Confirm no brownout resets over 24 hours

Phase 2: BACKEND INTEGRATION
├── Create POST /api/door/verify endpoint
├── Add SmartDoorDevice model to Prisma schema
├── Add QR token generation to HAiiL user app
├── Update GymAttendanceLog with "Smart Door QR" method
├── Add live door events to Gym-OS dashboard
└── Test full end-to-end flow

Phase 3: PHYSICAL INSTALLATION
├── Replace jumper wires with permanent wiring
├── Solder and heat-shrink all connections
├── Mount components in enclosure
├── Install enclosure, lock, button, sensor
├── Final real-world testing
└── Deploy to first gym
```

---

## License

This is proprietary hardware design for HAiiL.  
© 2026 HAiiL. All rights reserved.
