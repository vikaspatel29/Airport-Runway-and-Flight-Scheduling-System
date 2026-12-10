package com.airport.dto;

import com.airport.model.Runway;
import java.util.List;

public class ConflictCheckResponseDto {

    private boolean conflict;
    private String message;
    private List<Runway> suggestedRunways;

    public ConflictCheckResponseDto() {}

    public ConflictCheckResponseDto(boolean conflict, String message, List<Runway> suggestedRunways) {
        this.conflict = conflict;
        this.message = message;
        this.suggestedRunways = suggestedRunways;
    }

    public boolean isConflict() { return conflict; }
    public void setConflict(boolean conflict) { this.conflict = conflict; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public List<Runway> getSuggestedRunways() { return suggestedRunways; }
    public void setSuggestedRunways(List<Runway> suggestedRunways) { this.suggestedRunways = suggestedRunways; }
}
