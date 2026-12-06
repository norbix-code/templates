/*
  Harbour tug, steered from a phone
  ---------------------------------
  The ESP32 opens its own Wi-Fi access point and serves one small page with
  two sliders: speed (reverse .. stop .. ahead) and rudder. Both N20 motors
  run together through a DRV8833; an SG90 turns the rudder.

  Safety built in:
  - motors are off at boot and the rudder starts centred;
  - soft start: speed ramps by 5 steps every 10 ms (0 to full in ~0.5 s),
    so two motors starting at once do not brown out the 5 V rail;
  - failsafe: if the phone sends nothing for 1 second, the target speed is 0;
  - maximum run time: if the speed has not been changed for 10 minutes,
    the motors stop until you touch the slider again.

  Board:     Arduino Nano ESP32 (ESP32-S3)
  Core:      "esp32" by Espressif Systems, version 3.x
             (Tools > Pin Numbering: "By Arduino pin (default)")
  Libraries: none to install (WiFi and WebServer come with the core)

  Wi-Fi:     access point "harbour-tug", password "change-me-123",
             then open http://192.168.4.1 on the phone.

  Not tested on hardware: check pins and values before you power it.
*/

#include <WiFi.h>
#include <WebServer.h>

// ---- Pins (Arduino pin names on the Nano ESP32) ----
const int PIN_AIN1  = D5;   // DRV8833 AIN1 -> port motor
const int PIN_AIN2  = D6;   // DRV8833 AIN2
const int PIN_BIN1  = D9;   // DRV8833 BIN1 -> starboard motor
const int PIN_BIN2  = D10;  // DRV8833 BIN2
const int PIN_SLEEP = D4;   // DRV8833 nSLEEP: LOW = driver off
const int PIN_RUDDER = D3;  // SG90 signal

// ---- Tuning ----
const int MOTOR_PWM_FREQ = 20000;            // 20 kHz: quiet N20s
const int MAX_DUTY = 180;                    // ~6 V on a full 2S pack (8.4 V): the N20s are 6 V motors
const int RAMP_STEP = 5;                     // per 10 ms loop, as in the log
const unsigned long FAILSAFE_MS = 1000;      // no command for 1 s -> stop
const unsigned long MAX_RUN_MS = 10UL * 60UL * 1000UL;  // 10 min untouched -> stop
const int RUDDER_MIN_US = 1100;              // full port (check the linkage!)
const int RUDDER_MID_US = 1500;
const int RUDDER_MAX_US = 1900;              // full starboard

const char *AP_SSID = "harbour-tug";
const char *AP_PASS = "change-me-123";

WebServer server(80);

int speedFromPhone = 0;          // -255..255 asked by the phone
int current = 0;                 // speed now, ramped
int rudderFromPhone = 0;         // -100..100
unsigned long lastCommand = 0;   // last time the phone sent anything
unsigned long lastSpeedChange = 0;
bool runTimeout = false;

const char PAGE[] PROGMEM = R"HTML(<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Harbour tug</title><style>
body{font-family:sans-serif;margin:24px;text-align:center}
input{width:90%;height:40px}button{font-size:20px;padding:12px 32px;margin-top:20px}
</style></head><body><h2>Harbour tug</h2>
<p>Speed <b id="sv">0</b></p><input id="s" type="range" min="-255" max="255" value="0">
<p>Rudder <b id="rv">0</b></p><input id="r" type="range" min="-100" max="100" value="0">
<br><button onclick="s.value=0;r.value=0">STOP</button>
<p id="st">connecting...</p>
<script>
const s=document.getElementById('s'),r=document.getElementById('r');
function send(){
  document.getElementById('sv').textContent=s.value;
  document.getElementById('rv').textContent=r.value;
  fetch('/set?s='+s.value+'&r='+r.value).then(x=>x.text())
    .then(t=>document.getElementById('st').textContent=t)
    .catch(()=>document.getElementById('st').textContent='no link');
}
setInterval(send,200);  // heartbeat: keeps the failsafe happy
</script></body></html>)HTML";

void setMotor(int pin1, int pin2, int value) {
  value = constrain(value, -MAX_DUTY, MAX_DUTY);
  if (value >= 0) {           // ahead: PWM on IN1, IN2 low
    ledcWrite(pin1, value);
    ledcWrite(pin2, 0);
  } else {                    // astern: PWM on IN2, IN1 low
    ledcWrite(pin1, 0);
    ledcWrite(pin2, -value);
  }
}

void setMotors(int value) {
  setMotor(PIN_AIN1, PIN_AIN2, value);
  setMotor(PIN_BIN1, PIN_BIN2, value);
  digitalWrite(PIN_SLEEP, value == 0 ? LOW : HIGH);  // driver asleep when stopped
}

void setRudder(int percent) {
  percent = constrain(percent, -100, 100);
  int us = percent >= 0
             ? map(percent, 0, 100, RUDDER_MID_US, RUDDER_MAX_US)
             : map(percent, -100, 0, RUDDER_MIN_US, RUDDER_MID_US);
  // 14-bit duty at 50 Hz: one period is 20000 us
  ledcWrite(PIN_RUDDER, (uint32_t)us * 16383UL / 20000UL);
}

void handleRoot() { server.send_P(200, "text/html", PAGE); }

void handleSet() {
  int s = constrain(server.arg("s").toInt(), -255, 255);
  int r = constrain(server.arg("r").toInt(), -100, 100);
  if (s != speedFromPhone) {
    speedFromPhone = s;
    lastSpeedChange = millis();
    runTimeout = false;        // touching the slider clears the run-time stop
  }
  rudderFromPhone = r;
  lastCommand = millis();
  String msg = runTimeout ? "stopped: 10 min run limit, move the slider"
                          : "ok, speed " + String(current);
  server.send(200, "text/plain", msg);
}

void setup() {
  // Motors off before anything else happens.
  pinMode(PIN_SLEEP, OUTPUT);
  digitalWrite(PIN_SLEEP, LOW);
  ledcAttach(PIN_AIN1, MOTOR_PWM_FREQ, 8);
  ledcAttach(PIN_AIN2, MOTOR_PWM_FREQ, 8);
  ledcAttach(PIN_BIN1, MOTOR_PWM_FREQ, 8);
  ledcAttach(PIN_BIN2, MOTOR_PWM_FREQ, 8);
  setMotors(0);

  ledcAttach(PIN_RUDDER, 50, 14);
  setRudder(0);

  Serial.begin(115200);
  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("Tug ready at http://");
  Serial.println(WiFi.softAPIP());

  server.on("/", handleRoot);
  server.on("/set", handleSet);
  server.begin();

  lastCommand = millis() - FAILSAFE_MS;  // start in failsafe until the phone talks
}

void loop() {
  server.handleClient();
  unsigned long now = millis();

  int target = speedFromPhone;
  if (now - lastCommand > FAILSAFE_MS) target = 0;          // lost link
  if (target != 0 && now - lastSpeedChange > MAX_RUN_MS) {  // run limit
    runTimeout = true;
  }
  if (runTimeout) target = 0;

  // Soft start and soft stop: never jump, always ramp.
  if (current < target) current = min(current + RAMP_STEP, target);
  if (current > target) current = max(current - RAMP_STEP, target);
  setMotors(current);

  // Rudder centres when the link is lost.
  setRudder(now - lastCommand > FAILSAFE_MS ? 0 : rudderFromPhone);

  delay(10);
}
