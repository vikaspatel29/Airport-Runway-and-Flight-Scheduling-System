package com.airport.exception;

public class NoAvailableRunwayException extends RuntimeException {
    public NoAvailableRunwayException(String message) {
        super(message);
    }
}
