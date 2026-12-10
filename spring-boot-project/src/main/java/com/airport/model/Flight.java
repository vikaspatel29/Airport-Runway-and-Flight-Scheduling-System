package com.airport.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "flights", uniqueConstraints = {
    @UniqueConstraint(name = "uk_flight_number", columnNames = "flight_number")
})
public class Flight {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "flight_number", nullable = false, unique = true, length = 20)
    private String flightNumber;

    @Column(nullable = false, length = 100)
    private String airline;

    @Column(nullable = false, length = 10)
    private String source;

    @Column(nullable = false, length = 10)
    private String destination;

    @Enumerated(EnumType.STRING)
    @Column(name = "flight_type", nullable = false, length = 20)
    private FlightType flightType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private FlightPriority priority;

    @Column(name = "scheduled_time", nullable = false)
    private LocalDateTime scheduledTime;

    @Column(name = "estimated_duration", nullable = false)
    private Integer estimatedDuration = 20;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private FlightStatus status = FlightStatus.WAITING;

    @Column(name = "insertion_order", nullable = false)
    private Long insertionOrder;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public Flight() {}

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.status == null) {
            this.status = FlightStatus.WAITING;
        }
        if (this.estimatedDuration == null || this.estimatedDuration <= 0) {
            this.estimatedDuration = 20;
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getFlightNumber() { return flightNumber; }
    public void setFlightNumber(String flightNumber) { this.flightNumber = flightNumber; }

    public String getAirline() { return airline; }
    public void setAirline(String airline) { this.airline = airline; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getDestination() { return destination; }
    public void setDestination(String destination) { this.destination = destination; }

    public FlightType getFlightType() { return flightType; }
    public void setFlightType(FlightType flightType) { this.flightType = flightType; }

    public FlightPriority getPriority() { return priority; }
    public void setPriority(FlightPriority priority) { this.priority = priority; }

    public LocalDateTime getScheduledTime() { return scheduledTime; }
    public void setScheduledTime(LocalDateTime scheduledTime) { this.scheduledTime = scheduledTime; }

    public Integer getEstimatedDuration() { return estimatedDuration; }
    public void setEstimatedDuration(Integer estimatedDuration) { this.estimatedDuration = estimatedDuration; }

    public FlightStatus getStatus() { return status; }
    public void setStatus(FlightStatus status) { this.status = status; }

    public Long getInsertionOrder() { return insertionOrder; }
    public void setInsertionOrder(Long insertionOrder) { this.insertionOrder = insertionOrder; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
