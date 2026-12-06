# Harbour tug: wiring

Arduino Nano ESP32, DRV8833 motor driver, two N20 gear motors, one SG90 rudder
servo, 2S 18650 pack. Pin names are the Arduino names printed on the Nano ESP32.

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| DRV8833 | AIN1 | D5 | Port motor, PWM |
| DRV8833 | AIN2 | D6 | Port motor, PWM |
| DRV8833 | BIN1 | D9 | Starboard motor, PWM |
| DRV8833 | BIN2 | D10 | Starboard motor, PWM |
| DRV8833 | SLP (nSLEEP) | D4 | LOW = driver off; the sketch keeps it LOW at boot |
| DRV8833 | GND | GND | Logic ground, joined to the board |
| DRV8833 | VM / VMOTOR | Battery + after the fuse | Own wire from the battery, not through the board |
| DRV8833 | GND (power) | Battery − | Own wire from the battery |
| DRV8833 | AOUT1 / AOUT2 | – | Port N20 motor. Swap the two wires if it runs backwards |
| DRV8833 | BOUT1 / BOUT2 | – | Starboard N20 motor. Swap the two wires if it runs backwards |
| SG90 servo | Signal (orange) | D3 | Rudder |
| SG90 servo | + (red) | Buck 5 V out | Not from the board's 3.3 V pin |
| SG90 servo | − (brown) | Buck GND | |
| Buck converter | IN+ | Battery + after the fuse | Second, separate wire from the battery |
| Buck converter | IN− | Battery − | |
| Buck converter | OUT+ (5 V) | VBUS (5 V pin) | Set to 5.0 V with a meter before you connect the board |
| Buck converter | OUT− | GND | |
| 470 µF / 16 V capacitor | + / − | VBUS / GND | Right at the board, mind the polarity |

## Power

- 2 × 18650 in series (7.4 V nominal, 8.4 V full) with a 2S protection board.
- A 3 A fuse right after the battery plus, then split into two separate pairs
  of wires: one to the DRV8833 motor input, one to the buck converter. Motor
  current never runs through the board's ground.
- The buck converter (7.4 V to 5 V, 2 A) feeds the board and the servo.
- The 470 µF capacitor across 5 V at the board stops the brown-out when both
  motors start.
- Do not plug in USB while the battery is connected (two 5 V sources on VBUS).

## Before you power it

1. Measure the buck output with no load: it must read 5.0 V before the board goes on.
2. Check the capacitor polarity and that the fuse is in the battery plus wire.
3. First power-up on the bench with the propellers off: the motors must stay
   still until the phone page is open, and stop within about a second when you
   close the page.
4. Do a bathtub leak test with the battery unplugged or out of the hull.
5. Never charge the cells inside the hull. Take them out and use a proper Li-ion charger.
