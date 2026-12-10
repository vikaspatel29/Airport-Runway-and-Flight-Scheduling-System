package com.airport.dto;

import com.airport.model.FlightPriority;
import com.airport.model.FlightStatus;
import com.airport.model.FlightType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public class FlightRequest {

    @NotBlank(message = "Flight number is required")
    @Size(max = 20, message = "Flight number must not exceed 20 characters")
    private String flightNumber;

    @NotBlank(message = "Airline name is required")
    @Size(max = 100, message = "Airline name must not exceed 100 characters")
    private String airline;

    @NotBlank(message = "Source airport code is required")
    @Size(max = 10, message = "Source airport code must not exceed 10 characters")
    private String source;

    @NotBlank(message = "Destination airport code is required")
    @Size(max = 10, message = "Destination airport code must not exceed 10 characters")
    private String destination;

    @NotNull(message = "Flight type (ARRIVAL or DEPARTURE) is required")
    private FlightType flightType;

    @NotNull(message = "Priority (EMERGENCY, HIGH, or NORMAL) is required")
    private FlightPriority priority;

    @NotNull(message = "Scheduled date and time is required")
    private LocalDateTime scheduledTime;

    @Min(value = 5, message = "Estimated duration must be at least 5 minutes")
    private Integer estimatedDuration = 20;

    private FlightStatus status;

    public String getFlightNumber() { return flightNumber; }
    public void setFlightNumber(String flightNumber) { this.flightNumber = flightNumber; }

    public String getAirline() { return airline; }
    public void setAirline(String airline) { this.airline = airline; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getDestination() { return destination; }
    public void setDestination(String destination) { this.destination = destination; }

    public FlightType getFlightType() { return flightType; }
    public void setFlightType(FlightType flightType) { this.flightType = flightType; }

    public FlightPriority getPriority() { return priority; }
    public void setPriority(FlightPriority priority) { this.priority = priority; }

    public LocalDateTime getScheduledTime() { return scheduledTime; }
    public void setScheduledTime(LocalDateTime scheduledTime) { this.scheduledTime = scheduledTime; }

    public Integer getEstimatedDuration() { return estimatedDuration; }
    public void setEstimatedDuration(Integer estimatedDuration) { this.estimatedDuration = estimatedDuration; }

    public FlightStatus getStatus() { return status; }
    public void setStatus(FlightStatus status) { this.status = status; }
}
