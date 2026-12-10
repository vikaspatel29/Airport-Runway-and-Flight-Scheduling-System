package com.airport.dto;

import com.airport.model.FlightSchedule;

public class SchedulingResultDto {

    private boolean success;
    private String message;
    private FlightSchedule assignment;

    public SchedulingResultDto() {}

    public SchedulingResultDto(boolean success, String message, FlightSchedule assignment) {
        this.success = success;
        this.message = message;
        this.assignment = assignment;
    }

    public boolean isSuccess() { return success; }
    public void setSuccess(boolean success) { this.success = success; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public FlightSchedule getAssignment() { return assignment; }
    public void setAssignment(FlightSchedule assignment) { this.assignment = assignment; }
}
