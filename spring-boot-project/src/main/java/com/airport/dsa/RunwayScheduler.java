package com.airport.dsa;

import com.airport.model.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Greedy Runway Scheduling & Conflict Detection Algorithm.
 *
 * Uses:
 * - FlightPriorityQueue (Min-Heap) for priority extraction
 * - HashMap<Long, List<FlightSchedule>> for O(1) runway schedule indexing
 * - Interval Overlap Detection with configurable turnaround buffer
 *
 * Time Complexity: O(n log n + s + n * r * k)
 *   where n = waiting flights, r = runways, s = active schedules, k = max schedules per runway
 * Space Complexity: O(n + s)
 */
public class RunwayScheduler {

    public static class AllocationDecision {
        private final boolean assigned;
        private final Flight flight;
        private final Runway runway;
        private final LocalDateTime startTime;
        private final LocalDateTime endTime;
        private final String message;
        private final List<Runway> suggestedRunways;

        public AllocationDecision(boolean assigned, Flight flight, Runway runway,
                                  LocalDateTime startTime, LocalDateTime endTime, String message) {
            this(assigned, flight, runway, startTime, endTime, message, List.of());
        }

        public AllocationDecision(boolean assigned, Flight flight, Runway runway,
                                  LocalDateTime startTime, LocalDateTime endTime,
                                  String message, List<Runway> suggestedRunways) {
            this.assigned = assigned;
            this.flight = flight;
            this.runway = runway;
            this.startTime = startTime;
            this.endTime = endTime;
            this.message = message;
            this.suggestedRunways = suggestedRunways != null ? suggestedRunways : List.of();
        }

        public boolean isAssigned() { return assigned; }
        public Flight getFlight() { return flight; }
        public Runway getRunway() { return runway; }
        public LocalDateTime getStartTime() { return startTime; }
        public LocalDateTime getEndTime() { return endTime; }
        public String getMessage() { return message; }
        public List<Runway> getSuggestedRunways() { return suggestedRunways; }
    }

    public static class ConflictEvaluation {
        private final boolean conflict;
        private final String reason;
        private final FlightSchedule conflictingSchedule;
        private final List<Runway> suggestedRunways;

        public ConflictEvaluation(boolean conflict, String reason,
                                  FlightSchedule conflictingSchedule,
                                  List<Runway> suggestedRunways) {
            this.conflict = conflict;
            this.reason = reason;
            this.conflictingSchedule = conflictingSchedule;
            this.suggestedRunways = suggestedRunways != null ? suggestedRunways : List.of();
        }

        public boolean isConflict() { return conflict; }
        public String getReason() { return reason; }
        public FlightSchedule getConflictingSchedule() { return conflictingSchedule; }
        public List<Runway> getSuggestedRunways() { return suggestedRunways; }
    }

    /**
     * Indexes active schedules by runway ID using a HashMap for O(1) lookup.
     */
    public Map<Long, List<FlightSchedule>> indexActiveSchedulesByRunway(List<FlightSchedule> activeSchedules) {
        Map<Long, List<FlightSchedule>> map = new HashMap<>();
        if (activeSchedules == null) {
            return map;
        }
        for (FlightSchedule schedule : activeSchedules) {
            if (schedule.getSchedulingStatus() == SchedulingStatus.ACTIVE && schedule.getRunway() != null) {
                map.computeIfAbsent(schedule.getRunway().getId(), k -> new ArrayList<>()).add(schedule);
            }
        }
        return map;
    }

    /**
     * Checks whether a runway type can serve the given flight type and priority.
     */
    public boolean isRunwayCompatible(Runway runway, Flight flight) {
        if (runway == null || flight == null) {
            return false;
        }
        RunwayType rType = runway.getRunwayType();
        FlightType fType = flight.getFlightType();

        return switch (rType) {
            case MIXED -> true;
            case ARRIVAL -> fType == FlightType.ARRIVAL;
            case DEPARTURE -> fType == FlightType.DEPARTURE;
            case EMERGENCY -> flight.getPriority() == FlightPriority.EMERGENCY;
        };
    }

    /**
     * Checks whether a runway is operationally available (not OCCUPIED and not in MAINTENANCE)
     * and has no overlapping active schedule within the turnaround buffer window.
     */
    public boolean isRunwayAvailableForFlight(
            Runway runway,
            Flight flight,
            List<FlightSchedule> activeSchedulesForRunway,
            int turnaroundBufferMinutes) {

        if (runway.getStatus() == RunwayStatus.MAINTENANCE || runway.getStatus() == RunwayStatus.OCCUPIED) {
            return false;
        }
        if (!isRunwayCompatible(runway, flight)) {
            return false;
        }

        LocalDateTime reqStart = flight.getScheduledTime();
        int duration = flight.getEstimatedDuration() != null ? flight.getEstimatedDuration() : 20;
        LocalDateTime reqEnd = reqStart.plusMinutes(duration);

        return !hasTimeConflict(reqStart, reqEnd, activeSchedulesForRunway, turnaroundBufferMinutes);
    }

    /**
     * Interval overlap detection with turnaround buffer B:
     * Conflict exists iff reqStart < existingEnd + B AND reqEnd + B > existingStart
     */
    public boolean hasTimeConflict(
            LocalDateTime reqStart,
            LocalDateTime reqEnd,
            List<FlightSchedule> existingSchedules,
            int turnaroundBufferMinutes) {
        return findConflictingSchedule(reqStart, reqEnd, existingSchedules, turnaroundBufferMinutes).isPresent();
    }

    public Optional<FlightSchedule> findConflictingSchedule(
            LocalDateTime reqStart,
            LocalDateTime reqEnd,
            List<FlightSchedule> existingSchedules,
            int turnaroundBufferMinutes) {

        if (existingSchedules == null || existingSchedules.isEmpty()) {
            return Optional.empty();
        }

        LocalDateTime reqEndWithBuffer = reqEnd.plusMinutes(turnaroundBufferMinutes);
        for (FlightSchedule existing : existingSchedules) {
            if (existing.getSchedulingStatus() != SchedulingStatus.ACTIVE) {
                continue;
            }
            LocalDateTime existingStart = existing.getEstimatedStartTime();
            LocalDateTime existingEndWithBuffer = existing.getEstimatedEndTime().plusMinutes(turnaroundBufferMinutes);

            if (reqStart.isBefore(existingEndWithBuffer) && reqEndWithBuffer.isAfter(existingStart)) {
                return Optional.of(existing);
            }
        }
        return Optional.empty();
    }

    /**
     * Validates a specific runway assignment for a flight and returns alternative compatible
     * available runways when a conflict or status restriction occurs.
     */
    public ConflictEvaluation evaluateAssignment(
            Flight flight,
            Runway targetRunway,
            List<Runway> allRunways,
            List<FlightSchedule> activeSchedules,
            int turnaroundBufferMinutes) {

        Map<Long, List<FlightSchedule>> schedulesByRunway = indexActiveSchedulesByRunway(activeSchedules);
        List<Runway> suggestions = suggestAlternativeRunways(
                flight, targetRunway.getId(), allRunways, schedulesByRunway, turnaroundBufferMinutes);

        if (targetRunway.getStatus() == RunwayStatus.MAINTENANCE) {
            return new ConflictEvaluation(true,
                    String.format("Runway %s is currently under MAINTENANCE.", targetRunway.getRunwayName()),
                    null, suggestions);
        }

        if (!isRunwayCompatible(targetRunway, flight)) {
            return new ConflictEvaluation(true,
                    String.format("Runway %s (%s) is incompatible with %s (%s %s).",
                            targetRunway.getRunwayName(), targetRunway.getRunwayType(),
                            flight.getFlightNumber(), flight.getPriority(), flight.getFlightType()),
                    null, suggestions);
        }

        LocalDateTime reqStart = flight.getScheduledTime();
        int duration = flight.getEstimatedDuration() != null ? flight.getEstimatedDuration() : 20;
        LocalDateTime reqEnd = reqStart.plusMinutes(duration);

        List<FlightSchedule> runwaySchedules = schedulesByRunway.getOrDefault(targetRunway.getId(), List.of());
        Optional<FlightSchedule> overlapping = findConflictingSchedule(
                reqStart, reqEnd, runwaySchedules, turnaroundBufferMinutes);

        if (overlapping.isPresent()) {
            FlightSchedule conflict = overlapping.get();
            return new ConflictEvaluation(true,
                    String.format("Time conflict on %s: %s occupies %s to %s (includes %d-min turnaround buffer).",
                            targetRunway.getRunwayName(),
                            conflict.getFlight().getFlightNumber(),
                            conflict.getEstimatedStartTime().toLocalTime(),
                            conflict.getEstimatedEndTime().plusMinutes(turnaroundBufferMinutes).toLocalTime(),
                            turnaroundBufferMinutes),
                    conflict, suggestions);
        }

        if (targetRunway.getStatus() == RunwayStatus.OCCUPIED) {
            return new ConflictEvaluation(true,
                    String.format("Runway %s is currently OCCUPIED by another active operation.", targetRunway.getRunwayName()),
                    null, suggestions);
        }

        return new ConflictEvaluation(false,
                String.format("Runway %s is clear and compatible for %s.",
                        targetRunway.getRunwayName(), flight.getFlightNumber()),
                null, suggestions);
    }

    public List<Runway> suggestAlternativeRunways(
            Flight flight,
            Long excludedRunwayId,
            List<Runway> allRunways,
            Map<Long, List<FlightSchedule>> schedulesByRunway,
            int turnaroundBufferMinutes) {

        List<Runway> compatible = new ArrayList<>();
        for (Runway candidate : allRunways) {
            if (excludedRunwayId != null && excludedRunwayId.equals(candidate.getId())) {
                continue;
            }
            List<FlightSchedule> rSchedules = schedulesByRunway.getOrDefault(candidate.getId(), List.of());
            if (isRunwayAvailableForFlight(candidate, flight, rSchedules, turnaroundBufferMinutes)) {
                compatible.add(candidate);
            }
        }
        return compatible;
    }

    /**
     * Greedy Runway Selection:
     * Iterates through flights in PriorityQueue order, looks up active schedules in O(1) via HashMap,
     * and finds the first compatible & conflict-free available runway.
     * Prefers specialized runways (EMERGENCY / ARRIVAL / DEPARTURE) before MIXED.
     */
    public AllocationDecision scheduleNextEligibleFlight(
            List<Flight> waitingFlights,
            List<Runway> runways,
            List<FlightSchedule> activeSchedules,
            int turnaroundBufferMinutes) {

        if (waitingFlights == null || waitingFlights.isEmpty()) {
            return new AllocationDecision(false, null, null, null, null,
                    "No waiting flights in the scheduling queue.");
        }

        FlightPriorityQueue priorityQueue = new FlightPriorityQueue();
        for (Flight flight : waitingFlights) {
            if (flight.getStatus() == FlightStatus.WAITING) {
                priorityQueue.addFlight(flight);
            }
        }

        if (priorityQueue.isEmpty()) {
            return new AllocationDecision(false, null, null, null, null,
                    "No waiting flights are eligible for scheduling.");
        }

        Map<Long, List<FlightSchedule>> schedulesByRunway = indexActiveSchedulesByRunway(activeSchedules);
        List<Flight> retainedFlights = new ArrayList<>();
        Flight topPriorityFlight = priorityQueue.peekNextFlight();

        while (!priorityQueue.isEmpty()) {
            Flight candidate = priorityQueue.getNextFlight();
            Optional<Runway> matchedRunway = findBestRunwayForFlight(
                    candidate, runways, schedulesByRunway, turnaroundBufferMinutes);

            if (matchedRunway.isPresent()) {
                Runway chosen = matchedRunway.get();
                LocalDateTime start = candidate.getScheduledTime();
                int duration = candidate.getEstimatedDuration() != null ? candidate.getEstimatedDuration() : 20;
                LocalDateTime end = start.plusMinutes(duration);

                for (Flight retained : retainedFlights) {
                    priorityQueue.addFlight(retained);
                }

                return new AllocationDecision(
                        true,
                        candidate,
                        chosen,
                        start,
                        end,
                        String.format("Assigned %s (%s %s) to %s",
                                candidate.getFlightNumber(),
                                candidate.getPriority(),
                                candidate.getFlightType(),
                                chosen.getRunwayName())
                );
            }
            retainedFlights.add(candidate);
        }

        return new AllocationDecision(
                false,
                topPriorityFlight,
                null,
                null,
                null,
                String.format("No compatible available runway without conflict for waiting flights (highest priority: %s - %s %s). Flights remain safely in queue.",
                        topPriorityFlight.getFlightNumber(),
                        topPriorityFlight.getPriority(),
                        topPriorityFlight.getFlightType())
        );
    }

    private Optional<Runway> findBestRunwayForFlight(
            Flight flight,
            List<Runway> runways,
            Map<Long, List<FlightSchedule>> schedulesByRunway,
            int turnaroundBufferMinutes) {

        Runway fallbackMixed = null;

        for (Runway runway : runways) {
            List<FlightSchedule> runwaySchedules = schedulesByRunway.getOrDefault(runway.getId(), List.of());
            if (!isRunwayAvailableForFlight(runway, flight, runwaySchedules, turnaroundBufferMinutes)) {
                continue;
            }

            if (runway.getRunwayType() == RunwayType.MIXED) {
                if (fallbackMixed == null) {
                    fallbackMixed = runway;
                }
            } else {
                return Optional.of(runway);
            }
        }

        return Optional.ofNullable(fallbackMixed);
    }
}
