package com.airport.exception;

import com.airport.model.Runway;
import java.util.Collections;
import java.util.List;

public class SchedulingConflictException extends RuntimeException {

    private final List<Runway> suggestedRunways;

    public SchedulingConflictException(String message) {
        super(message);
        this.suggestedRunways = Collections.emptyList();
    }

    public SchedulingConflictException(String message, List<Runway> suggestedRunways) {
        super(message);
        this.suggestedRunways = suggestedRunways != null ? suggestedRunways : Collections.emptyList();
    }

    public List<Runway> getSuggestedRunways() {
        return suggestedRunways;
    }
}
