package com.airport.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "scheduling_history")
public class SchedulingHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "flight_id")
    private Long flightId;

    @Column(name = "flight_number", length = 20)
    private String flightNumber;

    @Column(name = "runway_id")
    private Long runwayId;

    @Column(name = "runway_name", length = 50)
    private String runwayName;

    @Column(nullable = false, length = 50)
    private String action;

    @Column(name = "previous_status", length = 30)
    private String previousStatus;

    @Column(name = "new_status", length = 30)
    private String newStatus;

    @Column(name = "scheduling_status", nullable = false, length = 30)
    private String schedulingStatus;

    @Column(nullable = false, length = 500)
    private String description;

    @Column(nullable = false)
    private LocalDateTime timestamp;

    public SchedulingHistory() {}

    public SchedulingHistory(Long flightId, String flightNumber, Long runwayId, String runwayName,
                             String action, String schedulingStatus, String description) {
        this(flightId, flightNumber, runwayId, runwayName, action, null, schedulingStatus, schedulingStatus, description);
    }

    public SchedulingHistory(Long flightId, String flightNumber, Long runwayId, String runwayName,
                             String action, String previousStatus, String newStatus,
                             String schedulingStatus, String description) {
        this.flightId = flightId;
        this.flightNumber = flightNumber;
        this.runwayId = runwayId;
        this.runwayName = runwayName;
        this.action = action;
        this.previousStatus = previousStatus;
        this.newStatus = newStatus;
        this.schedulingStatus = schedulingStatus;
        this.description = description;
        this.timestamp = LocalDateTime.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.timestamp == null) {
            this.timestamp = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getFlightId() { return flightId; }
    public void setFlightId(Long flightId) { this.flightId = flightId; }

    public String getFlightNumber() { return flightNumber; }
    public void setFlightNumber(String flightNumber) { this.flightNumber = flightNumber; }

    public Long getRunwayId() { return runwayId; }
    public void setRunwayId(Long runwayId) { this.runwayId = runwayId; }

    public String getRunwayName() { return runwayName; }
    public void setRunwayName(String runwayName) { this.runwayName = runwayName; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getPreviousStatus() { return previousStatus; }
    public void setPreviousStatus(String previousStatus) { this.previousStatus = previousStatus; }

    public String getNewStatus() { return newStatus; }
    public void setNewStatus(String newStatus) { this.newStatus = newStatus; }

    public String getSchedulingStatus() { return schedulingStatus; }
    public void setSchedulingStatus(String schedulingStatus) { this.schedulingStatus = schedulingStatus; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }
}
