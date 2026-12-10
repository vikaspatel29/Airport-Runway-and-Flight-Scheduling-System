package com.airport.dto;

import com.airport.model.FlightPriority;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public class RescheduleRequest {

    @NotNull(message = "New scheduled date and time is required")
    private LocalDateTime scheduledTime;

    private FlightPriority priority;

    @Min(value = 5, message = "Estimated duration must be at least 5 minutes")
    private Integer estimatedDuration;

    public LocalDateTime getScheduledTime() { return scheduledTime; }
    public void setScheduledTime(LocalDateTime scheduledTime) { this.scheduledTime = scheduledTime; }

    public FlightPriority getPriority() { return priority; }
    public void setPriority(FlightPriority priority) { this.priority = priority; }

    public Integer getEstimatedDuration() { return estimatedDuration; }
    public void setEstimatedDuration(Integer estimatedDuration) { this.estimatedDuration = estimatedDuration; }
}
