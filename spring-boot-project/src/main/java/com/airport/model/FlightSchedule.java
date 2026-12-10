package com.airport.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "flight_schedules", uniqueConstraints = {
    @UniqueConstraint(name = "uk_schedule_flight", columnNames = "flight_id")
})
public class FlightSchedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "flight_id", nullable = false, foreignKey = @ForeignKey(name = "fk_schedule_flight"))
    private Flight flight;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "runway_id", nullable = false, foreignKey = @ForeignKey(name = "fk_schedule_runway"))
    private Runway runway;

    @Column(name = "assigned_time", nullable = false)
    private LocalDateTime assignedTime;

    @Column(name = "estimated_start_time", nullable = false)
    private LocalDateTime estimatedStartTime;

    @Column(name = "estimated_end_time", nullable = false)
    private LocalDateTime estimatedEndTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "scheduling_status", nullable = false, length = 20)
    private SchedulingStatus schedulingStatus = SchedulingStatus.ACTIVE;

    public FlightSchedule() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Flight getFlight() { return flight; }
    public void setFlight(Flight flight) { this.flight = flight; }

    public Runway getRunway() { return runway; }
    public void setRunway(Runway runway) { this.runway = runway; }

    public LocalDateTime getAssignedTime() { return assignedTime; }
    public void setAssignedTime(LocalDateTime assignedTime) { this.assignedTime = assignedTime; }

    public LocalDateTime getEstimatedStartTime() { return estimatedStartTime; }
    public void setEstimatedStartTime(LocalDateTime estimatedStartTime) { this.estimatedStartTime = estimatedStartTime; }

    public LocalDateTime getEstimatedEndTime() { return estimatedEndTime; }
    public void setEstimatedEndTime(LocalDateTime estimatedEndTime) { this.estimatedEndTime = estimatedEndTime; }

    public SchedulingStatus getSchedulingStatus() { return schedulingStatus; }
    public void setSchedulingStatus(SchedulingStatus schedulingStatus) { this.schedulingStatus = schedulingStatus; }
}
