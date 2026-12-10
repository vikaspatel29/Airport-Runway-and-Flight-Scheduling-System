package com.airport.model;

public enum FlightPriority {
    EMERGENCY(1),
    HIGH(2),
    NORMAL(3);

    private final int rank;

    FlightPriority(int rank) {
        this.rank = rank;
    }

    public int getRank() {
        return rank;
    }
}
