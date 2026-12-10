package com.airport.dsa;

import com.airport.model.Flight;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Multi-key Flight Comparator & Sorting utility.
 *
 * Sort Hierarchy:
 * 1. Priority (EMERGENCY -> HIGH -> NORMAL)
 * 2. Scheduled Time (ascending)
 * 3. Insertion Order (ascending)
 *
 * Time Complexity: O(n log n) via TimSort (List.sort)
 * Space Complexity: O(n) for returning a sorted copy without mutating caller's input
 */
public final class FlightSorter {

    private static final Comparator<Flight> FLIGHT_COMPARATOR = (f1, f2) -> {
        int priorityCompare = Integer.compare(
                f1.getPriority().getRank(),
                f2.getPriority().getRank()
        );
        if (priorityCompare != 0) {
            return priorityCompare;
        }

        int timeCompare = f1.getScheduledTime().compareTo(f2.getScheduledTime());
        if (timeCompare != 0) {
            return timeCompare;
        }

        long order1 = f1.getInsertionOrder() != null ? f1.getInsertionOrder() : Long.MAX_VALUE;
        long order2 = f2.getInsertionOrder() != null ? f2.getInsertionOrder() : Long.MAX_VALUE;
        return Long.compare(order1, order2);
    };

    private FlightSorter() {}

    public static Comparator<Flight> getFlightComparator() {
        return FLIGHT_COMPARATOR;
    }

    public static List<Flight> sortFlights(List<Flight> flights) {
        List<Flight> sorted = new ArrayList<>(flights);
        sorted.sort(FLIGHT_COMPARATOR);
        return sorted;
    }

    public static List<Flight> sortByScheduledTime(List<Flight> flights) {
        List<Flight> sorted = new ArrayList<>(flights);
        sorted.sort(Comparator.comparing(Flight::getScheduledTime)
                .thenComparingLong(f -> f.getInsertionOrder() != null ? f.getInsertionOrder() : Long.MAX_VALUE));
        return sorted;
    }
}
