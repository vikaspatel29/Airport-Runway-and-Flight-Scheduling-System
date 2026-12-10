package com.airport.dsa;

import com.airport.model.Flight;

import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;
import java.util.Queue;

/**
 * FIFO Queue implementation backed by java.util.LinkedList for normal waiting flights.
 *
 * Time Complexities:
 * - enqueue(): O(1)
 * - dequeue(): O(1)
 * - peek(): O(1)
 * - isEmpty(): O(1)
 * - displayQueue(): O(n)
 */
public class FlightQueue {

    private final Queue<Flight> queue;

    public FlightQueue() {
        this.queue = new LinkedList<>();
    }

    public void enqueue(Flight flight) {
        if (flight == null) {
            throw new IllegalArgumentException("Flight cannot be null");
        }
        queue.offer(flight);
    }

    public Flight dequeue() {
        return queue.poll();
    }

    public Flight peek() {
        return queue.peek();
    }

    public boolean isEmpty() {
        return queue.isEmpty();
    }

    public int size() {
        return queue.size();
    }

    public void clear() {
        queue.clear();
    }

    public List<Flight> displayQueue() {
        return new ArrayList<>(queue);
    }
}
