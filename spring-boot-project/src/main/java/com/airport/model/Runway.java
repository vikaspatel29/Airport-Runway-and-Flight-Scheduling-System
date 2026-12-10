package com.airport.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "runways", uniqueConstraints = {
    @UniqueConstraint(name = "uk_runway_name", columnNames = "runway_name")
})
public class Runway {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "runway_name", nullable = false, unique = true, length = 50)
    private String runwayName;

    @Enumerated(EnumType.STRING)
    @Column(name = "runway_type", nullable = false, length = 20)
    private RunwayType runwayType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RunwayStatus status = RunwayStatus.AVAILABLE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public Runway() {}

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.status == null) {
            this.status = RunwayStatus.AVAILABLE;
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRunwayName() { return runwayName; }
    public void setRunwayName(String runwayName) { this.runwayName = runwayName; }

    public RunwayType getRunwayType() { return runwayType; }
    public void setRunwayType(RunwayType runwayType) { this.runwayType = runwayType; }

    public RunwayStatus getStatus() { return status; }
    public void setStatus(RunwayStatus status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
