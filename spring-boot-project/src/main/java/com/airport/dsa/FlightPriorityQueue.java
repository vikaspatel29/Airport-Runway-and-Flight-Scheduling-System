package com.airport.dsa;

import com.airport.model.Flight;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.PriorityQueue;

/**
 * Priority Queue implementation backed by a Binary Min-Heap (java.util.PriorityQueue).
 *
 * Ordering Rules:
 * 1. Priority Rank: EMERGENCY (1) < HIGH (2) < NORMAL (3)
 * 2. Scheduled Time: Earlier scheduled flights precede later ones
 * 3. Insertion Order: Earlier registered flights break ties deterministically (FIFO)
 *
 * Time Complexities:
 * - addFlight(): O(log n)
 * - getNextFlight(): O(log n)
 * - peekNextFlight(): O(1)
 * - removeFlight(): O(n)
 * - displayQueue(): O(n log n) non-destructive snapshot
 */
public class FlightPriorityQueue {

    private final Comparator<Flight> priorityComparator;
    private final PriorityQueue<Flight> heap;

    public FlightPriorityQueue() {
        this.priorityComparator = FlightSorter.getFlightComparator();
        this.heap = new PriorityQueue<>(priorityComparator);
    }

    public void addFlight(Flight flight) {
        if (flight == null) {
            throw new IllegalArgumentException("Flight cannot be null");
        }
        heap.offer(flight);
    }

    public Flight getNextFlight() {
        return heap.poll();
    }

    public Flight peekNextFlight() {
        return heap.peek();
    }

    public boolean removeFlight(Flight flight) {
        if (flight == null) {
            return false;
        }
        return heap.remove(flight);
    }

    public boolean removeFlightById(Long flightId) {
        if (flightId == null) {
            return false;
        }
        return heap.removeIf(f -> flightId.equals(f.getId()));
    }

    public boolean isEmpty() {
        return heap.isEmpty();
    }

    public int size() {
        return heap.size();
    }

    public void clear() {
        heap.clear();
    }

    /**
     * Returns a sorted list snapshot without mutating the underlying PriorityQueue heap.
     */
    public List<Flight> displayQueue() {
        List<Flight> ordered = new ArrayList<>(heap);
        ordered.sort(priorityComparator);
        return ordered;
    }
}
