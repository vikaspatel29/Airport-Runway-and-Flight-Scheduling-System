package com.airport.dto;

import com.airport.model.Flight;
import com.airport.model.Runway;

import java.util.List;

public class QueueOverviewDto {

    private List<Flight> priorityQueue;
    private List<Flight> emergencyQueue;
    private List<Flight> normalFifoQueue;
    private List<Runway> availableRunways;

    public QueueOverviewDto() {}

    public QueueOverviewDto(List<Flight> priorityQueue, List<Flight> emergencyQueue,
                            List<Flight> normalFifoQueue, List<Runway> availableRunways) {
        this.priorityQueue = priorityQueue;
        this.emergencyQueue = emergencyQueue;
        this.normalFifoQueue = normalFifoQueue;
        this.availableRunways = availableRunways;
    }

    public List<Flight> getPriorityQueue() { return priorityQueue; }
    public void setPriorityQueue(List<Flight> priorityQueue) { this.priorityQueue = priorityQueue; }

    public List<Flight> getEmergencyQueue() { return emergencyQueue; }
    public void setEmergencyQueue(List<Flight> emergencyQueue) { this.emergencyQueue = emergencyQueue; }

    public List<Flight> getNormalFifoQueue() { return normalFifoQueue; }
    public void setNormalFifoQueue(List<Flight> normalFifoQueue) { this.normalFifoQueue = normalFifoQueue; }

    public List<Runway> getAvailableRunways() { return availableRunways; }
    public void setAvailableRunways(List<Runway> availableRunways) { this.availableRunways = availableRunways; }
}
