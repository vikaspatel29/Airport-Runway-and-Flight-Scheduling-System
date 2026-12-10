package com.airport.dsa;

import com.airport.model.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class FlightQueueTest {

    private Flight buildNormalFlight(Long id, String num) {
        Flight f = new Flight();
        f.setId(id);
        f.setFlightNumber(num);
        f.setAirline("IndiGo");
        f.setSource("DEL");
        f.setDestination("BLR");
        f.setFlightType(FlightType.DEPARTURE);
        f.setPriority(FlightPriority.NORMAL);
        f.setScheduledTime(LocalDateTime.now());
        f.setStatus(FlightStatus.WAITING);
        f.setInsertionOrder(id);
        return f;
    }

    @Test
    void fifoQueuePreservesInsertionOrder() {
        FlightQueue queue = new FlightQueue();
        assertTrue(queue.isEmpty());

        queue.enqueue(buildNormalFlight(1L, "6E-101"));
        queue.enqueue(buildNormalFlight(2L, "6E-102"));
        queue.enqueue(buildNormalFlight(3L, "6E-103"));

        assertEquals(3, queue.size());
        assertEquals("6E-101", queue.peek().getFlightNumber());
        assertEquals("6E-101", queue.dequeue().getFlightNumber());
        assertEquals("6E-102", queue.dequeue().getFlightNumber());
        assertEquals("6E-103", queue.dequeue().getFlightNumber());
        assertNull(queue.dequeue());
        assertTrue(queue.isEmpty());
    }
}
