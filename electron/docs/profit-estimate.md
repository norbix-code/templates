# Electron: rough profit estimate

From the market prices of 2026-12-05 (`setup/seed/market-prices.json`) and the prices `npm run prices` set. Made by `npm run profit` (`setup/profit.mjs`); change the assumptions there and run it again. **A rough estimate to picture the business, not a forecast.**

## Assumptions

- Prices include 21% VAT; AliExpress prices to Lithuania include VAT too (IOSS), so the profit below is **without VAT**: (price − cost) / 1.21.
- China cost = the cheapest AliExpress listing of the same item + its shipping, spread over its pack, + €0.40 handling per unit. Most are search-result "from" prices; the real option can cost more.
- **Original branded boards** (Arduino, Raspberry Pi, micro:bit, Adafruit, SparkFun…) are not sold as originals on AliExpress (Raspberry Pi resellers there even ask more than Lithuanian retail). Their buying price is **assumed** at Lithuanian retail − 15%, until a real distributor price list is in. These rows are marked *assumed*.
- Payments 1.5% + €0.25 per order; a parcel really costs the shop €2.60 (the customer pays €2.99 below €75); fixed costs €600 a month.

## A month, roughly

### Whole catalogue (originals at the assumed price)

An average order: 3 items at €41.25 = **€123.74**, average gross margin **16%**.

| Orders a month | Sales (incl. VAT) | Gross profit (excl. VAT) | Payment fees | Parcels (shop pays − / keeps +) | Fixed costs | **Profit** |
|---:|---:|---:|---:|---:|---:|---:|
| 50 | €6186.79 | €817.70 | −€105.30 | −€130.00 | −€600.00 | **€-17.60** |
| 150 | €18560.36 | €2453.09 | −€315.91 | −€390.00 | −€600.00 | **€1147.19** |
| 400 | €49494.29 | €6541.58 | −€842.41 | −€1040.00 | −€600.00 | **€4059.16** |

### China-sourced parts only

An average order: 3 items at €13.01 = **€39.02**, average gross margin **41%**.

| Orders a month | Sales (incl. VAT) | Gross profit (excl. VAT) | Payment fees | Parcels (shop pays − / keeps +) | Fixed costs | **Profit** |
|---:|---:|---:|---:|---:|---:|---:|
| 50 | €1951.22 | €667.23 | −€41.77 | +€19.50 | −€600.00 | **€44.97** |
| 150 | €5853.65 | €2001.70 | −€125.30 | +€58.50 | −€600.00 | **€1334.90** |
| 400 | €15609.73 | €5337.87 | −€334.15 | +€156.00 | −€600.00 | **€4559.72** |

84 of 94 items have a cost; 37 of them a real China cost. **What it says:** branded boards bring sales but little profit (about 13%, and the buying price is a guess); the cheap generic parts from China earn 30–70% and pay for the shop. Push kits, sensors, motors and multi-packs.

## Per product: China cost, cheapest Lithuanian shop, our price

Sorted by what one sale earns. "China" is the cheapest AliExpress listing; ⚠ = not a confirmed original (a clone or an unverified reseller): never sold here as the original.

| Product | China € | Cheapest LT € | Our price € | Our cost € | Earn / sale € (excl. VAT) | Margin |
|---|---:|---:|---:|---:|---:|---:|
| Raspberry Pi 5 · 16 GB | 470.09 ⚠ | 419.30 (anodas.lt) | 410.90 | 356.41 *assumed* | 45.03 | 13% |
| Raspberry Pi 500 · US layout – unit | 297.79 ⚠ | 249.10 (anodas.lt) | 243.90 | 211.74 *assumed* | 26.58 | 13% |
| Raspberry Pi 500 · US layout – desktop kit | – | 246.65 (lemona.lt) | 240.90 | 209.65 *assumed* | 25.83 | 13% |
| Raspberry Pi 5 · 8 GB | 301.79 ⚠ | 213.88 (toppc.lt) | 208.90 | 181.80 *assumed* | 22.40 | 13% |
| Raspberry Pi 4 Model B · 8 GB | 214.79 ⚠ | 189.99 (varle.lt) | 185.90 | 161.49 *assumed* | 20.17 | 13% |
| Arduino Alvik · Standard | – | 184.99 (itwork.lt) | 180.90 | 157.24 *assumed* | 19.55 | 13% |
| Adjustable Soldering Starter Kit 60 W · Standard | 8.21 | – | 29.90 | 8.21 | 17.93 | 73% |
| Raspberry Pi 4 Model B · 4 GB | 169.79 ⚠ | 148.90 (senukai.lt) | 145.90 | 126.57 *assumed* | 15.98 | 13% |
| Raspberry Pi 5 · 4 GB | 210.79 ⚠ | 149.00 (anodas.lt) | 145.90 | 126.65 *assumed* | 15.91 | 13% |
| DHT22 (AM2302) Temperature & Humidity Module · 5-pack | 11.65 | – | 29.90 | 11.65 | 15.08 | 61% |
| Raspberry Pi 4 Model B · 3 GB | 259.39 ⚠ | 102.95 (lemona.lt) | 99.90 | 87.51 *assumed* | 10.24 | 12% |
| Raspberry Pi 5 · 2 GB | 157.79 ⚠ | 99.75 (lemona.lt) | 96.90 | 84.79 *assumed* | 10.01 | 12% |
| BIGTREETECH TMC2209 V1.3 Stepper Driver · 4-pack | 24.19 | – | 34.90 | 24.19 | 8.85 | 31% |
| Capacitive Soil Moisture Sensor v2.0 · 5-pack | 4.65 | – | 14.90 | 4.65 | 8.47 | 69% |
| Arduino UNO Q · 4 GB / 32 GB | 98.79 ⚠ | 77.86 (varle.lt) | 75.90 | 66.18 *assumed* | 8.03 | 13% |
| HC-SR04 Ultrasonic Distance Sensor · 10-pack | 20.30 | – | 29.90 | 20.30 | 7.93 | 32% |
| DS18B20 Waterproof Temperature Probe · 5-pack | 6.75 | – | 15.90 | 6.75 | 7.56 | 58% |
| TowerPro MG996R Metal-Gear Servo · 5-pack | 34.95 | – | 43.90 | 34.95 | 7.40 | 20% |
| Arduino UNO Q · 2 GB / 16 GB | 70.09 ⚠ | 57.55 (varle.lt) | 55.90 | 48.92 *assumed* | 5.77 | 12% |
| Arduino Mega 2560 Rev3 · Standard | 12.23 ⚠ | 51.99 (rde.lt) | 50.90 | 44.19 *assumed* | 5.55 | 13% |
| HC-SR04 Ultrasonic Distance Sensor · 5-pack | 10.35 | – | 16.90 | 10.35 | 5.41 | 39% |
| NEMA 17 Stepper Motor 1.5 A · 1 pc | 14.59 | 16.60 (anodas.lt) | 20.90 | 14.59 | 5.21 | 30% |
| 4WD Robot Car Chassis Kit · Standard | 12.89 | 18.90 (lemona.lt) | 18.90 | 12.89 | 4.97 | 32% |
| 2WD Robot Car Chassis Kit · Standard | 11.29 | 16.80 (anodas.lt) | 16.90 | 11.29 | 4.64 | 33% |
| 5-Channel Line Tracking Sensor Array (TCRT5000) · 1 pc | 3.12 | – | 7.90 | 3.12 | 3.95 | 61% |
| TT Gear Motor with Wheel · 4-pack | 5.44 | – | 9.90 | 5.44 | 3.69 | 45% |
| Dupont Jumper Wire Set (120 pcs) · 30 cm | 5.49 | – | 9.90 | 5.49 | 3.64 | 45% |
| N20 Micro Metal Gear Motor 6 V · 100 RPM | 2.54 | – | 6.90 | 2.54 | 3.60 | 63% |
| N20 Micro Metal Gear Motor 6 V · 300 RPM | 2.54 | – | 6.90 | 2.54 | 3.60 | 63% |
| TowerPro SG90 Micro Servo · 5-pack | 9.69 | – | 13.90 | 9.69 | 3.48 | 30% |
| Seeed Grove Beginner Kit for Arduino · Standard | 30.03 ⚠ | 33.80 (anodas.lt) | 32.90 | 28.73 *assumed* | 3.45 | 13% |
| TowerPro SG90 Micro Servo · 10-pack | 24.78 | – | 28.90 | 24.78 | 3.40 | 14% |
| Resistor Assortment 600 pcs · 600 pcs | 2.86 | – | 6.90 | 2.86 | 3.34 | 59% |
| TowerPro MG996R Metal-Gear Servo · 1 pc | 7.31 | 8.90 (rcl.lt) | 10.90 | 7.31 | 2.97 | 33% |
| Arduino UNO R4 WiFi · Standard | 10.39 ⚠ | 28.68 (rde.lt) | 27.90 | 24.38 *assumed* | 2.91 | 13% |
| Arduino Nano ESP32 · With headers | 6.40 ⚠ | 28.90 (lemona.lt) | 27.90 | 24.57 *assumed* | 2.75 | 12% |
| Capacitive Soil Moisture Sensor v2.0 · 1 pc | 1.74 | 8.30 (lemona.lt) | 4.90 | 1.74 | 2.61 | 64% |
| TT Gear Motor with Wheel · Pair | 4.90 | – | 7.90 | 4.90 | 2.48 | 38% |
| BIGTREETECH TMC2209 V1.3 Stepper Driver · 1 pc | 6.09 | – | 8.90 | 6.09 | 2.32 | 32% |
| Dupont Jumper Wire Set (120 pcs) · 20 cm | 5.09 | – | 7.90 | 5.09 | 2.32 | 36% |
| LED Assortment 5 mm (300 pcs) · 300 pcs | 5.19 | – | 7.90 | 5.19 | 2.24 | 34% |
| Arduino UNO R4 Minima · Standard | 5.19 ⚠ | 21.51 (rde.lt) | 20.90 | 18.28 *assumed* | 2.17 | 13% |
| DHT22 (AM2302) Temperature & Humidity Module · 1 pc | 2.31 | 5.95 (rcl.lt) | 4.90 | 2.31 | 2.14 | 53% |
| Dupont Jumper Wire Set (120 pcs) · 10 cm | 4.32 | – | 6.90 | 4.32 | 2.13 | 37% |
| BBC micro:bit V2 · Club 10-pack | 134.30 ⚠ | 240.50 (lemona.lt) | 206.90 | 204.43 *assumed* | 2.04 | 1% |
| Arduino Nano ESP32 · Without headers | 6.40 ⚠ | 18.30 (lemona.lt) | 17.90 | 15.56 *assumed* | 1.93 | 13% |
| HC-SR501 PIR Motion Sensor · 5-pack | 12.80 | – | 14.90 | 12.80 | 1.74 | 14% |
| Solderless Breadboard 830 Points · 1 pc | 2.82 | 8.53 (varle.lt) | 4.90 | 2.82 | 1.72 | 42% |
| L298N Dual H-Bridge Motor Driver Module · 1 pc | 1.95 | 4.90 (rcl.lt) | 3.90 | 1.95 | 1.61 | 50% |
| Adafruit VL53L0X Time-of-Flight Distance Sensor · 1 pc | 2.46 ⚠ | 15.40 (lemona.lt) | 14.90 | 13.09 *assumed* | 1.50 | 12% |
| AA Battery Holder with Switch · 4x AA | 2.12 | 2.50 (anodas.lt) | 3.90 | 2.12 | 1.47 | 46% |
| ESP32-C6-DevKitC-1 · N8 | 6.53 ⚠ | 15.50 (lemona.lt) | 14.90 | 13.18 *assumed* | 1.42 | 12% |
| Arduino Nano Every · With headers | 12.34 ⚠ | 20.26 (itwork.lt) | 18.90 | 17.22 *assumed* | 1.39 | 9% |
| HC-SR04 Ultrasonic Distance Sensor · 1 pc | 1.25 | 3.00 (rcl.lt) | 2.90 | 1.25 | 1.36 | 57% |
| TowerPro SG90 Micro Servo · 1 pc | 2.32 | 3.90 (rcl.lt) | 3.90 | 2.32 | 1.31 | 41% |
| HC-SR501 PIR Motion Sensor · 1 pc | 1.34 | 2.90 (voltai.lt) | 2.90 | 1.34 | 1.29 | 54% |
| Raspberry Pi 27W USB-C Power Supply · Black | 12.29 ⚠ | 15.73 (itwork.lt) | 14.90 | 13.37 *assumed* | 1.26 | 10% |
| Arduino Nano R4 · Without headers | 10.69 ⚠ | 13.40 (lemona.lt) | 12.90 | 11.39 *assumed* | 1.25 | 12% |
| Raspberry Pi Case for Raspberry Pi 5 · Black | 6.79 ⚠ | 12.29 (rde.lt) | 11.90 | 10.45 *assumed* | 1.20 | 12% |
| Raspberry Pi Pico 2 W · Pico 2 WH (with headers) | 23.29 ⚠ | 11.20 (lemona.lt) | 10.90 | 9.52 *assumed* | 1.14 | 13% |
| DS18B20 Waterproof Temperature Probe · 1 pc | 1.52 | 3.75 (voltai.lt) | 2.90 | 1.52 | 1.14 | 48% |
| Arduino Nano R4 · With headers | 10.69 ⚠ | 14.75 (lemona.lt) | 13.90 | 12.54 *assumed* | 1.12 | 10% |
| Adafruit BME280 Temperature, Humidity & Pressure Sensor · 1 pc | 10.49 ⚠ | 24.25 (lemona.lt) | 21.90 | 20.61 *assumed* | 1.07 | 6% |
| Raspberry Pi 27W USB-C Power Supply · White | 14.31 ⚠ | 16.06 (itwork.lt) | 14.90 | 13.65 *assumed* | 1.03 | 8% |
| Kitronik Edge Connector Breakout for micro:bit · 1 pc | 3.34 ⚠ | 9.50 (lemona.lt) | 8.90 | 8.08 *assumed* | 0.68 | 9% |
| Raspberry Pi Pico 2 · Pico 2 H (with headers) | 14.29 ⚠ | 8.40 (lemona.lt) | 7.90 | 7.14 *assumed* | 0.63 | 10% |
| Raspberry Pi Case for Raspberry Pi 5 · Red/White | 6.79 ⚠ | 11.99 (rde.lt) | 10.90 | 10.19 *assumed* | 0.59 | 7% |
| AA Battery Holder with Switch · 6x AA | 3.29 | – | 3.90 | 3.29 | 0.50 | 16% |
| Raspberry Pi Pico 2 W · Pico 2 W (no headers) | 20.79 ⚠ | 9.90 (lemona.lt) | 8.90 | 8.42 *assumed* | 0.40 | 5% |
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
| SparkFun Motor Driver – Dual TB6612FNG · With headers | 1.73 ⚠ | 31.85 (lemona.lt) | 16.90 | 27.07 *assumed* | -8.40 | -60% |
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

