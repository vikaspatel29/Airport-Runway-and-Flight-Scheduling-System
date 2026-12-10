package com.airport.service;

import com.airport.dsa.FlightSorter;
import com.airport.dto.FlightRequest;
import com.airport.exception.DuplicateResourceException;
import com.airport.exception.ResourceNotFoundException;
import com.airport.model.Flight;
import com.airport.model.FlightStatus;
import com.airport.model.SchedulingHistory;
import com.airport.repository.FlightRepository;
import com.airport.repository.FlightScheduleRepository;
import com.airport.repository.SchedulingHistoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class FlightService {

    private final FlightRepository flightRepository;
    private final FlightScheduleRepository scheduleRepository;
    private final SchedulingHistoryRepository historyRepository;

    public FlightService(FlightRepository flightRepository,
                         FlightScheduleRepository scheduleRepository,
                         SchedulingHistoryRepository historyRepository) {
        this.flightRepository = flightRepository;
        this.scheduleRepository = scheduleRepository;
        this.historyRepository = historyRepository;
    }

    @Transactional(readOnly = true)
    public List<Flight> getAllFlights() {
        return FlightSorter.sortFlights(flightRepository.findAll());
    }

    @Transactional(readOnly = true)
    public Flight getFlightById(Long id) {
        return flightRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Flight not found with ID: " + id));
    }

    @Transactional
    public Flight createFlight(FlightRequest request) {
        String normalizedNumber = request.getFlightNumber().trim().toUpperCase();
        if (flightRepository.existsByFlightNumberIgnoreCase(normalizedNumber)) {
            throw new DuplicateResourceException("Flight number already exists: " + normalizedNumber);
        }
        if (request.getSource().trim().equalsIgnoreCase(request.getDestination().trim())) {
            throw new IllegalArgumentException("Source and destination airport codes must be different.");
        }

        long nextOrder = flightRepository.findMaxInsertionOrder() + 1;

        Flight flight = new Flight();
        flight.setFlightNumber(normalizedNumber);
        flight.setAirline(request.getAirline().trim());
        flight.setSource(request.getSource().trim().toUpperCase());
        flight.setDestination(request.getDestination().trim().toUpperCase());
        flight.setFlightType(request.getFlightType());
        flight.setPriority(request.getPriority());
        flight.setScheduledTime(request.getScheduledTime());
        flight.setEstimatedDuration(request.getEstimatedDuration() != null ? request.getEstimatedDuration() : 20);
        flight.setStatus(request.getStatus() != null ? request.getStatus() : FlightStatus.WAITING);
        flight.setInsertionOrder(nextOrder);

        Flight saved = flightRepository.save(flight);

        historyRepository.save(new SchedulingHistory(
                saved.getId(),
                saved.getFlightNumber(),
                null,
                null,
                "FLIGHT_REGISTERED",
                "NONE",
                "WAITING",
                "WAITING",
                String.format("Registered %s flight %s (%s -> %s) with %s priority",
                        saved.getFlightType(), saved.getFlightNumber(),
                        saved.getSource(), saved.getDestination(), saved.getPriority())
        ));

        return saved;
    }

    @Transactional
    public Flight updateFlight(Long id, FlightRequest request) {
        Flight existing = getFlightById(id);
        String previousStatus = existing.getStatus().name();
        String normalizedNumber = request.getFlightNumber().trim().toUpperCase();

        if (!existing.getFlightNumber().equalsIgnoreCase(normalizedNumber)
                && flightRepository.existsByFlightNumberIgnoreCase(normalizedNumber)) {
            throw new DuplicateResourceException("Flight number already exists: " + normalizedNumber);
        }
        if (request.getSource().trim().equalsIgnoreCase(request.getDestination().trim())) {
            throw new IllegalArgumentException("Source and destination airport codes must be different.");
        }

        existing.setFlightNumber(normalizedNumber);
        existing.setAirline(request.getAirline().trim());
        existing.setSource(request.getSource().trim().toUpperCase());
        existing.setDestination(request.getDestination().trim().toUpperCase());
        existing.setFlightType(request.getFlightType());
        existing.setPriority(request.getPriority());
        existing.setScheduledTime(request.getScheduledTime());
        existing.setEstimatedDuration(request.getEstimatedDuration() != null ? request.getEstimatedDuration() : 20);
        if (request.getStatus() != null) {
            existing.setStatus(request.getStatus());
        }

        Flight updated = flightRepository.save(existing);

        historyRepository.save(new SchedulingHistory(
                updated.getId(),
                updated.getFlightNumber(),
                null,
                null,
                "FLIGHT_UPDATED",
                previousStatus,
                updated.getStatus().name(),
                updated.getStatus().name(),
                "Updated flight details for " + updated.getFlightNumber()
        ));

        return updated;
    }

    @Transactional
    public void deleteFlight(Long id) {
        Flight existing = getFlightById(id);
        String previousStatus = existing.getStatus().name();
        scheduleRepository.findByFlightId(id).ifPresent(schedule -> {
            throw new IllegalArgumentException(
                    "Cannot delete flight " + existing.getFlightNumber() + " while it has a runway schedule record. Release/complete the schedule first.");
        });

        flightRepository.delete(existing);

        historyRepository.save(new SchedulingHistory(
                id,
                existing.getFlightNumber(),
                null,
                null,
                "FLIGHT_DELETED",
                previousStatus,
                "DELETED",
                "CANCELLED",
                "Deleted flight " + existing.getFlightNumber() + " from registry"
        ));
    }

    @Transactional
    public Flight cancelFlight(Long id) {
        Flight existing = getFlightById(id);
        String previousStatus = existing.getStatus().name();

        if (existing.getStatus() == FlightStatus.COMPLETED) {
            throw new IllegalArgumentException("Completed flight " + existing.getFlightNumber() + " cannot be cancelled.");
        }
        if (existing.getStatus() == FlightStatus.CANCELLED) {
            throw new IllegalArgumentException("Flight " + existing.getFlightNumber() + " is already cancelled.");
        }
        if (existing.getStatus() == FlightStatus.SCHEDULED
                || scheduleRepository.existsByFlightIdAndSchedulingStatus(id, com.airport.model.SchedulingStatus.ACTIVE)) {
            throw new IllegalArgumentException(
                    "Cannot cancel flight " + existing.getFlightNumber() + " while actively assigned to a runway. Release the runway assignment first.");
        }

        existing.setStatus(FlightStatus.CANCELLED);
        Flight saved = flightRepository.save(existing);

        historyRepository.save(new SchedulingHistory(
                saved.getId(),
                saved.getFlightNumber(),
                null,
                null,
                "FLIGHT_CANCELLED",
                previousStatus,
                "CANCELLED",
                "CANCELLED",
                "Cancelled waiting flight " + saved.getFlightNumber() + " and removed from scheduling queue"
        ));

        return saved;
    }

    @Transactional
    public Flight rescheduleFlight(Long id, com.airport.dto.RescheduleRequest request) {
        Flight existing = getFlightById(id);
        String previousStatus = existing.getStatus().name();

        if (existing.getStatus() == FlightStatus.COMPLETED) {
            throw new IllegalArgumentException("Completed flight " + existing.getFlightNumber() + " cannot be rescheduled.");
        }
        if (scheduleRepository.existsByFlightIdAndSchedulingStatus(id, com.airport.model.SchedulingStatus.ACTIVE)) {
            throw new IllegalArgumentException(
                    "Flight " + existing.getFlightNumber() + " already has an active runway assignment. Complete or release it before rescheduling.");
        }

        existing.setScheduledTime(request.getScheduledTime());
        if (request.getPriority() != null) {
            existing.setPriority(request.getPriority());
        }
        if (request.getEstimatedDuration() != null && request.getEstimatedDuration() >= 5) {
            existing.setEstimatedDuration(request.getEstimatedDuration());
        }
        existing.setStatus(FlightStatus.WAITING);

        Flight updated = flightRepository.save(existing);

        historyRepository.save(new SchedulingHistory(
                updated.getId(),
                updated.getFlightNumber(),
                null,
                null,
                "FLIGHT_RESCHEDULED",
                previousStatus,
                "WAITING",
                "WAITING",
                String.format("Rescheduled %s to %s (%s priority) and re-indexed in PriorityQueue",
                        updated.getFlightNumber(), updated.getScheduledTime(), updated.getPriority())
        ));

        return updated;
    }
}
