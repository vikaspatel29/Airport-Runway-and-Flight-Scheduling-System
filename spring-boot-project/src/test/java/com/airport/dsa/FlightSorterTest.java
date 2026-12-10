package com.airport.dsa;

import com.airport.model.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FlightSorterTest {

    @Test
    void sortsByPriorityThenScheduledTimeThenInsertionOrder() {
        LocalDateTime t1 = LocalDateTime.of(2026, 12, 10, 9, 0);
        LocalDateTime t2 = LocalDateTime.of(2026, 12, 10, 9, 30);

        Flight normalEarly = flight("N1", FlightPriority.NORMAL, t1, 1L);
        Flight highLate = flight("H2", FlightPriority.HIGH, t2, 2L);
        Flight highEarlySecond = flight("H1B", FlightPriority.HIGH, t1, 5L);
        Flight highEarlyFirst = flight("H1A", FlightPriority.HIGH, t1, 3L);
        Flight emergency = flight("E1", FlightPriority.EMERGENCY, t2, 4L);

        List<Flight> sorted = FlightSorter.sortFlights(List.of(normalEarly, highLate, highEarlySecond, highEarlyFirst, emergency));

        assertEquals(List.of("E1", "H1A", "H1B", "H2", "N1"),
                sorted.stream().map(Flight::getFlightNumber).toList());
    }

    private Flight flight(String num, FlightPriority priority, LocalDateTime time, long order) {
        Flight f = new Flight();
        f.setFlightNumber(num);
        f.setPriority(priority);
        f.setScheduledTime(time);
        f.setInsertionOrder(order);
        return f;
    }
}
