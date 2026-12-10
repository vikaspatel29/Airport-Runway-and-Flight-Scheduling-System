package com.airport.dsa;

import com.airport.model.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class FlightPriorityQueueTest {

    private Flight buildFlight(Long id, String num, FlightPriority priority, LocalDateTime time, long order) {
        Flight f = new Flight();
        f.setId(id);
        f.setFlightNumber(num);
        f.setAirline("TestAir");
        f.setSource("DEL");
        f.setDestination("BOM");
        f.setFlightType(FlightType.ARRIVAL);
        f.setPriority(priority);
        f.setScheduledTime(time);
        f.setEstimatedDuration(20);
        f.setStatus(FlightStatus.WAITING);
        f.setInsertionOrder(order);
        return f;
    }

    @Test
    void emergencyPriorityIsSelectedBeforeHighAndNormal() {
        FlightPriorityQueue pq = new FlightPriorityQueue();
        LocalDateTime now = LocalDateTime.of(2026, 12, 10, 10, 0);

        pq.addFlight(buildFlight(1L, "NORM-1", FlightPriority.NORMAL, now.minusMinutes(20), 1L));
        pq.addFlight(buildFlight(2L, "HIGH-1", FlightPriority.HIGH, now.minusMinutes(10), 2L));
        pq.addFlight(buildFlight(3L, "EMRG-1", FlightPriority.EMERGENCY, now.plusMinutes(5), 3L));

        assertEquals("EMRG-1", pq.getNextFlight().getFlightNumber());
        assertEquals("HIGH-1", pq.getNextFlight().getFlightNumber());
        assertEquals("NORM-1", pq.getNextFlight().getFlightNumber());
        assertTrue(pq.isEmpty());
    }

    @Test
    void equalPriorityBreaksTieByScheduledTimeThenInsertionOrder() {
        FlightPriorityQueue pq = new FlightPriorityQueue();
        LocalDateTime t1 = LocalDateTime.of(2026, 12, 10, 10, 0);
        LocalDateTime t2 = LocalDateTime.of(2026, 12, 10, 10, 15);

        pq.addFlight(buildFlight(1L, "EM-B", FlightPriority.EMERGENCY, t2, 1L));
        pq.addFlight(buildFlight(2L, "EM-C", FlightPriority.EMERGENCY, t1, 3L));
        pq.addFlight(buildFlight(3L, "EM-A", FlightPriority.EMERGENCY, t1, 2L));

        List<Flight> snapshot = pq.displayQueue();
        assertEquals(3, snapshot.size());
        assertEquals("EM-A", pq.getNextFlight().getFlightNumber());
        assertEquals("EM-C", pq.getNextFlight().getFlightNumber());
        assertEquals("EM-B", pq.getNextFlight().getFlightNumber());
    }

    @Test
    void removeFlightRemovesSpecificEntry() {
        FlightPriorityQueue pq = new FlightPriorityQueue();
        LocalDateTime now = LocalDateTime.of(2026, 12, 10, 10, 0);
        Flight f1 = buildFlight(1L, "AI-101", FlightPriority.NORMAL, now, 1L);
        Flight f2 = buildFlight(2L, "AI-102", FlightPriority.NORMAL, now.plusMinutes(5), 2L);

        pq.addFlight(f1);
        pq.addFlight(f2);
        assertTrue(pq.removeFlight(f1));
        assertEquals("AI-102", pq.peekNextFlight().getFlightNumber());
    }
}
