package com.airport.dto;

import com.airport.model.FlightPriority;
import com.airport.model.FlightType;

import java.time.LocalDateTime;

public class TimelineEntryDto {

    private Long flightId;
    private String flightNumber;
    private String airline;
    private String source;
    private String destination;
    private FlightType flightType;
    private FlightPriority priority;
    private String runwayName;
    private Long runwayId;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private String status;

    public Long getFlightId() { return flightId; }
    public void setFlightId(Long flightId) { this.flightId = flightId; }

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

    public String getRunwayName() { return runwayName; }
    public void setRunwayName(String runwayName) { this.runwayName = runwayName; }

    public Long getRunwayId() { return runwayId; }
    public void setRunwayId(Long runwayId) { this.runwayId = runwayId; }

    public LocalDateTime getStartTime() { return startTime; }
    public void setStartTime(LocalDateTime startTime) { this.startTime = startTime; }

    public LocalDateTime getEndTime() { return endTime; }
    public void setEndTime(LocalDateTime endTime) { this.endTime = endTime; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
