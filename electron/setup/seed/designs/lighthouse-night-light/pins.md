# Lighthouse night light: wiring

Arduino Nano Every, 12 LEDs cut from a WS2812B strip, one 330 Ω resistor.
Three short wires from the board to the ring.

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| WS2812B ring (12 LEDs) | DIN (data in) | D6 through a 330 Ω resistor | Resistor close to the first LED; follow the arrows on the strip |
| WS2812B ring | +5V | 5V | Short, thick-ish wire |
| WS2812B ring | GND | GND | |
| Nano Every | USB | USB phone charger, 5 V, at least 1 A | The only power source |

## Power

- 5 V from a USB phone charger into the Nano Every's USB port. The strip takes
  its 5 V from the board's 5V pin.
- The sketch caps brightness at 60 of 255 and lights at most three LEDs, so the
  current stays well under 100 mA. Do not raise the cap for a bedside light.
- No batteries in a child's room. The charger stays behind the bed, out of reach,
  and a printed clip holds the cable so it cannot be pulled out of the board.

## Before you power it

1. Check that the data wire goes to DIN (the arrow points away from it), not DOUT.
2. Check 5V and GND on the strip pads with a meter for a short before plugging in.
3. Upload the sketch with the ring connected. If the beam is green instead of
   warm white, the colour order is wrong: try `NEO_RGB` instead of `NEO_GRB`.
4. Leave it running for an hour on the desk and touch the lantern: it must stay cool.
