/*
  Four-servo desk robot arm
  -------------------------
  Four servos on a PCA9685 board, moved from four sliders on a laptop.
  The ESP32 opens its own Wi-Fi access point and serves the slider page.
  Every servo moves one degree every 15 ms towards its target, so the motion
  is smooth, current peaks stay small and nothing slams into the end stops.

    channel 0  base      MG996R
    channel 1  shoulder  MG996R
    channel 2  wrist     SG90
    channel 3  gripper   SG90

  Safety built in:
  - each joint has its own angle limits; targets outside them are clipped;
  - lost link (no slider message for 3 s): every joint stops where it is;
  - idle for 5 minutes: the arm moves slowly to its rest pose and then the
    PCA9685 outputs are switched off, so the servos stop pulling current.

  Status: the arm is still being built. Teach-and-replay is NOT done yet,
  see the TODO near the end of this file.

  Board:     Arduino Nano ESP32 (an Arduino UNO R4 Minima also works,
             without the Wi-Fi page)
  Core:      "esp32" by Espressif Systems, version 3.x
  Libraries: "Adafruit PWM Servo Driver Library" by Adafruit
             (it also installs "Adafruit BusIO" by Adafruit)

  Wi-Fi:     access point "desk-robot-arm", password "change-me-123",
             then open http://192.168.4.1 on the laptop.

  Not tested on hardware: check pins and values before you power it.
*/

#include <Wire.h>
#include <WiFi.h>
#include <WebServer.h>
#include <Adafruit_PWMServoDriver.h>

const char *AP_SSID = "desk-robot-arm";
const char *AP_PASS = "change-me-123";

const int JOINTS = 4;
const char *NAMES[JOINTS] = {"Base", "Shoulder", "Wrist", "Gripper"};

// Pulse counts out of 4096 at 50 Hz, the same values as in the build log.
const int PULSE_MIN = 110;   // 0 degrees
const int PULSE_MAX = 490;   // 180 degrees

// Per-joint limits in degrees. Find yours by moving slowly and stopping
// a few degrees before anything touches.
const int LIMIT_LO[JOINTS] = {10, 35, 20, 40};
const int LIMIT_HI[JOINTS] = {170, 150, 160, 110};
const int REST[JOINTS]     = {90, 120, 90, 90};  // shoulder back over the counterweight

const unsigned long STEP_MS = 15;                    // one degree per 15 ms
const unsigned long LINK_TIMEOUT_MS = 3000;
const unsigned long IDLE_MS = 5UL * 60UL * 1000UL;   // 5 minutes

Adafruit_PWMServoDriver pca;   // default I2C address 0x40
WebServer server(80);

int pos[JOINTS]    = {90, 90, 90, 90};
int target[JOINTS] = {90, 90, 90, 90};
bool released = false;
unsigned long lastStep = 0;
unsigned long lastCommand = 0;

const char PAGE[] PROGMEM = R"HTML(<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Desk robot arm</title><style>
body{font-family:sans-serif;margin:24px;max-width:520px}
input{width:100%}label{display:block;margin-top:16px}
</style></head><body><h2>Desk robot arm</h2><div id="j"></div>
<button onclick="rest()">Rest pose</button><p id="st"></p>
<script>
const names=['Base','Shoulder','Wrist','Gripper'];let v=[90,90,90,90];
const j=document.getElementById('j');
names.forEach((n,i)=>{j.innerHTML+='<label>'+n+' <b id="v'+i+'">90</b>'+
 '<input type="range" min="0" max="180" value="90" oninput="v['+i+']=+this.value;'+
 'document.getElementById(\'v'+i+'\').textContent=this.value"></label>';});
function send(){fetch('/set?a='+v.join(',')).then(r=>r.text())
 .then(t=>document.getElementById('st').textContent=t)
 .catch(()=>document.getElementById('st').textContent='no link');}
function rest(){fetch('/rest');}
setInterval(send,250);
</script></body></html>)HTML";

int angleToPulse(int angle) {
  return map(angle, 0, 180, PULSE_MIN, PULSE_MAX);
}

void writeJoint(int ch) {
  pca.setPWM(ch, 0, angleToPulse(pos[ch]));
}

void releaseAll() {
  for (int ch = 0; ch < JOINTS; ch++) pca.setPWM(ch, 0, 4096);  // full off
  released = true;
  Serial.println("Idle: servos released");
}

void setTarget(int ch, int angle) {
  target[ch] = constrain(angle, LIMIT_LO[ch], LIMIT_HI[ch]);
}

void handleRoot() { server.send_P(200, "text/html", PAGE); }

void handleSet() {
  // a=base,shoulder,wrist,gripper
  String a = server.arg("a");
  int ch = 0, start = 0;
  while (ch < JOINTS && start <= (int)a.length()) {
    int comma = a.indexOf(',', start);
    if (comma < 0) comma = a.length();
    if (comma > start) setTarget(ch, a.substring(start, comma).toInt());
    ch++;
    start = comma + 1;
  }
  lastCommand = millis();
  if (released) {                 // wake up: re-send positions before moving
    for (int i = 0; i < JOINTS; i++) writeJoint(i);
    released = false;
  }
  String msg;
  for (int i = 0; i < JOINTS; i++) msg += String(NAMES[i]) + " " + pos[i] + "  ";
  server.send(200, "text/plain", msg);
}

void handleRest() {
  for (int ch = 0; ch < JOINTS; ch++) setTarget(ch, REST[ch]);
  lastCommand = millis();
  server.send(200, "text/plain", "going to rest");
}

void setup() {
  Serial.begin(115200);
  Wire.begin();                  // Nano ESP32: SDA = A4, SCL = A5
  pca.begin();
  pca.setOscillatorFrequency(27000000);
  pca.setPWMFreq(50);
  delay(10);

  // On boot we do not know where the joints are. Start at the rest pose,
  // one joint at a time, so the 6 V supply never sees four servos jump at once.
  for (int ch = 0; ch < JOINTS; ch++) {
    pos[ch] = target[ch] = REST[ch];
    writeJoint(ch);
    delay(400);
  }

  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Arm ready at http://");
  Serial.println(WiFi.softAPIP());
  server.on("/", handleRoot);
  server.on("/set", handleSet);
  server.on("/rest", handleRest);
  server.begin();
  lastCommand = millis();
}

void loop() {
  server.handleClient();
  unsigned long now = millis();

  // Lost link: hold every joint where it is now.
  if (now - lastCommand > LINK_TIMEOUT_MS && now - lastCommand < IDLE_MS) {
    for (int ch = 0; ch < JOINTS; ch++) target[ch] = pos[ch];
  }

  // Long idle: go to rest slowly, then switch the outputs off.
  if (!released && now - lastCommand >= IDLE_MS) {
    bool atRest = true;
    for (int ch = 0; ch < JOINTS; ch++) {
      target[ch] = REST[ch];
      if (pos[ch] != REST[ch]) atRest = false;
    }
    if (atRest) releaseAll();
  }

  // One degree per joint every 15 ms: smooth and gentle on the supply.
  if (!released && now - lastStep >= STEP_MS) {
    lastStep = now;
    for (int ch = 0; ch < JOINTS; ch++) {
      if (pos[ch] != target[ch]) {
        pos[ch] += (target[ch] > pos[ch]) ? 1 : -1;
        writeJoint(ch);
      }
    }
  }

  // TODO (next step, not built yet): teach-and-replay.
  // A small printed copy of the arm with a 10 kOhm potentiometer in each joint
  // (wipers on A0..A3, see pins.md). Plan:
  //   - read the four pots ten times a second (every 100 ms) and map each
  //     reading to the joint's LIMIT_LO..LIMIT_HI range;
  //   - while recording, store the four angles in a buffer;
  //   - a button saves up to five moves (store them in flash with Preferences);
  //   - replay feeds the stored angles into target[] at the same 10 Hz,
  //     so the one-degree-per-15-ms stepping above still applies.
}
