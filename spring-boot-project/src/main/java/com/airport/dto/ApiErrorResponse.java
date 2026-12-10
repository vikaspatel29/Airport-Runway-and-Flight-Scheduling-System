package com.airport.dto;

import com.airport.model.Runway;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class ApiErrorResponse {

    private LocalDateTime timestamp;
    private int status;
    private String error;
    private String message;
    private Map<String, String> validationErrors;
    private List<Runway> suggestedRunways;

    public ApiErrorResponse(int status, String error, String message) {
        this.timestamp = LocalDateTime.now();
        this.status = status;
        this.error = error;
        this.message = message;
    }

    public ApiErrorResponse(int status, String error, String message, Map<String, String> validationErrors) {
        this(status, error, message);
        this.validationErrors = validationErrors;
    }

    public ApiErrorResponse(int status, String error, String message, List<Runway> suggestedRunways) {
        this(status, error, message);
        this.suggestedRunways = suggestedRunways;
    }

    public LocalDateTime getTimestamp() { return timestamp; }
    public int getStatus() { return status; }
    public String getError() { return error; }
    public String getMessage() { return message; }
    public Map<String, String> getValidationErrors() { return validationErrors; }
    public List<Runway> getSuggestedRunways() { return suggestedRunways; }
}
