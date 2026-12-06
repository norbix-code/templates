# Two LED dice for game night: assembly and part-placement checklist

This build has no programmable board, so there is no firmware to download.
Each LED dice kit comes with its chip already made for the job: you solder the
parts, press the button, and it rolls. Use this sheet next to the kit's own
paper. Part names on your board (R1, IC1, D1...) can differ from the ones
below: the silkscreen and the kit sheet win.

Build it twice, once per kit.

| Part | Pin on part | Board pin | Note |
|------|-------------|-----------|------|
| Resistors (all) | either leg | R pads, as printed | lowest parts, solder first; no polarity |
| Chip socket | notch end | IC1 outline, notch matches the drawing | socket first, chip last; no heat on the chip |
| Chip | pin 1 (dot or notch) | socket pin 1 | push in after all soldering is done and checked |
| LED top left | long leg (+, anode) | D1, round pad / "+" | short leg and flat side to the square pad or flat mark |
| LED top right | long leg (+) | D2, "+" | check twice before soldering |
| LED middle left | long leg (+) | D3, "+" | |
| LED centre | long leg (+) | D4, "+" | the one that blinked on the first die: check its joints |
| LED middle right | long leg (+) | D5, "+" | |
| LED bottom left | long leg (+) | D6, "+" | |
| LED bottom right | long leg (+) | D7, "+" | |
| Push button | 4 legs | SW1 | fits only one way round; press flat before soldering |
| Battery holder or clip | red (+) | "+" / VCC pad | battery type as on the kit sheet |
| Battery holder or clip | black (-) | "-" / GND pad | |

## Power

- Batteries only, type and voltage as listed on the kit sheet.
- The dice switch off by themselves after a roll, so there is no power switch.
- The battery sits in the printed base pocket, under the board.

## Soldering order

1. Resistors, then the chip socket (lowest parts first, so the board lies flat).
2. LEDs: long leg to "+". Check every LED twice, then solder one leg, check it sits flat, solder the other.
3. Push button, then the battery wires.
4. Look at every joint under good light and a magnifier. Shiny small volcano = good. Dull round ball = cold joint: reheat pad and leg together for 2 to 3 s with a little flux and fresh solder.
5. Too much solder on a joint: remove it with desoldering wick first, then redo it.
6. Insert the chip, add batteries, roll 50 times and write down the results. All six faces must appear.

## Before you power it

1. Every LED has its long leg in the "+" hole.
2. The chip is in the socket the right way round (pin 1 at the notch).
3. No solder bridges between neighbouring pads, especially at the chip socket.
4. Battery polarity matches the "+" and "-" marks on the board.
5. Printed lid has about 0.3 mm clearance; hold it with a small drop of glue, not force.
