# EcoVanguard ESP32 Dev Board Firmware (Pure ESP-IDF — No Arduino)

Native **ESP-IDF (C / FreeRTOS)** firmware for standard **ESP32 DevKit / ESP32 Dev Boards** talking directly to the **MPU6050** over hardware I2C registers — zero Arduino IDE or third-party sensor libraries required.

## Wiring (MPU6050 → ESP32 Dev Board)
| MPU6050 Pin | ESP32 Dev Board Pin |
|-------------|---------------------|
| `VCC`       | `3V3`               |
| `GND`       | `GND`               |
| `SDA`       | `GPIO 21`           |
| `SCL`       | `GPIO 22`           |
| `AD0`       | `GND` (`0x68`)      |

*(Mount the MPU6050 flat with its `+Z` axis pointing straight up.)*

## Build & Flash with ESP-IDF
```bash
cd firmware/esp32_mpu6050_idf
idf.py set-target esp32
idf.py build
idf.py -p COM3 flash monitor
```
*(Replace `COM3` with your ESP32 Dev Board serial port. Works with VS Code ESP-IDF extension and PlatformIO `framework = espidf` as well.)*

## Register Settings & Alert Logic
- **Range**: `±16g` (`REG 0x1C = 0x18`, `2048 LSB/g`)
- **Filter Bandwidth**: `21 Hz` (`REG 0x1A = 0x04`)
- **Polling**: `~50 Hz` (`20 ms`) non-blocking using `esp_timer_get_time()`
- **HIT / ACCIDENT**: `totalG > 3.0f` with `500 ms` non-blocking cooldown
- **SUSTAINED TILT**: `tiltAngle > 40.0f` continuously for `>= 600 ms` (auto-resets & emits `TILT_CLEARED` below `40°`)
