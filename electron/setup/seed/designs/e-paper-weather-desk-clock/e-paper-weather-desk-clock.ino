/*
  E-paper weather desk clock

  What it does:
    Wakes from deep sleep once a minute, reads room temperature and humidity
    from a BME280, and draws the time in large digits on a 1.54" e-paper
    screen. Below the time it shows temperature, humidity and a "DRY" mark
    when humidity is under 35 %. Wi-Fi is used only to sync the clock over
    NTP: on the first boot and then every 360 wakes (about every 6 hours).
    Between syncs the chip keeps time itself in deep sleep.
    Every 30th wake the screen does a full refresh (black-white flash) to
    clear ghosting; all other wakes use a fast partial refresh. No blinking
    colon, to keep ghosting low.

  Board:     ESP32-C6 DevKitC-1 (N8), ESP32 Arduino core 3.x
  Screen:    1.54" e-paper module, 200 x 200, SSD1681 controller (SPI)
  Sensor:    BME280 breakout on I2C, address 0x77

  Libraries (Arduino Library Manager):
    - GxEPD2 by Jean-Marc Zingg
    - Adafruit GFX Library by Adafruit (installed with GxEPD2)
    - Adafruit BME280 Library by Adafruit
    - Adafruit Unified Sensor by Adafruit (installed with the BME280 library)

  Not tested on hardware: check pins and values before you power it.
*/

#include <WiFi.h>
#include <Wire.h>
#include <SPI.h>
#include <time.h>
#include <sys/time.h>
#include <esp_sleep.h>
#include <Adafruit_BME280.h>
#include <GxEPD2_BW.h>
#include <Fonts/FreeSansBold24pt7b.h>
#include <Fonts/FreeSans12pt7b.h>
#include <Fonts/FreeSansBold9pt7b.h>

// ---- Wi-Fi and time (placeholders, put your own values here) ----
const char *WIFI_SSID = "YOUR_WIFI";
const char *WIFI_PASS = "YOUR_PASSWORD";
const char *NTP_HOST  = "pool.ntp.org";
const char *TIME_ZONE = "JST-9";          // POSIX TZ string, Osaka

// ---- Pins (ESP32-C6 DevKitC-1). None of them is a boot strapping pin. ----
const int PIN_EPD_SCK  = 21;
const int PIN_EPD_DIN  = 19;              // MOSI
const int PIN_EPD_CS   = 18;
const int PIN_EPD_DC   = 20;
const int PIN_EPD_RST  = 2;
const int PIN_EPD_BUSY = 3;               // first build had BUSY on a strapping pin: 1 boot in 5 failed
const int PIN_I2C_SDA  = 23;
const int PIN_I2C_SCL  = 22;

// ---- Behaviour ----
const uint8_t  BME_ADDR          = 0x77;
const float    DRY_LIMIT_PCT     = 35.0;
const uint32_t NTP_EVERY_WAKES   = 360;   // 360 x 1 min = 6 h
const uint32_t FULL_EVERY_WAKES  = 30;    // full refresh every 30 min
const uint32_t WIFI_TIMEOUT_MS   = 10000;

GxEPD2_BW<GxEPD2_154_D67, GxEPD2_154_D67::HEIGHT> display(
  GxEPD2_154_D67(PIN_EPD_CS, PIN_EPD_DC, PIN_EPD_RST, PIN_EPD_BUSY));
Adafruit_BME280 bme;

// Kept in RTC memory, survives deep sleep (not a power cut)
RTC_DATA_ATTR uint32_t wakeCount = 0;
RTC_DATA_ATTR bool     timeValid = false;

bool syncNtp() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_TIMEOUT_MS) {
    delay(100);
  }
  bool ok = false;
  if (WiFi.status() == WL_CONNECTED) {
    configTzTime(TIME_ZONE, NTP_HOST);
    struct tm t;
    ok = getLocalTime(&t, 5000);          // waits up to 5 s for the answer
  }
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  return ok;
}

void centerText(const char *txt, int16_t y) {
  int16_t x1, y1;
  uint16_t w, h;
  display.getTextBounds(txt, 0, y, &x1, &y1, &w, &h);
  display.setCursor((display.width() - w) / 2 - x1, y);
  display.print(txt);
}

void drawClock(float tempC, float hum, bool sensorOk, bool fullRefresh) {
  char timeTxt[8] = "--:--";
  struct tm now;
  if (timeValid && getLocalTime(&now, 10)) {
    strftime(timeTxt, sizeof(timeTxt), "%H:%M", &now);  // fixed colon, no blinking
  }

  if (fullRefresh) display.setFullWindow();
  else display.setPartialWindow(0, 0, display.width(), display.height());

  display.firstPage();
  do {
    display.fillScreen(GxEPD_WHITE);
    display.setTextColor(GxEPD_BLACK);

    display.setFont(&FreeSansBold24pt7b);
    centerText(timeTxt, 90);

    display.drawFastHLine(10, 115, display.width() - 20, GxEPD_BLACK);

    display.setFont(&FreeSans12pt7b);
    if (sensorOk) {
      char line[24];
      snprintf(line, sizeof(line), "%.1f C   %.0f %%", tempC, hum);
      centerText(line, 150);
    } else {
      centerText("sensor?", 150);
    }

    if (sensorOk && hum < DRY_LIMIT_PCT) {
      display.setFont(&FreeSansBold9pt7b);
      display.fillRoundRect(70, 165, 60, 24, 4, GxEPD_BLACK);
      display.setTextColor(GxEPD_WHITE);
      centerText("DRY", 183);
      display.setTextColor(GxEPD_BLACK);
    }
  } while (display.nextPage());

  display.powerOff();                     // keep controller RAM so the next partial refresh works
}

void goToSleep() {
  // Wake at the start of the next minute, so the digits change on time
  uint64_t sleepS = 60;
  struct tm now;
  if (timeValid && getLocalTime(&now, 10)) sleepS = 60 - now.tm_sec;
  if (sleepS < 5) sleepS += 60;           // just past :55, skip to the minute after
  esp_sleep_enable_timer_wakeup(sleepS * 1000000ULL);
  esp_deep_sleep_start();
}

void setup() {
  wakeCount++;
  bool firstBoot = (esp_sleep_get_wakeup_cause() != ESP_SLEEP_WAKEUP_TIMER);
  if (firstBoot) {
    wakeCount = 1;
    timeValid = false;
  }

  // Sensor first: the reading is done before Wi-Fi warms the board
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
  bool sensorOk = bme.begin(BME_ADDR, &Wire);
  float t = NAN, h = NAN;
  if (sensorOk) {
    bme.setSampling(Adafruit_BME280::MODE_FORCED,
                    Adafruit_BME280::SAMPLING_X1, Adafruit_BME280::SAMPLING_NONE,
                    Adafruit_BME280::SAMPLING_X1, Adafruit_BME280::FILTER_OFF);
    bme.takeForcedMeasurement();
    t = bme.readTemperature();
    h = bme.readHumidity();
    sensorOk = !isnan(t) && !isnan(h);
  }

  // Wi-Fi only on first boot, every 6 h, or while the time is still unknown
  if (firstBoot || !timeValid || wakeCount % NTP_EVERY_WAKES == 0) {
    if (syncNtp()) timeValid = true;
  } else {
    setenv("TZ", TIME_ZONE, 1);           // the TZ setting is lost in deep sleep
    tzset();
  }

  SPI.begin(PIN_EPD_SCK, -1, PIN_EPD_DIN, PIN_EPD_CS);
  // initial = true only after power-up: the controller RAM is empty then
  display.init(0, firstBoot, 2, false);
  display.setRotation(0);

  bool fullRefresh = firstBoot || (wakeCount % FULL_EVERY_WAKES == 0);
  drawClock(t, h, sensorOk, fullRefresh);

  goToSleep();
}

void loop() {}  // never runs: every wake starts again in setup()
