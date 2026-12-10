package com.airport.dto;

import jakarta.validation.constraints.NotNull;

public class ManualAssignmentRequest {

    @NotNull(message = "Flight ID is required")
    private Long flightId;

    @NotNull(message = "Runway ID is required")
    private Long runwayId;

    public Long getFlightId() { return flightId; }
    public void setFlightId(Long flightId) { this.flightId = flightId; }

    public Long getRunwayId() { return runwayId; }
    public void setRunwayId(Long runwayId) { this.runwayId = runwayId; }
}
