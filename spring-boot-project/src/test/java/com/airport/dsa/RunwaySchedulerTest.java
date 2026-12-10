package com.airport.dsa;

import com.airport.model.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class RunwaySchedulerTest {

    private final RunwayScheduler scheduler = new RunwayScheduler();
    private final LocalDateTime base = LocalDateTime.of(2026, 12, 10, 12, 0);

    private Runway runway(Long id, String name, RunwayType type, RunwayStatus status) {
        Runway r = new Runway();
        r.setId(id);
        r.setRunwayName(name);
        r.setRunwayType(type);
        r.setStatus(status);
        return r;
    }

    private Flight flight(Long id, String num, FlightType type, FlightPriority priority, LocalDateTime time, int duration) {
        Flight f = new Flight();
        f.setId(id);
        f.setFlightNumber(num);
        f.setAirline("Air India");
        f.setSource("DEL");
        f.setDestination("BOM");
        f.setFlightType(type);
        f.setPriority(priority);
        f.setScheduledTime(time);
        f.setEstimatedDuration(duration);
        f.setStatus(FlightStatus.WAITING);
        f.setInsertionOrder(id);
        return f;
    }

    @Test
    void schedulesEmergencyFlightOnCompatibleAvailableRunway() {
        Runway rArrival = runway(1L, "RWY-ARR", RunwayType.ARRIVAL, RunwayStatus.AVAILABLE);
        Runway rMixed = runway(2L, "RWY-MIX", RunwayType.MIXED, RunwayStatus.AVAILABLE);

        Flight normal = flight(1L, "AI-101", FlightType.ARRIVAL, FlightPriority.NORMAL, base, 20);
        Flight emergencyDep = flight(2L, "AI-911", FlightType.DEPARTURE, FlightPriority.EMERGENCY, base.plusMinutes(5), 20);

        RunwayScheduler.AllocationDecision decision = scheduler.scheduleNextEligibleFlight(
                List.of(normal, emergencyDep),
                List.of(rArrival, rMixed),
                Collections.emptyList(),
                10
        );

        assertTrue(decision.isAssigned());
        assertEquals("AI-911", decision.getFlight().getFlightNumber());
        assertEquals("RWY-MIX", decision.getRunway().getRunwayName());
    }

    @Test
    void preventsOverlappingAssignmentsRespectingTurnaroundBuffer() {
        Runway rMixed = runway(1L, "RWY-09L", RunwayType.MIXED, RunwayStatus.AVAILABLE);

        Flight scheduledFlight = flight(1L, "AI-100", FlightType.ARRIVAL, FlightPriority.NORMAL, base, 20);
        FlightSchedule existing = new FlightSchedule();
        existing.setFlight(scheduledFlight);
        existing.setRunway(rMixed);
        existing.setEstimatedStartTime(base);
        existing.setEstimatedEndTime(base.plusMinutes(20));
        existing.setSchedulingStatus(SchedulingStatus.ACTIVE);

        // 12:25 overlaps because 12:20 + 10 min buffer = 12:30
        Flight conflicting = flight(2L, "AI-200", FlightType.DEPARTURE, FlightPriority.HIGH, base.plusMinutes(25), 15);
        RunwayScheduler.AllocationDecision blocked = scheduler.scheduleNextEligibleFlight(
                List.of(conflicting),
                List.of(rMixed),
                List.of(existing),
                10
        );
        assertFalse(blocked.isAssigned());

        // 12:30 does not overlap (exact 10-minute turnaround boundary)
        Flight nonConflicting = flight(3L, "AI-300", FlightType.DEPARTURE, FlightPriority.HIGH, base.plusMinutes(30), 15);
        RunwayScheduler.AllocationDecision allowed = scheduler.scheduleNextEligibleFlight(
                List.of(nonConflicting),
                List.of(rMixed),
                List.of(existing),
                10
        );
        assertTrue(allowed.isAssigned());
        assertEquals("AI-300", allowed.getFlight().getFlightNumber());
    }

    @Test
    void evaluateAssignmentDetectsOverlapAndSuggestsAlternativeRunway() {
        Runway rBusy = runway(1L, "RWY-09L", RunwayType.MIXED, RunwayStatus.AVAILABLE);
        Runway rBackup = runway(2L, "RWY-14", RunwayType.DEPARTURE, RunwayStatus.AVAILABLE);
        Runway rMaint = runway(3L, "RWY-18C", RunwayType.MIXED, RunwayStatus.MAINTENANCE);

        Flight existingFlight = flight(1L, "AI-100", FlightType.DEPARTURE, FlightPriority.NORMAL, base, 20);
        FlightSchedule active = new FlightSchedule();
        active.setFlight(existingFlight);
        active.setRunway(rBusy);
        active.setEstimatedStartTime(base);
        active.setEstimatedEndTime(base.plusMinutes(20));
        active.setSchedulingStatus(SchedulingStatus.ACTIVE);

        // Overlapping flight requesting RWY-09L at 12:15
        Flight candidate = flight(2L, "SG-404", FlightType.DEPARTURE, FlightPriority.HIGH, base.plusMinutes(15), 20);
        RunwayScheduler.ConflictEvaluation eval = scheduler.evaluateAssignment(
                candidate,
                rBusy,
                List.of(rBusy, rBackup, rMaint),
                List.of(active),
                10
        );

        assertTrue(eval.isConflict());
        assertTrue(eval.getReason().contains("Time conflict"));
        assertEquals(1, eval.getSuggestedRunways().size());
        assertEquals("RWY-14", eval.getSuggestedRunways().get(0).getRunwayName());
    }

    @Test
    void evaluateAssignmentAllowsNonOverlappingWindowOutsideBuffer() {
        Runway rMixed = runway(1L, "RWY-09L", RunwayType.MIXED, RunwayStatus.AVAILABLE);

        Flight existingFlight = flight(1L, "AI-100", FlightType.ARRIVAL, FlightPriority.NORMAL, base, 20);
        FlightSchedule active = new FlightSchedule();
        active.setFlight(existingFlight);
        active.setRunway(rMixed);
        active.setEstimatedStartTime(base);
        active.setEstimatedEndTime(base.plusMinutes(20));
        active.setSchedulingStatus(SchedulingStatus.ACTIVE);

        // 12:35 is strictly after 12:20 + 10 min buffer = 12:30
        Flight candidate = flight(2L, "UK-802", FlightType.ARRIVAL, FlightPriority.HIGH, base.plusMinutes(35), 20);
        RunwayScheduler.ConflictEvaluation eval = scheduler.evaluateAssignment(
                candidate,
                rMixed,
                List.of(rMixed),
                List.of(active),
                10
        );

        assertFalse(eval.isConflict());
    }

    @Test
    void hashMapIndexesActiveSchedulesByRunwayId() {
        Runway r1 = runway(10L, "RWY-09L", RunwayType.MIXED, RunwayStatus.AVAILABLE);
        Runway r2 = runway(20L, "RWY-27R", RunwayType.ARRIVAL, RunwayStatus.AVAILABLE);

        FlightSchedule s1 = new FlightSchedule();
        s1.setRunway(r1);
        s1.setSchedulingStatus(SchedulingStatus.ACTIVE);

        FlightSchedule s2 = new FlightSchedule();
        s2.setRunway(r2);
        s2.setSchedulingStatus(SchedulingStatus.COMPLETED);

        Map<Long, List<FlightSchedule>> indexed = scheduler.indexActiveSchedulesByRunway(List.of(s1, s2));
        assertEquals(1, indexed.size());
        assertTrue(indexed.containsKey(10L));
        assertFalse(indexed.containsKey(20L));
    }

    @Test
    void rejectsOccupiedAndMaintenanceRunways() {
        Runway occupied = runway(1L, "RWY-1", RunwayType.MIXED, RunwayStatus.OCCUPIED);
        Runway maintenance = runway(2L, "RWY-2", RunwayType.MIXED, RunwayStatus.MAINTENANCE);
        Flight emergency = flight(1L, "AI-911", FlightType.ARRIVAL, FlightPriority.EMERGENCY, base, 20);

        RunwayScheduler.AllocationDecision decision = scheduler.scheduleNextEligibleFlight(
                List.of(emergency),
                List.of(occupied, maintenance),
                Collections.emptyList(),
                10
        );

        assertFalse(decision.isAssigned());
        assertEquals("AI-911", decision.getFlight().getFlightNumber());
    }

    @Test
    void handlesEmptyQueueGracefully() {
        Runway available = runway(1L, "RWY-1", RunwayType.MIXED, RunwayStatus.AVAILABLE);
        RunwayScheduler.AllocationDecision decision = scheduler.scheduleNextEligibleFlight(
                Collections.emptyList(),
                List.of(available),
                Collections.emptyList(),
                10
        );
        assertFalse(decision.isAssigned());
        assertTrue(decision.getMessage().toLowerCase().contains("no waiting flights"));
    }
}
