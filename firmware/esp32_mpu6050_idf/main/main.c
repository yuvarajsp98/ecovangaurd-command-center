/*
 * EcoVanguard Smart Highway Signboard — Native ESP-IDF Firmware (ESP32 Dev Board)
 * -------------------------------------------------------------------------------
 * Pure ESP-IDF C implementation (NO Arduino, NO Wire.h, NO Adafruit libraries).
 * Talks directly to the MPU6050 over hardware I2C0:
 *   SDA -> GPIO 21
 *   SCL -> GPIO 22
 *   I2C Address -> 0x68 (AD0 tied to GND)
 *
 * Configuration:
 *   - Accelerometer Range : +/- 16g  (ACCEL_CONFIG = 0x18, sensitivity 2048 LSB/g)
 *   - Digital LPF (Band)  : 21 Hz    (CONFIG       = 0x04)
 *   - Sampling Rate       : ~50 Hz   (20 ms non-blocking using esp_timer_get_time())
 *
 * Distinct Alerts:
 *   1. HIT / ACCIDENT : totalG > 3.0f, non-blocking 500 ms cooldown
 *   2. SUSTAINED TILT : tiltAngle > 40.0f deg held continuously >= 600 ms
 *                       (resets automatically when tiltAngle <= 40.0f deg)
 *
 * Build & Flash (ESP-IDF):
 *   idf.py set-target esp32
 *   idf.py build flash monitor
 */

#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>

#include "driver/gpio.h"
#include "driver/i2c.h"
#include "esp_err.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

static const char *TAG = "ECOVANGUARD_MPU";

/* ================= HARDWARE PIN & I2C CONFIG ================= */
#define I2C_PORT_NUM         I2C_NUM_0
#define I2C_SDA_GPIO         GPIO_NUM_21
#define I2C_SCL_GPIO         GPIO_NUM_22
#define I2C_CLK_FREQ_HZ      400000
#define I2C_TIMEOUT_MS       50

#define STATUS_LED_GPIO      GPIO_NUM_2    /* Onboard ESP32 DevKit LED / strobe trigger */
#define BUZZER_GPIO          GPIO_NUM_25   /* Optional piezo buzzer */

/* ================= MPU6050 REGISTER MAP ====================== */
#define MPU6050_ADDR         0x68
#define MPU6050_REG_CONFIG   0x1A
#define MPU6050_REG_ACC_CFG  0x1C
#define MPU6050_REG_ACC_XOUT 0x3B
#define MPU6050_REG_PWR_MGMT 0x6B
#define MPU6050_REG_WHO_AM_I 0x75

/* +/-16g full-scale: AFS_SEL = 3 (0x18), 2048 LSB/g */
#define MPU6050_ACCEL_16G    0x18
#define MPU6050_LSB_PER_G    2048.0f
#define GRAVITY_MS2          9.80665f
/* Digital Low-Pass Filter = 21 Hz accel bandwidth (DLPF_CFG = 4) */
#define MPU6050_DLPF_21HZ    0x04

/* ================= CONFIGURABLE DETECTION PARAMS ============= */
#define SAMPLE_INTERVAL_MS   20U    /* ~50 Hz non-blocking poll */
#define TELEMETRY_MS         2000U

#define HIT_THRESHOLD_G      3.0f
#define HIT_COOLDOWN_MS      500U

#define TILT_ANGLE_DEG       40.0f
#define TILT_HOLD_MS         600U

/* ================= RUNTIME STATE ============================= */
static bool     s_mpu_ready         = false;
static uint64_t s_last_sample_ms    = 0;
static uint64_t s_last_telemetry_ms = 0;
static uint64_t s_last_hit_alert_ms = 0;
static bool     s_hit_primed        = false;

static bool     s_tilt_timing       = false;
static bool     s_tilt_latched      = false;
static uint64_t s_tilt_start_ms     = 0;

static float    s_ax = 0.0f, s_ay = 0.0f, s_az = 1.0f;
static float    s_total_g = 1.0f, s_tilt_deg = 0.0f;

static uint64_t s_buzzer_until_ms   = 0;
static uint64_t s_led_blink_ms      = 0;
static bool     s_led_state         = false;

/* ================= HELPERS =================================== */
static inline uint64_t now_ms(void) {
    return (uint64_t)(esp_timer_get_time() / 1000ULL);
}

static inline float clampf(float val, float lo, float hi) {
    if (val < lo) return lo;
    if (val > hi) return hi;
    return val;
}

static esp_err_t mpu_write_reg(uint8_t reg, uint8_t value) {
    uint8_t buf[2] = { reg, value };
    return i2c_master_write_to_device(
        I2C_PORT_NUM, MPU6050_ADDR, buf, sizeof(buf), pdMS_TO_TICKS(I2C_TIMEOUT_MS)
    );
}

static esp_err_t mpu_read_regs(uint8_t start_reg, uint8_t *out, size_t len) {
    return i2c_master_write_read_device(
        I2C_PORT_NUM, MPU6050_ADDR, &start_reg, 1, out, len, pdMS_TO_TICKS(I2C_TIMEOUT_MS)
    );
}

/* ================= I2C & MPU6050 INIT ======================== */
static esp_err_t i2c_bus_init(void) {
    i2c_config_t conf = {
        .mode = I2C_MODE_MASTER,
        .sda_io_num = I2C_SDA_GPIO,
        .scl_io_num = I2C_SCL_GPIO,
        .sda_pullup_en = GPIO_PULLUP_ENABLE,
        .scl_pullup_en = GPIO_PULLUP_ENABLE,
        .master.clk_speed = I2C_CLK_FREQ_HZ,
        .clk_flags = 0,
    };
    esp_err_t err = i2c_param_config(I2C_PORT_NUM, &conf);
    if (err != ESP_OK) return err;
    return i2c_driver_install(I2C_PORT_NUM, conf.mode, 0, 0, 0);
}

static esp_err_t mpu6050_init(void) {
    uint8_t who_am_i = 0;
    esp_err_t err = mpu_read_regs(MPU6050_REG_WHO_AM_I, &who_am_i, 1);
    if (err != ESP_OK || who_am_i != MPU6050_ADDR) {
        ESP_LOGE(TAG, "MPU6050 not found (err=%s, WHO_AM_I=0x%02X)", esp_err_to_name(err), who_am_i);
        return ESP_FAIL;
    }

    /* Wake from sleep mode */
    if ((err = mpu_write_reg(MPU6050_REG_PWR_MGMT, 0x00)) != ESP_OK) return err;
    /* Set DLPF bandwidth to 21 Hz */
    if ((err = mpu_write_reg(MPU6050_REG_CONFIG, MPU6050_DLPF_21HZ)) != ESP_OK) return err;
    /* Set accelerometer full-scale range to +/-16g */
    if ((err = mpu_write_reg(MPU6050_REG_ACC_CFG, MPU6050_ACCEL_16G)) != ESP_OK) return err;

    ESP_LOGI(TAG, "MPU6050 ready (I2C SDA=%d SCL=%d, Range=+/-16g, DLPF=21Hz, Rate=~50Hz)",
             I2C_SDA_GPIO, I2C_SCL_GPIO);
    return ESP_OK;
}

/* ================= INTEGRATION HOOKS ========================= */
/* Plug your existing Wi-Fi / MQTT / HTTP / Webhook calls into these functions. */
static void send_dashboard_event(const char *event_type, const char *severity,
                                 float total_g, float tilt_deg, uint64_t ts_ms) {
    printf("{\"pole\":\"EV-NH275-06\",\"event\":\"%s\",\"severity\":\"%s\","
           "\"totalG\":%.2f,\"tiltDeg\":%.1f,\"uptimeMs\":%llu}\n",
           event_type, severity, total_g, tilt_deg, (unsigned long long)ts_ms);
}

static void on_hit_accident_alert(float total_g, float tilt_deg, uint64_t ts_ms) {
    ESP_LOGW(TAG, "[ALERT: HIT/ACCIDENT] totalG=%.2fg (> %.2fg), tilt=%.1f deg",
             total_g, HIT_THRESHOLD_G, tilt_deg);
    s_buzzer_until_ms = ts_ms + 350ULL; /* Non-blocking 350ms buzzer chirp */
    send_dashboard_event("HIT_ACCIDENT", "CRITICAL", total_g, tilt_deg, ts_ms);
}

static void on_tilt_alert(float total_g, float tilt_deg, uint64_t held_ms, uint64_t ts_ms) {
    ESP_LOGW(TAG, "[ALERT: TILT] Sustained tilt=%.1f deg (> %.1f deg) held %llu ms",
             tilt_deg, TILT_ANGLE_DEG, (unsigned long long)held_ms);
    send_dashboard_event("SUSTAINED_TILT", "CRITICAL", total_g, tilt_deg, ts_ms);
}

static void on_tilt_cleared(float total_g, float tilt_deg, uint64_t ts_ms) {
    ESP_LOGI(TAG, "[INFO: TILT CLEARED] Upright again: tilt=%.1f deg (<= %.1f deg)",
             tilt_deg, TILT_ANGLE_DEG);
    send_dashboard_event("TILT_CLEARED", "RESOLVED", total_g, tilt_deg, ts_ms);
}

static void on_telemetry_tick(void) {
    ESP_LOGI(TAG, "ax=%.2fg ay=%.2fg az=%.2fg | totalG=%.2fg | tilt=%.1f deg | tiltLatched=%s",
             s_ax, s_ay, s_az, s_total_g, s_tilt_deg, s_tilt_latched ? "YES" : "NO");
}

/* ================= NON-BLOCKING INDICATORS =================== */
static void service_indicators(uint64_t ts_ms) {
    if (s_buzzer_until_ms > 0 && ts_ms >= s_buzzer_until_ms) {
        gpio_set_level(BUZZER_GPIO, 0);
        s_buzzer_until_ms = 0;
    } else if (s_buzzer_until_ms > 0) {
        gpio_set_level(BUZZER_GPIO, 1);
    }

    if (s_tilt_latched) {
        if (ts_ms - s_led_blink_ms >= 200ULL) {
            s_led_blink_ms = ts_ms;
            s_led_state = !s_led_state;
            gpio_set_level(STATUS_LED_GPIO, s_led_state ? 1 : 0);
        }
    } else if (s_buzzer_until_ms > 0) {
        gpio_set_level(STATUS_LED_GPIO, 1);
    } else {
        gpio_set_level(STATUS_LED_GPIO, 0);
        s_led_state = false;
    }
}

/* ================= SENSOR SAMPLING & MATH ==================== */
static void sample_mpu6050(uint64_t ts_ms) {
    if (!s_mpu_ready) return;

    uint8_t raw[6] = {0};
    if (mpu_read_regs(MPU6050_REG_ACC_XOUT, raw, sizeof(raw)) != ESP_OK) {
        ESP_LOGW(TAG, "I2C read failed");
        return;
    }

    int16_t rx = (int16_t)((raw[0] << 8) | raw[1]);
    int16_t ry = (int16_t)((raw[2] << 8) | raw[3]);
    int16_t rz = (int16_t)((raw[4] << 8) | raw[5]);

    /* Convert raw -> m/s^2 -> g-force (a / 9.80665) */
    float ax_ms2 = ((float)rx / MPU6050_LSB_PER_G) * GRAVITY_MS2;
    float ay_ms2 = ((float)ry / MPU6050_LSB_PER_G) * GRAVITY_MS2;
    float az_ms2 = ((float)rz / MPU6050_LSB_PER_G) * GRAVITY_MS2;

    float ax = ax_ms2 / GRAVITY_MS2;
    float ay = ay_ms2 / GRAVITY_MS2;
    float az = az_ms2 / GRAVITY_MS2;

    /* Total acceleration magnitude */
    float total_g = sqrtf(ax * ax + ay * ay + az * az);

    /* Tilt angle from vertical (flat mount, Z-axis up) */
    float tilt_angle = 0.0f;
    if (total_g > 0.001f) {
        tilt_angle = acosf(clampf(az / total_g, -1.0f, 1.0f)) * (180.0f / (float)M_PI);
    }

    s_ax = ax;
    s_ay = ay;
    s_az = az;
    s_total_g = total_g;
    s_tilt_deg = tilt_angle;

    /* 1) HIT / ACCIDENT ALERT (immediate, 500 ms non-blocking cooldown) */
    if (total_g > HIT_THRESHOLD_G) {
        if (!s_hit_primed || (ts_ms - s_last_hit_alert_ms >= HIT_COOLDOWN_MS)) {
            s_last_hit_alert_ms = ts_ms;
            s_hit_primed = true;
            on_hit_accident_alert(total_g, tilt_angle, ts_ms);
        }
    }

    /* 2) TILT ALERT (sustained > 40.0 deg for >= 600 ms, resets below 40 deg) */
    if (tilt_angle > TILT_ANGLE_DEG) {
        if (!s_tilt_timing) {
            s_tilt_timing = true;
            s_tilt_start_ms = ts_ms;
        } else if (!s_tilt_latched && (ts_ms - s_tilt_start_ms >= TILT_HOLD_MS)) {
            s_tilt_latched = true;
            on_tilt_alert(total_g, tilt_angle, ts_ms - s_tilt_start_ms, ts_ms);
        }
    } else {
        if (s_tilt_latched) {
            s_tilt_latched = false;
            on_tilt_cleared(total_g, tilt_angle, ts_ms);
        }
        s_tilt_timing = false;
        s_tilt_start_ms = 0;
    }
}

/* ================= MAIN TASK (ESP-IDF) ======================= */
void app_main(void) {
    /* Configure status LED & buzzer GPIOs */
    gpio_config_t io_conf = {
        .pin_bit_mask = (1ULL << STATUS_LED_GPIO) | (1ULL << BUZZER_GPIO),
        .mode = GPIO_MODE_OUTPUT,
        .pull_up_en = GPIO_PULLUP_DISABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_DISABLE,
    };
    gpio_config(&io_conf);
    gpio_set_level(STATUS_LED_GPIO, 0);
    gpio_set_level(BUZZER_GPIO, 0);

    if (i2c_bus_init() == ESP_OK && mpu6050_init() == ESP_OK) {
        s_mpu_ready = true;
    } else {
        s_mpu_ready = false;
        ESP_LOGE(TAG, "Continuing without MPU6050 — verify wiring (SDA=21, SCL=22, VCC=3.3V, GND=GND)");
    }

    /* Non-blocking main loop (~50 Hz sensor poll + FreeRTOS yield) */
    while (1) {
        uint64_t ts = now_ms();

        if (ts - s_last_sample_ms >= SAMPLE_INTERVAL_MS) {
            s_last_sample_ms = ts;
            sample_mpu6050(ts);
        }

        if (ts - s_last_telemetry_ms >= TELEMETRY_MS) {
            s_last_telemetry_ms = ts;
            on_telemetry_tick();
        }

        service_indicators(ts);

        /* Yield 1 tick (typically 10 ms at 100 Hz tick rate) so Wi-Fi/WDT stay responsive */
        vTaskDelay(1);
    }
}
