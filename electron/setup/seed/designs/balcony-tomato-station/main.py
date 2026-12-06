# Balcony tomato watering station
#
# What it does:
#   Every 10 minutes reads three capacitive soil sensors (one per pair of
#   pots), averaging ten readings each. If a sensor is drier than its own
#   threshold, it opens the 12 V solenoid valve through a relay for one
#   watering cycle. Every reading, the valve state and the estimated litres
#   (1.1 l per minute of valve time, measured with a bucket) go to a CSV log.
#
#   Three safety layers, added after the flood night:
#     1. Hard timeout: the valve is open at most 4 min per cycle and
#        40 min per day.
#     2. Float switch in the lowest saucer: if it rises, the valve closes
#        and stays locked until the reset button is pressed.
#     3. A sudden jump to "very dry" is treated as a sensor fault (sensor
#        lifted out of the soil), not as thirst: the station locks.
#   The valve is off at boot, off on any error, and a watchdog resets the
#   board (valve off) if the program hangs.
#
# Board:     Raspberry Pi Pico 2 WH, MicroPython
# Libraries: none to install, only built-in MicroPython modules
#            (Wi-Fi is not used by this program)
#
# Not tested on hardware: check pins and values before you power it.

from machine import Pin, ADC, WDT
import time

# ---- Pins ----
SENSOR_PINS = (26, 27, 28)      # ADC0, ADC1, ADC2: pots 1+2, 3+4, 5+6
PIN_RELAY = 15                  # relay module IN
PIN_FLOAT = 14                  # float switch to GND, closes when saucer is full
PIN_RESET_BTN = 13              # push button to GND, clears a lock
PIN_LED = "LED"                 # on-board LED: blinks while locked

RELAY_ACTIVE_HIGH = True        # set False if your relay module switches on LOW

# ---- Thresholds (raw read_u16, higher = drier). Tune per pot. ----
DRY_LIMIT = [38000, 40000, 37000]
FAULT_MARGIN = 15000            # above DRY_LIMIT + this = out of soil
JUMP_LIMIT = 12000              # rise between two readings 10 min apart = fault

# ---- Timing and limits ----
READ_EVERY_S = 600              # 10 minutes
MAX_ON_S = 240                  # 4 min per cycle
DAY_LIMIT_S = 2400              # 40 min per day
DAY_S = 24 * 3600
LITRES_PER_MIN = 1.1
LOG_FILE = "log.csv"
LOCK_FILE = "lock.txt"
LOG_MAX_BYTES = 200_000

# ---- Hardware, valve off first ----
_off = 0 if RELAY_ACTIVE_HIGH else 1
relay = Pin(PIN_RELAY, Pin.OUT, value=_off)
float_switch = Pin(PIN_FLOAT, Pin.IN, Pin.PULL_UP)
reset_btn = Pin(PIN_RESET_BTN, Pin.IN, Pin.PULL_UP)
led = Pin(PIN_LED, Pin.OUT, value=0)
sensors = [ADC(Pin(p)) for p in SENSOR_PINS]
wdt = WDT(timeout=8000)

used_today = 0
day_start = time.time()
last_reading = [None, None, None]
total_litres = 0.0


def valve_on():
    relay.value(1 - _off)


def valve_off():
    relay.value(_off)


def read_lock():
    try:
        with open(LOCK_FILE) as f:
            return f.read().strip() or None
    except OSError:
        return None


def lock(reason):
    valve_off()
    with open(LOCK_FILE, "w") as f:
        f.write(reason)
    log_line([-1, -1, -1], 0, "LOCK " + reason)


def clear_lock():
    try:
        import os
        os.remove(LOCK_FILE)
    except OSError:
        pass
    log_line([-1, -1, -1], 0, "lock cleared")


def moisture(i):
    total = 0
    for _ in range(10):         # averaging fixed the noisy long cable
        total += sensors[i].read_u16()
        time.sleep_ms(20)
    return total // 10


def log_line(values, valve_s, note):
    try:
        import os
        if os.stat(LOG_FILE)[6] > LOG_MAX_BYTES:
            os.rename(LOG_FILE, LOG_FILE + ".old")
    except OSError:
        pass
    litres = valve_s / 60 * LITRES_PER_MIN
    with open(LOG_FILE, "a") as f:
        f.write("%d,%d,%d,%d,%d,%.2f,%.1f,%s\n" % (
            time.time(), values[0], values[1], values[2],
            valve_s, litres, total_litres, note))


def sensor_fault(i, value):
    if value > DRY_LIMIT[i] + FAULT_MARGIN:
        return True
    prev = last_reading[i]
    return prev is not None and value - prev > JUMP_LIMIT


def water():
    """Open the valve for one cycle. Returns seconds it was open."""
    global used_today
    t = min(MAX_ON_S, DAY_LIMIT_S - used_today)
    if t <= 0:
        return 0
    opened = 0
    valve_on()
    try:
        while opened < t:
            wdt.feed()
            if float_switch.value() == 0:       # saucer full: stop now
                valve_off()
                lock("float")
                break
            time.sleep(1)
            opened += 1
    finally:
        valve_off()                             # always closed on exit
    used_today += opened
    return opened


def wait_locked():
    while read_lock():
        valve_off()
        wdt.feed()
        led.toggle()
        if reset_btn.value() == 0:
            time.sleep_ms(50)
            if reset_btn.value() == 0:
                clear_lock()
                led.value(0)
        time.sleep_ms(250)


def cycle():
    global day_start, used_today, total_litres
    if time.time() - day_start >= DAY_S:
        day_start = time.time()
        used_today = 0

    if float_switch.value() == 0:
        lock("float")
        return
    values = [moisture(i) for i in range(3)]
    for i, v in enumerate(values):
        if sensor_fault(i, v):
            lock("sensor%d" % (i + 1))      # likely out of soil
            return
    for i, v in enumerate(values):
        last_reading[i] = v

    thirsty = any(v > DRY_LIMIT[i] for i, v in enumerate(values))
    valve_s = water() if thirsty else 0
    total_litres += valve_s / 60 * LITRES_PER_MIN
    note = "water" if valve_s else ("day limit" if thirsty else "ok")
    log_line(values, valve_s, note)


def main():
    valve_off()
    log_line([-1, -1, -1], 0, "boot")
    while True:
        wait_locked()
        cycle()
        next_read = time.time() + READ_EVERY_S
        while time.time() < next_read and not read_lock():
            wdt.feed()
            if float_switch.value() == 0:
                lock("float")
            time.sleep(1)
        # TODO (next season): add a DS18B20 probe and water a bit more on
        # the hottest days.


try:
    main()
finally:
    valve_off()
