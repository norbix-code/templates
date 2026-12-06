/*
  Lighthouse night light
  ----------------------
  A ring of 12 WS2812 LEDs inside a printed lighthouse. One bright warm-white
  LED with two dim neighbours goes round once about every four seconds, like
  a real lighthouse beam. The beam glides smoothly from one LED to the next
  instead of jumping, and the light fades in gently when it is switched on.

  Brightness is capped in software at 60 (out of 255). Twelve LEDs at full
  white can draw over 0.7 A and warm up the PLA; at 60 the lantern stays cool
  and the current stays well inside what a USB charger and the board can give.

  Board:     Arduino Nano Every (ATmega4809, 5 V)
  Core:      "Arduino megaAVR Boards" by Arduino
  Libraries: "Adafruit NeoPixel" by Adafruit

  Power: a USB phone charger (5 V, at least 1 A) into the board's USB port.

  Not tested on hardware: check pins and values before you power it.
*/

#include <Adafruit_NeoPixel.h>

const int LED_PIN = 6;            // data, through the 330 ohm resistor
const int LED_COUNT = 12;
const uint8_t MAX_BRIGHTNESS = 60;   // do not raise this for a bedside light

// Warm white, as in the log. The strip is GRB, so NEO_GRB below.
const uint8_t BEAM_R = 255, BEAM_G = 200, BEAM_B = 120;
const uint8_t SIDE_R = 40, SIDE_G = 30, SIDE_B = 15;   // the two dim neighbours

const unsigned long STEP_MS = 330;          // time per LED: 12 x 330 ms = ~4 s
const unsigned long FRAME_MS = 20;          // 50 frames a second
const unsigned long FADE_IN_MS = 3000;      // soft start when switched on

Adafruit_NeoPixel ring(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);

unsigned long startedAt = 0;
unsigned long lastFrame = 0;

// Weight of one LED for a beam centred at "pos" (0..LED_COUNT, fractional).
// 1.0 at the centre, falling to 0 one LED away, wrapping round the ring.
float weight(int led, float pos) {
  float d = fabs(led - pos);
  if (d > LED_COUNT / 2.0) d = LED_COUNT - d;   // shortest way round
  return d < 1.0 ? 1.0 - d : 0.0;
}

uint8_t mix(uint8_t dim, uint8_t bright, float w) {
  return (uint8_t)(dim + (bright - dim) * w + 0.5);
}

void drawBeam(float pos) {
  for (int i = 0; i < LED_COUNT; i++) {
    float w = weight(i, pos);
    // Neighbours one LED away get the dim side colour, the rest stay dark.
    float d = fabs(i - pos);
    if (d > LED_COUNT / 2.0) d = LED_COUNT - d;
    if (d < 2.0) {
      float sideW = d < 1.0 ? 1.0 : 2.0 - d;   // fade the side glow out
      uint8_t r = mix(SIDE_R * sideW, BEAM_R, w);
      uint8_t g = mix(SIDE_G * sideW, BEAM_G, w);
      uint8_t b = mix(SIDE_B * sideW, BEAM_B, w);
      ring.setPixelColor(i, r, g, b);
    } else {
      ring.setPixelColor(i, 0, 0, 0);
    }
  }
}

void setup() {
  ring.begin();
  ring.setBrightness(0);   // start dark, fade in below
  ring.clear();
  ring.show();
  startedAt = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastFrame < FRAME_MS) return;
  lastFrame = now;

  // Soft fade-in over the first three seconds, then hold the cap.
  unsigned long up = now - startedAt;
  uint8_t level = up >= FADE_IN_MS ? MAX_BRIGHTNESS
                                   : (uint8_t)((unsigned long)MAX_BRIGHTNESS * up / FADE_IN_MS);
  ring.setBrightness(level);

  // Where the beam is now, as a fraction of the ring.
  unsigned long period = STEP_MS * LED_COUNT;
  float pos = (float)(now % period) / STEP_MS;   // 0.0 .. 11.99

  drawBeam(pos);
  ring.show();
}
