# Four-servo desk robot arm: wiring

Arduino Nano ESP32, Adafruit PCA9685 16-channel servo board, two MG996R and
two SG90 servos. The board only needs two I2C wires; the servos get their own
6 V supply.

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| PCA9685 | VCC | 3V3 | Logic power for the PCA9685 chip only |
| PCA9685 | GND | GND | Joins the board ground and the servo ground |
| PCA9685 | SDA | A4 (SDA) | I2C data |
| PCA9685 | SCL | A5 (SCL) | I2C clock |
| PCA9685 | OE | – | Leave open (outputs enabled) |
| PCA9685 | V+ terminal (+) | 6 V supply + | Servo power, never from the board's USB |
| PCA9685 | V+ terminal (−) | 6 V supply − | |
| MG996R base | 3-pin plug | PCA9685 channel 0 | Brown/black to GND row |
| MG996R shoulder | 3-pin plug | PCA9685 channel 1 | Brown/black to GND row |
| SG90 wrist | 3-pin plug | PCA9685 channel 2 | Brown to GND row |
| SG90 gripper | 3-pin plug | PCA9685 channel 3 | Brown to GND row |
| 1000 µF / 16 V capacitor | + / − | PCA9685 V+ terminal | Across the servo supply, mind the polarity |
| Nano ESP32 | USB-C | Laptop or USB charger | Powers the board only |

Planned, not wired yet (teach-and-replay copy of the arm):

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| 10 kΩ pot, base | wiper / ends | A0 / 3V3, GND | Ends to 3V3 and GND, never to 5 V |
| 10 kΩ pot, shoulder | wiper / ends | A1 / 3V3, GND | |
| 10 kΩ pot, wrist | wiper / ends | A2 / 3V3, GND | |
| 10 kΩ pot, gripper | wiper / ends | A3 / 3V3, GND | |
| Save button | one leg / other leg | D2 / GND | Use INPUT_PULLUP |

## Power

- Servos: a 6 V, 5 A supply through a DC jack to screw terminal adapter into the
  PCA9685's V+ terminal, with the 1000 µF capacitor across it. One MG996R can
  draw more than 2 A when it starts or stalls.
- Board: USB only. The board's ground and the servo supply ground are joined
  through the PCA9685 GND.
- Never power the servos from the board's 5 V/VBUS pin or from a USB power bank.

## Before you power it

1. Check the polarity of the 6 V supply and the capacitor with a meter before
   you plug in a servo.
2. Plug in the servos with the horns off the first time, so they can go to the
   rest pose without hitting anything; then fit the horns at 90 degrees.
3. Set the joint limits in the sketch (`LIMIT_LO`, `LIMIT_HI`) by moving one
   slider slowly and stopping a few degrees before anything touches.
4. Keep hands out of the arm's reach while it is powered; the shoulder is strong.
