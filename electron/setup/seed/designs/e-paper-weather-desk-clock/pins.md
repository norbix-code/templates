# E-paper weather desk clock: wiring

Board: ESP32-C6 DevKitC-1 (N8). The e-paper module uses SPI, the BME280 uses
I2C. No wire goes to a boot strapping pin (GPIO 4, 5, 8, 9, 15): in the first
build BUSY sat on one of them and the board failed to start about one time in five.

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| 1.54" e-paper module | VCC | 3V3 | 3.3 V only |
| 1.54" e-paper module | GND | GND | |
| 1.54" e-paper module | DIN | GPIO 19 | SPI MOSI |
| 1.54" e-paper module | CLK | GPIO 21 | SPI clock |
| 1.54" e-paper module | CS | GPIO 18 | chip select |
| 1.54" e-paper module | DC | GPIO 20 | data / command |
| 1.54" e-paper module | RST | GPIO 2 | reset |
| 1.54" e-paper module | BUSY | GPIO 3 | not a strapping pin, keep it that way |
| BME280 breakout | VIN | 3V3 | |
| BME280 breakout | GND | GND | |
| BME280 breakout | SDA (SDI) | GPIO 23 | I2C data |
| BME280 breakout | SCL (SCK) | GPIO 22 | I2C clock |
| BME280 breakout | SDO | not connected | leaves the address at 0x77, as the sketch expects |
| 4 x AA holder (option) | red (+) | 5V | only when USB is unplugged |
| 4 x AA holder (option) | black (-) | GND | |

## Power

- Everyday power: a 5 V USB-C phone charger into the board's USB port.
- Battery option: 4 x AA alkaline in the holder, to the 5V and GND pins. The
  board's own regulator makes 3.3 V for the screen and sensor. Expect about
  6 to 8 weeks, not months: the dev board draws around 1 mA in deep sleep.
  Removing the board's power LED helps a little.
- Never connect USB and the battery holder at the same time.

## Mounting

- BME280 on the side wall of the back cover, behind the vent slots, away from
  the ESP32 (inside a closed case the board's warmth adds about 2 °C).
- Back cover held with M3 screws in brass heat-set inserts (pressed in at about
  220 °C, stop when flush).

## Before you power it

1. Check VCC of the screen and VIN of the BME280 go to 3V3, not 5V.
2. Check BUSY, CS and DC are on GPIO 3, 18 and 20, not on GPIO 8, 9 or 15.
3. Put your Wi-Fi name and password and your time zone into the sketch.
4. Fresh AA cells give about 6.4 V: check that your board's regulator accepts that on the 5V pin before you use the holder.
5. First power-up does a full refresh with a black-white flash: that is normal.
