# Balcony tomato watering station: wiring

Board: Raspberry Pi Pico 2 WH. Three capacitive soil sensors (one per pair of
pots, two from the 5-pack stay spare), a 1-channel relay module, a 12 V
pilot-operated solenoid valve, a float switch and a reset button.

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| Soil sensor 1 (pots 1+2) | AOUT | GP26 (ADC0) | short cable, away from the valve wire |
| Soil sensor 1 | VCC | 3V3(OUT) | 3.3 V keeps the output inside the ADC range |
| Soil sensor 1 | GND | AGND | |
| Soil sensor 2 (pots 3+4) | AOUT | GP27 (ADC1) | |
| Soil sensor 2 | VCC / GND | 3V3(OUT) / AGND | |
| Soil sensor 3 (pots 5+6) | AOUT | GP28 (ADC2) | |
| Soil sensor 3 | VCC / GND | 3V3(OUT) / AGND | |
| Relay module | IN | GP15 | 3.3 V works only because this module has an optocoupler |
| Relay module | VCC | 5 V from buck converter | coil side wants 5 V |
| Relay module | GND | GND | |
| Relay contacts | COM | +12 V from adapter | |
| Relay contacts | NO | valve + | normally open: no power = valve closed |
| Solenoid valve | - | 12 V adapter GND | |
| 1N4007 diode | cathode (band) / anode | valve + / valve - | across the coil, catches the switch-off spike |
| Float switch | lead 1 | GP14 | internal pull-up; closes to GND when the saucer is full |
| Float switch | lead 2 | GND | |
| Reset button | leg 1 | GP13 | internal pull-up; press to clear a lock |
| Reset button | leg 2 | GND | |

## Power

- Closed 12 V / 1 A plug-in adapter, in an RCD-protected socket. No mains wire goes into the box.
- 12 V goes to the relay COM (valve) and to a small buck converter set to 5 V.
- Buck 5 V goes to the Pico **VSYS** and to the relay module VCC. All grounds are joined.
- Box: IP65 junction box with cable glands, mounted on the wall high above the pots.
- The valve needs tap pressure (balcony tap with a pressure reducer); gravity from a rain barrel will not open it.

## Before you power it

1. Set the buck converter to 5 V with a multimeter **before** connecting the Pico.
2. Check the diode direction: the band goes to valve +.
3. Check the relay uses NO, not NC, and set `RELAY_ACTIVE_HIGH` to match your module. **Test with the valve unplugged first:** after power-on the relay must stay silent and click only when a pot is dry. If it clicks on at boot, the setting is wrong.
4. Seal the cut edges of the sensor boards (nail varnish) and test the drip manifold in the sink first.
5. Tune `DRY_LIMIT` per pot with the sensors in damp soil, and test the float switch by lifting it by hand.
