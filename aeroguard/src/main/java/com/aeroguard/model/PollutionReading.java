package com.aeroguard.model;

import com.aeroguard.exception.InvalidReadingException;
import com.aeroguard.model.enums.AQICategory;
import com.aeroguard.model.enums.PollutantType;

import java.time.LocalDateTime;

/**
 * Represents a multi-pollutant environmental reading including meteorological metrics
 * (temperature and humidity) and derived AQI fields.
 */
public class PollutionReading extends BaseEntity {

    private long stationId;
    private Long sensorId;
    private double pm25;
    private double pm10;
    private double no2;
    private double so2;
    private double co;
    private double o3;
    private double temperature;
    private double humidity;
    private int aqiValue;
    private AQICategory aqiCategory;
    private PollutantType dominantPollutant;
    private boolean simulated;
    private Long recordedBy;
    private LocalDateTime recordedAt;

    public PollutionReading() {
        super();
        this.recordedAt = LocalDateTime.now();
    }

    public PollutionReading(long stationId, Long sensorId,
                            double pm25, double pm10, double no2, double so2, double co, double o3,
                            double temperature, double humidity, boolean simulated, Long recordedBy) {
        this(0L, stationId, sensorId, pm25, pm10, no2, so2, co, o3, temperature, humidity,
                0, AQICategory.GOOD, PollutantType.PM2_5, simulated, recordedBy, LocalDateTime.now());
    }

    public PollutionReading(long id, long stationId, Long sensorId,
                            double pm25, double pm10, double no2, double so2, double co, double o3,
                            double temperature, double humidity,
                            int aqiValue, AQICategory aqiCategory, PollutantType dominantPollutant,
                            boolean simulated, Long recordedBy, LocalDateTime recordedAt) {
        super(id, recordedAt);
        this.stationId = stationId;
        this.sensorId = sensorId;
        this.pm25 = pm25;
        this.pm10 = pm10;
        this.no2 = no2;
        this.so2 = so2;
        this.co = co;
        this.o3 = o3;
        this.temperature = temperature;
        this.humidity = humidity;
        this.aqiValue = aqiValue;
        this.aqiCategory = aqiCategory;
        this.dominantPollutant = dominantPollutant;
        this.simulated = simulated;
        this.recordedBy = recordedBy;
        this.recordedAt = recordedAt != null ? recordedAt : LocalDateTime.now();
    }

    @Override
    public void validate() throws InvalidReadingException {
        if (stationId <= 0) {
            throw new InvalidReadingException("A valid monitoring station must be selected.");
        }
        validatePollutant(PollutantType.PM2_5, pm25);
        validatePollutant(PollutantType.PM10, pm10);
        validatePollutant(PollutantType.NO2, no2);
        validatePollutant(PollutantType.SO2, so2);
        validatePollutant(PollutantType.CO, co);
        validatePollutant(PollutantType.O3, o3);
        if (Double.isNaN(temperature) || temperature < -50.0 || temperature > 70.0) {
            throw new InvalidReadingException("Temperature must be between -50 C and 70 C.");
        }
        if (Double.isNaN(humidity) || humidity < 0.0 || humidity > 100.0) {
            throw new InvalidReadingException("Humidity must be between 0% and 100%.");
        }
    }

    private void validatePollutant(PollutantType type, double value) throws InvalidReadingException {
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            throw new InvalidReadingException(type.getDisplayName() + " must be a valid finite number.");
        }
        if (value < 0.0) {
            throw new InvalidReadingException(type.getDisplayName() + " cannot be negative.");
        }
        if (value > type.getMaxValidConcentration()) {
            throw new InvalidReadingException(type.getDisplayName() + " exceeds maximum valid limit of "
                    + type.getMaxValidConcentration() + " " + type.getUnit() + ".");
        }
    }

    public double getConcentration(PollutantType type) {
        switch (type) {
            case PM2_5:
                return pm25;
            case PM10:
                return pm10;
            case NO2:
                return no2;
            case SO2:
                return so2;
            case CO:
                return co;
            case O3:
                return o3;
            default:
                return 0.0;
        }
    }

    public long getStationId() {
        return stationId;
    }

    public void setStationId(long stationId) {
        this.stationId = stationId;
    }

    public Long getSensorId() {
        return sensorId;
    }

    public void setSensorId(Long sensorId) {
        this.sensorId = sensorId;
    }

    public double getPm25() {
        return pm25;
    }

    public void setPm25(double pm25) {
        this.pm25 = pm25;
    }

    public double getPm10() {
        return pm10;
    }

    public void setPm10(double pm10) {
        this.pm10 = pm10;
    }

    public double getNo2() {
        return no2;
    }

    public void setNo2(double no2) {
        this.no2 = no2;
    }

    public double getSo2() {
        return so2;
    }

    public void setSo2(double so2) {
        this.so2 = so2;
    }

    public double getCo() {
        return co;
    }

    public void setCo(double co) {
        this.co = co;
    }

    public double getO3() {
        return o3;
    }

    public void setO3(double o3) {
        this.o3 = o3;
    }

    public double getTemperature() {
        return temperature;
    }

    public void setTemperature(double temperature) {
        this.temperature = temperature;
    }

    public double getHumidity() {
        return humidity;
    }

    public void setHumidity(double humidity) {
        this.humidity = humidity;
    }

    public int getAqiValue() {
        return aqiValue;
    }

    public void setAqiValue(int aqiValue) {
        this.aqiValue = aqiValue;
    }

    public AQICategory getAqiCategory() {
        return aqiCategory;
    }

    public void setAqiCategory(AQICategory aqiCategory) {
        this.aqiCategory = aqiCategory;
    }

    public PollutantType getDominantPollutant() {
        return dominantPollutant;
    }

    public void setDominantPollutant(PollutantType dominantPollutant) {
        this.dominantPollutant = dominantPollutant;
    }

    public boolean isSimulated() {
        return simulated;
    }

    public void setSimulated(boolean simulated) {
        this.simulated = simulated;
    }

    public Long getRecordedBy() {
        return recordedBy;
    }

    public void setRecordedBy(Long recordedBy) {
        this.recordedBy = recordedBy;
    }

    public LocalDateTime getRecordedAt() {
        return recordedAt;
    }

    public void setRecordedAt(LocalDateTime recordedAt) {
        this.recordedAt = recordedAt;
    }
}
