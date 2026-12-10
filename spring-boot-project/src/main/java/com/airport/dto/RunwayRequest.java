package com.airport.dto;

import com.airport.model.RunwayStatus;
import com.airport.model.RunwayType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class RunwayRequest {

    @NotBlank(message = "Runway name is required")
    @Size(max = 50, message = "Runway name must not exceed 50 characters")
    private String runwayName;

    @NotNull(message = "Runway type is required")
    private RunwayType runwayType;

    private RunwayStatus status = RunwayStatus.AVAILABLE;

    public String getRunwayName() { return runwayName; }
    public void setRunwayName(String runwayName) { this.runwayName = runwayName; }

    public RunwayType getRunwayType() { return runwayType; }
    public void setRunwayType(RunwayType runwayType) { this.runwayType = runwayType; }

    public RunwayStatus getStatus() { return status; }
    public void setStatus(RunwayStatus status) { this.status = status; }
}
