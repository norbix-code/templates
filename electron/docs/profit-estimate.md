# Electron: rough profit estimate

From the market prices of 2026-12-05 (`setup/seed/market-prices.json`) and the prices `npm run prices` set. Made by `npm run profit` (`setup/profit.mjs`); change the assumptions there and run it again. **A rough estimate to picture the business, not a forecast.**

## Assumptions

- Prices include 21% VAT; AliExpress prices to Lithuania include VAT too (IOSS), so the profit below is **without VAT**: (price − cost) / 1.21.
- China cost = the cheapest AliExpress listing of the same item + its shipping, spread over its pack, + €0.40 handling per unit. Most are search-result "from" prices; the real option can cost more.
- **Original branded boards** (Arduino, Raspberry Pi, micro:bit, Adafruit, SparkFun…) are not sold as originals on AliExpress (Raspberry Pi resellers there even ask more than Lithuanian retail). Their buying price is **assumed** at Lithuanian retail − 15%, until a real distributor price list is in. These rows are marked *assumed*.
- Payments 1.5% + €0.25 per order; a parcel really costs the shop €2.60 (the customer pays €2.99 below €75); fixed costs €600 a month.

## A month, roughly

### Whole catalogue (originals at the assumed price)

An average order: 3 items at €54.15 = **€162.44**, average gross margin **15%**.

| Orders a month | Sales (incl. VAT) | Gross profit (excl. VAT) | Payment fees | Parcels (shop pays − / keeps +) | Fixed costs | **Profit** |
|---:|---:|---:|---:|---:|---:|---:|
| 50 | €8122.23 | €984.83 | −€134.33 | −€130.00 | −€600.00 | **€120.50** |
| 150 | €24366.70 | €2954.49 | −€403.00 | −€390.00 | −€600.00 | **€1561.49** |
| 400 | €64977.87 | €7878.64 | −€1074.67 | −€1040.00 | −€600.00 | **€5163.98** |

### China-sourced parts only

An average order: 3 items at €13.90 = **€41.70**, average gross margin **41%**.

| Orders a month | Sales (incl. VAT) | Gross profit (excl. VAT) | Payment fees | Parcels (shop pays − / keeps +) | Fixed costs | **Profit** |
|---:|---:|---:|---:|---:|---:|---:|
| 50 | €2085.00 | €700.44 | −€43.77 | +€19.50 | −€600.00 | **€76.17** |
| 150 | €6255.00 | €2101.33 | −€131.32 | +€58.50 | −€600.00 | **€1428.51** |
| 400 | €16680.00 | €5603.55 | −€350.20 | +€156.00 | −€600.00 | **€4809.35** |

141 of 157 items have a cost; 58 of them a real China cost. **What it says:** branded boards bring sales but little profit (about 13%, and the buying price is a guess); the cheap generic parts from China earn 30–70% and pay for the shop. Push kits, sensors, motors and multi-packs.

## Per product: China cost, cheapest Lithuanian shop, our price

Sorted by what one sale earns. "China" is the cheapest AliExpress listing; ⚠ = not a confirmed original (a clone or an unverified reseller): never sold here as the original.

| Product | China € | Cheapest LT € | Our price € | Our cost € | Earn / sale € (excl. VAT) | Margin |
|---|---:|---:|---:|---:|---:|---:|
| Bambu Lab P1S · Combo with AMS | 1827.39 ⚠ | 569.99 (varle.lt) | 557.90 | 484.49 *assumed* | 60.67 | 13% |
| Bambu Lab A1 · Combo with AMS lite | 915.39 ⚠ | 445.00 (anodas.lt) | 435.90 | 378.25 *assumed* | 47.64 | 13% |
| Raspberry Pi 5 · 16 GB | 470.09 ⚠ | 419.30 (anodas.lt) | 410.90 | 356.41 *assumed* | 45.03 | 13% |
| Bambu Lab P1S · Printer | – | 420.89 (varle.lt) | 411.90 | 357.76 *assumed* | 44.74 | 13% |
| ELEGOO Centauri Carbon · Printer | – | 419.00 (veno.lt) | 409.90 | 356.15 *assumed* | 44.42 | 13% |
| Bambu Lab A1 mini · Combo with AMS lite | 856.39 ⚠ | 359.00 (tusyno.lt) | 350.90 | 305.15 *assumed* | 37.81 | 13% |
| Creality K1C · Printer | 830.09 ⚠ | 338.53 (printera.lt) | 330.90 | 287.75 *assumed* | 35.66 | 13% |
| Bambu Lab A1 · Printer | 807.09 ⚠ | 288.09 (varle.lt) | 281.90 | 244.88 *assumed* | 30.60 | 13% |
| Raspberry Pi 500 · US layout – unit | 297.79 ⚠ | 249.10 (anodas.lt) | 243.90 | 211.74 *assumed* | 26.58 | 13% |
| Raspberry Pi 500 · US layout – desktop kit | – | 246.65 (lemona.lt) | 240.90 | 209.65 *assumed* | 25.83 | 13% |
| Bambu Lab A1 mini · Printer | 408.79 ⚠ | 218.01 (varle.lt) | 212.90 | 185.31 *assumed* | 22.80 | 13% |
| Raspberry Pi 5 · 8 GB | 301.79 ⚠ | 213.88 (toppc.lt) | 208.90 | 181.80 *assumed* | 22.40 | 13% |
| Raspberry Pi 4 Model B · 8 GB | 214.79 ⚠ | 189.99 (varle.lt) | 185.90 | 161.49 *assumed* | 20.17 | 13% |
| Arduino Alvik · Standard | – | 184.99 (itwork.lt) | 180.90 | 157.24 *assumed* | 19.55 | 13% |
| Adjustable Soldering Starter Kit 60 W · Standard | 8.21 | – | 29.90 | 8.21 | 17.93 | 73% |
| Creality Ender-3 V3 SE · Printer | 211.79 ⚠ | 169.99 (itwork.lt) | 165.90 | 144.49 *assumed* | 17.69 | 13% |
| Raspberry Pi 4 Model B · 4 GB | 169.79 ⚠ | 148.90 (senukai.lt) | 145.90 | 126.57 *assumed* | 15.98 | 13% |
| Raspberry Pi 5 · 4 GB | 210.79 ⚠ | 149.00 (anodas.lt) | 145.90 | 126.65 *assumed* | 15.91 | 13% |
| 3D print finishing tool kit (deburring, scraper, files) · Standard | 18.99 | – | 37.90 | 18.99 | 15.63 | 50% |
| DHT22 (AM2302) Temperature & Humidity Module · 5-pack | 11.65 | – | 29.90 | 11.65 | 15.08 | 61% |
| Desktop solder fume extractor with carbon filter · Standard | 38.49 | 27.10 (anodas.lt) | 55.90 | 38.49 | 14.39 | 31% |
| Soldering practice board kit (through-hole and SMD) · Kit | 14.39 | – | 28.90 | 14.39 | 11.99 | 50% |
| Textured PEI spring-steel build plate · 257 × 257 mm | 10.79 | 24.80 (anodas.lt) | 23.90 | 10.79 | 10.83 | 55% |
| Raspberry Pi 4 Model B · 3 GB | 259.39 ⚠ | 102.95 (lemona.lt) | 99.90 | 87.51 *assumed* | 10.24 | 12% |
| Raspberry Pi 5 · 2 GB | 157.79 ⚠ | 99.75 (lemona.lt) | 96.90 | 84.79 *assumed* | 10.01 | 12% |
| LILYGO T-Watch S3 programmable watch (ESP32-S3) · Standard | – | 92.79 (kokoso.lt) | 90.90 | 78.87 *assumed* | 9.94 | 13% |
| BIGTREETECH TMC2209 V1.3 Stepper Driver · 4-pack | 24.19 | – | 34.90 | 24.19 | 8.85 | 31% |
| Capacitive Soil Moisture Sensor v2.0 · 5-pack | 4.65 | – | 14.90 | 4.65 | 8.47 | 69% |
| Arduino UNO Q · 4 GB / 32 GB | 98.79 ⚠ | 77.86 (varle.lt) | 75.90 | 66.18 *assumed* | 8.03 | 13% |
| HC-SR04 Ultrasonic Distance Sensor · 10-pack | 20.30 | – | 29.90 | 20.30 | 7.93 | 32% |
| PINE64 Pinecil V2 smart soldering iron · Iron | 62.47 ⚠ | 74.78 (market365.lt) | 72.90 | 63.56 *assumed* | 7.72 | 13% |
| DS18B20 Waterproof Temperature Probe · 5-pack | 6.75 | – | 15.90 | 6.75 | 7.56 | 58% |
| TowerPro MG996R Metal-Gear Servo · 5-pack | 34.95 | – | 43.90 | 34.95 | 7.40 | 20% |
| Textured PEI spring-steel build plate · 180 × 180 mm | 11.09 | 20.34 (inteq.lt) | 19.90 | 11.09 | 7.28 | 44% |
| T12 soldering station with handle and tips · Standard | – | 70.94 (homy.lt) | 68.90 | 60.30 *assumed* | 7.11 | 12% |
| No-clean flux paste, 10 ml syringe · 10 ml | 2.85 | 11.30 (anodas.lt) | 10.90 | 2.85 | 6.65 | 74% |
| Solder-it-yourself FM radio kit · Kit | 16.19 | 15.90 (anodas.lt) | 23.90 | 16.19 | 6.37 | 32% |
| M3 stainless screw and nut assortment · Standard | 7.20 | – | 14.90 | 7.20 | 6.36 | 52% |
| Helping hands with magnifier and LED light · Standard | 14.29 | 22.59 (varle.lt) | 21.90 | 14.29 | 6.29 | 35% |
| Solder-it-yourself 4-digit LED clock kit · Kit | 3.64 | – | 10.90 | 3.64 | 6.00 | 67% |
| Arduino UNO Q · 2 GB / 16 GB | 70.09 ⚠ | 57.55 (varle.lt) | 55.90 | 48.92 *assumed* | 5.77 | 12% |
| Arduino Mega 2560 Rev3 · Standard | 12.23 ⚠ | 51.99 (rde.lt) | 50.90 | 44.19 *assumed* | 5.55 | 13% |
| HC-SR04 Ultrasonic Distance Sensor · 5-pack | 10.35 | – | 16.90 | 10.35 | 5.41 | 39% |
| Brass heat-set inserts · M3, 100 pcs | 5.39 | 13.00 (anodas.lt) | 11.90 | 5.39 | 5.38 | 55% |
| NEMA 17 Stepper Motor 1.5 A · 1 pc | 14.59 | 16.60 (anodas.lt) | 20.90 | 14.59 | 5.21 | 30% |
| 0.96" OLED display, I2C (SSD1306) · 1 pc | 1.82 | 8.30 (anodas.lt) | 7.90 | 1.82 | 5.02 | 77% |
| 4WD Robot Car Chassis Kit · Standard | 12.89 | 18.90 (lemona.lt) | 18.90 | 12.89 | 4.97 | 32% |
| Solder-it-yourself LED wrist watch kit · Kit | 3.24 | – | 8.90 | 3.24 | 4.68 | 64% |
| 2WD Robot Car Chassis Kit · Standard | 11.29 | 16.80 (anodas.lt) | 16.90 | 11.29 | 4.64 | 33% |
| Solder-it-yourself LED Christmas tree kit · Kit | 2.66 | – | 7.90 | 2.66 | 4.33 | 66% |
| SUNLU FilaDryer S2 filament dryer · Standard | 46.29 ⚠ | 40.99 (itwork.lt) | 39.90 | 34.84 *assumed* | 4.18 | 13% |
| Desoldering pump and copper wick set · Standard | 2.93 | – | 7.90 | 2.93 | 4.11 | 63% |
| Solder-it-yourself electronic LED dice kit · Kit | 2.99 | 8.30 (anodas.lt) | 7.90 | 2.99 | 4.06 | 62% |
| 5-Channel Line Tracking Sensor Array (TCRT5000) · 1 pc | 3.12 | – | 7.90 | 3.12 | 3.95 | 61% |
| TT Gear Motor with Wheel · 4-pack | 5.44 | – | 9.90 | 5.44 | 3.69 | 45% |
| Dupont Jumper Wire Set (120 pcs) · 30 cm | 5.49 | – | 9.90 | 5.49 | 3.64 | 45% |
| N20 Micro Metal Gear Motor 6 V · 100 RPM | 2.54 | – | 6.90 | 2.54 | 3.60 | 63% |
| N20 Micro Metal Gear Motor 6 V · 300 RPM | 2.54 | – | 6.90 | 2.54 | 3.60 | 63% |
| TowerPro SG90 Micro Servo · 5-pack | 9.69 | – | 13.90 | 9.69 | 3.48 | 30% |
| Seeed Grove Beginner Kit for Arduino · Standard | 30.03 ⚠ | 33.80 (anodas.lt) | 32.90 | 28.73 *assumed* | 3.45 | 13% |
| TowerPro SG90 Micro Servo · 10-pack | 24.78 | – | 28.90 | 24.78 | 3.40 | 14% |
| eSUN eTPU-95A flexible 1.75 mm, 1 kg · Black | 34.59 ⚠ | 33.90 (tusyno.lt) | 32.90 | 28.82 *assumed* | 3.37 | 12% |
| Resistor Assortment 600 pcs · 600 pcs | 2.86 | – | 6.90 | 2.86 | 3.34 | 59% |
| Solder-it-yourself line-follower robot kit · Kit | 4.89 | 10.00 (anodas.lt) | 8.90 | 4.89 | 3.31 | 45% |
| Polymaker PolyTerra PLA 1.75 mm, 1 kg · Forest Green | – | 32.99 (varle.lt) | 31.90 | 28.04 *assumed* | 3.19 | 12% |
| Prusament PETG 1.75 mm, 1 kg · Jet Black | – | 51.99 (varle.lt) | 47.90 | 44.19 *assumed* | 3.07 | 8% |
| TowerPro MG996R Metal-Gear Servo · 1 pc | 7.31 | 8.90 (rcl.lt) | 10.90 | 7.31 | 2.97 | 33% |
| Arduino UNO R4 WiFi · Standard | 10.39 ⚠ | 28.68 (rde.lt) | 27.90 | 24.38 *assumed* | 2.91 | 13% |
| Arduino Nano ESP32 · With headers | 6.40 ⚠ | 28.90 (lemona.lt) | 27.90 | 24.57 *assumed* | 2.75 | 12% |
| Capacitive Soil Moisture Sensor v2.0 · 1 pc | 1.74 | 8.30 (lemona.lt) | 4.90 | 1.74 | 2.61 | 64% |
| eSUN PETG 1.75 mm, 1 kg · Solid Black | 20.29 ⚠ | 24.53 (itwork.lt) | 23.90 | 20.85 *assumed* | 2.52 | 13% |
| TT Gear Motor with Wheel · Pair | 4.90 | – | 7.90 | 4.90 | 2.48 | 38% |
| BIGTREETECH TMC2209 V1.3 Stepper Driver · 1 pc | 6.09 | – | 8.90 | 6.09 | 2.32 | 32% |
| Dupont Jumper Wire Set (120 pcs) · 20 cm | 5.09 | – | 7.90 | 5.09 | 2.32 | 36% |
| LED Assortment 5 mm (300 pcs) · 300 pcs | 5.19 | – | 7.90 | 5.19 | 2.24 | 34% |
| Bambu Lab PETG HF 1.75 mm, 1 kg · White | – | 23.80 (tusyno.lt) | 22.90 | 20.23 *assumed* | 2.21 | 12% |
| Arduino UNO R4 Minima · Standard | 5.19 ⚠ | 21.51 (rde.lt) | 20.90 | 18.28 *assumed* | 2.17 | 13% |
| DHT22 (AM2302) Temperature & Humidity Module · 1 pc | 2.31 | 5.95 (rcl.lt) | 4.90 | 2.31 | 2.14 | 53% |
| Dupont Jumper Wire Set (120 pcs) · 10 cm | 4.32 | – | 6.90 | 4.32 | 2.13 | 37% |
| BBC micro:bit V2 · Club 10-pack | 134.30 ⚠ | 240.50 (lemona.lt) | 206.90 | 204.43 *assumed* | 2.04 | 1% |
| eSUN PLA+ 1.75 mm, 1 kg · Fire Engine Red | 19.99 ⚠ | 19.41 (varle.lt) | 18.90 | 16.50 *assumed* | 1.98 | 13% |
| Arduino Nano ESP32 · Without headers | 6.40 ⚠ | 18.30 (lemona.lt) | 17.90 | 15.56 *assumed* | 1.93 | 13% |
| Bambu Lab PLA Basic 1.75 mm, 1 kg · White | 21.09 ⚠ | 19.49 (inteq.lt) | 18.90 | 16.57 *assumed* | 1.93 | 12% |
| Bambu Lab PLA Basic 1.75 mm, 1 kg · Grey | 21.09 ⚠ | 19.49 (inteq.lt) | 18.90 | 16.57 *assumed* | 1.93 | 12% |
| Bambu Lab PLA Matte 1.75 mm, 1 kg · Charcoal | 24.49 ⚠ | 19.49 (inteq.lt) | 18.90 | 16.57 *assumed* | 1.93 | 12% |
| Bambu Lab PLA Matte 1.75 mm, 1 kg · Ivory White | 24.49 ⚠ | 19.49 (inteq.lt) | 18.90 | 16.57 *assumed* | 1.93 | 12% |
| HC-SR501 PIR Motion Sensor · 5-pack | 12.80 | – | 14.90 | 12.80 | 1.74 | 14% |
| Solderless Breadboard 830 Points · 1 pc | 2.82 | 8.53 (varle.lt) | 4.90 | 2.82 | 1.72 | 42% |
| L298N Dual H-Bridge Motor Driver Module · 1 pc | 1.95 | 4.90 (rcl.lt) | 3.90 | 1.95 | 1.61 | 50% |
| Bambu Lab PLA Basic 1.75 mm, 1 kg · Black | 21.09 ⚠ | 20.00 (tusyno.lt) | 18.90 | 17.00 *assumed* | 1.57 | 10% |
| Waveshare 1.54" e-paper display module · 1 pc | 11.59 ⚠ | 16.50 (voltai.lt) | 15.90 | 14.03 *assumed* | 1.55 | 12% |
| 1-channel 5 V relay module with optocoupler · 1 pc | 3.06 | 5.30 (anodas.lt) | 4.90 | 3.06 | 1.52 | 38% |
| Adafruit VL53L0X Time-of-Flight Distance Sensor · 1 pc | 2.46 ⚠ | 15.40 (lemona.lt) | 14.90 | 13.09 *assumed* | 1.50 | 12% |
| Mini submersible water pump 3–5 V with 1 m tube · 1 pc | 1.10 | 3.60 (voltai.lt) | 2.90 | 1.10 | 1.49 | 62% |
| AA Battery Holder with Switch · 4x AA | 2.12 | 2.50 (anodas.lt) | 3.90 | 2.12 | 1.47 | 46% |
| ESP32-C6-DevKitC-1 · N8 | 6.53 ⚠ | 15.50 (lemona.lt) | 14.90 | 13.18 *assumed* | 1.42 | 12% |
| Arduino Nano Every · With headers | 12.34 ⚠ | 20.26 (itwork.lt) | 18.90 | 17.22 *assumed* | 1.39 | 9% |
| Polymaker PolyTerra PLA 1.75 mm, 1 kg · Charcoal Black | – | 19.10 (anodas.lt) | 17.90 | 16.24 *assumed* | 1.37 | 9% |
| HC-SR04 Ultrasonic Distance Sensor · 1 pc | 1.25 | 3.00 (rcl.lt) | 2.90 | 1.25 | 1.36 | 57% |
| TowerPro SG90 Micro Servo · 1 pc | 2.32 | 3.90 (rcl.lt) | 3.90 | 2.32 | 1.31 | 41% |
| eSUN PLA+ 1.75 mm, 1 kg · White | 19.99 ⚠ | 15.68 (varle.lt) | 14.90 | 13.33 *assumed* | 1.30 | 11% |
| HC-SR501 PIR Motion Sensor · 1 pc | 1.34 | 2.90 (voltai.lt) | 2.90 | 1.34 | 1.29 | 54% |
| MC-38 magnetic reed door sensor · 2-pack | 2.34 | – | 3.90 | 2.34 | 1.29 | 40% |
| Raspberry Pi 27W USB-C Power Supply · Black | 12.29 ⚠ | 15.73 (itwork.lt) | 14.90 | 13.37 *assumed* | 1.26 | 10% |
| Arduino Nano R4 · Without headers | 10.69 ⚠ | 13.40 (lemona.lt) | 12.90 | 11.39 *assumed* | 1.25 | 12% |
| eSUN PLA+ 1.75 mm, 1 kg · Black | 19.99 ⚠ | 16.93 (varle.lt) | 15.90 | 14.39 *assumed* | 1.25 | 9% |
| Raspberry Pi Case for Raspberry Pi 5 · Black | 6.79 ⚠ | 12.29 (rde.lt) | 11.90 | 10.45 *assumed* | 1.20 | 12% |
| SUNLU PLA 1.75 mm, 1 kg · White | 9.54 ⚠ | 13.50 (rpc.lt) | 12.90 | 11.48 *assumed* | 1.17 | 11% |
| Raspberry Pi Pico 2 W · Pico 2 WH (with headers) | 23.29 ⚠ | 11.20 (lemona.lt) | 10.90 | 9.52 *assumed* | 1.14 | 13% |
| DS18B20 Waterproof Temperature Probe · 1 pc | 1.52 | 3.75 (voltai.lt) | 2.90 | 1.52 | 1.14 | 48% |
| Arduino Nano R4 · With headers | 10.69 ⚠ | 14.75 (lemona.lt) | 13.90 | 12.54 *assumed* | 1.12 | 10% |
| Adafruit BME280 Temperature, Humidity & Pressure Sensor · 1 pc | 10.49 ⚠ | 24.25 (lemona.lt) | 21.90 | 20.61 *assumed* | 1.07 | 6% |
| Lead-free solder wire Sn99.3Cu0.7, 0.8 mm, 100 g · 100 g | – | 16.05 (rcl.lt) | 14.90 | 13.64 *assumed* | 1.04 | 8% |
| Raspberry Pi 27W USB-C Power Supply · White | 14.31 ⚠ | 16.06 (itwork.lt) | 14.90 | 13.65 *assumed* | 1.03 | 8% |
| 12 V solenoid water valve 1/2" · 1 pc | – | 8.20 (voltai.lt) | 7.90 | 6.97 *assumed* | 0.77 | 12% |
| Kitronik Edge Connector Breakout for micro:bit · 1 pc | 3.34 ⚠ | 9.50 (lemona.lt) | 8.90 | 8.08 *assumed* | 0.68 | 9% |
| Raspberry Pi Pico 2 · Pico 2 H (with headers) | 14.29 ⚠ | 8.40 (lemona.lt) | 7.90 | 7.14 *assumed* | 0.63 | 10% |
| SUNLU PETG 1.75 mm, 1 kg · Black | 15.09 ⚠ | 11.95 (varle.lt) | 10.90 | 10.16 *assumed* | 0.61 | 7% |
| Raspberry Pi Case for Raspberry Pi 5 · Red/White | 6.79 ⚠ | 11.99 (rde.lt) | 10.90 | 10.19 *assumed* | 0.59 | 7% |
| Heat-resistant silicone soldering mat · Standard | – | 12.00 (anodas.lt) | 10.90 | 10.20 *assumed* | 0.58 | 6% |
| MAX6675 K-type thermocouple module with probe · 1 pc | – | 8.47 (voltai.lt) | 7.90 | 7.20 *assumed* | 0.58 | 9% |
| AA Battery Holder with Switch · 6x AA | 3.29 | – | 3.90 | 3.29 | 0.50 | 16% |
| Raspberry Pi Pico 2 W · Pico 2 W (no headers) | 20.79 ⚠ | 9.90 (lemona.lt) | 8.90 | 8.42 *assumed* | 0.40 | 5% |
| SUNLU PLA 1.75 mm, 1 kg · Black | 9.54 ⚠ | 10.00 (vitalimax.lt) | 8.90 | 8.50 *assumed* | 0.33 | 4% |
| BBC micro:bit V2 · Single board | 13.79 ⚠ | 26.50 (lemona.lt) | 22.90 | 22.53 *assumed* | 0.31 | 2% |
| ESP32-S3-DevKitC-1 · N8R8 | 8.75 ⚠ | 25.35 (lemona.lt) | 21.90 | 21.55 *assumed* | 0.29 | 2% |
| Pololu A4988 Stepper Motor Driver Carrier · 1 pc | 1.25 ⚠ | 13.65 (lemona.lt) | 11.90 | 11.60 *assumed* | 0.25 | 3% |
| Raspberry Pi Pico 2 · Pico 2 (no headers) | 6.42 ⚠ | 8.05 (lemona.lt) | 6.90 | 6.84 *assumed* | 0.05 | 1% |
| Raspberry Pi Micro-HDMI to HDMI Cable 1 m · White, 1 m | 2.34 ⚠ | 8.05 (lemona.lt) | 6.90 | 6.84 *assumed* | 0.05 | 1% |
| Adafruit BME680 Air Quality Sensor · 1 pc | 8.19 ⚠ | 34.35 (lemona.lt) | 28.90 | 29.20 *assumed* | -0.25 | -1% |
| Raspberry Pi Active Cooler · Standard | 6.09 ⚠ | 11.81 (varle.lt) | 8.90 | 10.04 *assumed* | -0.94 | -13% |
| Solderless Breadboard 830 Points · 3-pack | 15.40 | – | 12.90 | 15.40 | -2.07 | -19% |
| Adafruit DRV8833 DC/Stepper Motor Driver · 1 pc | 1.82 ⚠ | 13.65 (lemona.lt) | 8.90 | 11.60 *assumed* | -2.23 | -30% |
| BBC micro:bit V2 Go · Single pack | 17.29 ⚠ | 32.60 (anodas.lt) | 24.90 | 27.71 *assumed* | -2.32 | -11% |
| Raspberry Pi 4 Model B · 2 GB | 160.79 ⚠ | 122.00 (pigu.lt) | 99.90 | 103.70 *assumed* | -3.14 | -4% |
| Raspberry Pi 45W USB-C Power Supply · White | – | 30.40 (anodas.lt) | 21.90 | 25.84 *assumed* | -3.26 | -18% |
| Brass heat-set inserts · M2–M5 assortment | 9.69 | – | 2.90 | 9.69 | -5.61 | -234% |
| SparkFun Motor Driver – Dual TB6612FNG · With headers | 1.73 ⚠ | 31.85 (lemona.lt) | 16.90 | 27.07 *assumed* | -8.40 | -60% |
| Neodymium disc magnets 6 × 3 mm · 50 pcs | – | 20.40 (kokoso.lt) | 2.90 | 17.34 *assumed* | -11.93 | -498% |
| Raspberry Pi microSD Card (A2) · 32 GB | – | 55.20 (anodas.lt) | 14.90 | 46.92 *assumed* | -26.46 | -215% |
| Raspberry Pi Zero 2 W · Zero 2 W | 154.79 ⚠ | 86.99 (pigu.lt) | 23.90 | 73.94 *assumed* | -41.36 | -209% |
| Raspberry Pi Zero 2 W · Zero 2 WH (with header) | 157.09 ⚠ | – | 21.90 | – | – | – |
| SparkFun 9DoF IMU Breakout – ICM-20948 (Qwiic) · 1 pc | 11.69 ⚠ | – | 23.90 | – | – | – |
| Pololu A4988 Stepper Motor Driver Carrier · 5-pack | 5.91 ⚠ | – | 39.90 | – | – | – |
| Adafruit 16-Channel PWM / Servo Driver (PCA9685) · 1 pc | 4.90 ⚠ | – | 17.90 | – | – | – |
| Arduino Starter Kit · Multi-language | 134.79 ⚠ | – | 104.90 | – | – | – |
| ELEGOO UNO R3 Super Starter Kit · Standard | – | – | 39.90 | – | – | – |
| Kitronik Inventor's Kit for Raspberry Pi Pico · Kit only | – | – | 34.90 | – | – | – |
| ELEGOO Smart Robot Car Kit V4.0 · Standard | – | – | 69.90 | – | – | – |
| Raspberry Pi microSD Card (A2) · 64 GB | – | – | 16.90 | – | – | – |
| Raspberry Pi microSD Card (A2) · 128 GB | – | – | 26.90 | – | – | – |
| Bambu Lab PETG HF 1.75 mm, 1 kg · Black | – | – | 23.90 | – | – | – |
| eSUN PETG 1.75 mm, 1 kg · Transparent | 20.29 ⚠ | – | 22.90 | – | – | – |
| Prusament PETG 1.75 mm, 1 kg · Prusa Orange | – | – | 29.90 | – | – | – |
| Sn63/Pb37 rosin-core solder wire, 0.8 mm, 100 g · 100 g | – | – | 0.90 | – | – | – |
| Watchy open-source e-paper watch kit (ESP32) · Kit | 61.79 ⚠ | – | 92.90 | – | – | – |
| WS2812B addressable LED strip, 60 LED/m, 5 V · 1 m | – | – | 8.90 | – | – | – |

