package com.airport.service;

import com.airport.dto.RunwayRequest;
import com.airport.exception.DuplicateResourceException;
import com.airport.exception.ResourceNotFoundException;
import com.airport.model.Runway;
import com.airport.model.RunwayStatus;
import com.airport.model.SchedulingHistory;
import com.airport.model.SchedulingStatus;
import com.airport.repository.FlightScheduleRepository;
import com.airport.repository.RunwayRepository;
import com.airport.repository.SchedulingHistoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class RunwayService {

    private final RunwayRepository runwayRepository;
    private final FlightScheduleRepository scheduleRepository;
    private final SchedulingHistoryRepository historyRepository;

    public RunwayService(RunwayRepository runwayRepository,
                         FlightScheduleRepository scheduleRepository,
                         SchedulingHistoryRepository historyRepository) {
        this.runwayRepository = runwayRepository;
        this.scheduleRepository = scheduleRepository;
        this.historyRepository = historyRepository;
    }

    @Transactional(readOnly = true)
    public List<Runway> getAllRunways() {
        return runwayRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Runway getRunwayById(Long id) {
        return runwayRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Runway not found with ID: " + id));
    }

    @Transactional
    public Runway createRunway(RunwayRequest request) {
        String normalizedName = request.getRunwayName().trim().toUpperCase();
        if (runwayRepository.existsByRunwayNameIgnoreCase(normalizedName)) {
            throw new DuplicateResourceException("Runway name already exists: " + normalizedName);
        }

        Runway runway = new Runway();
        runway.setRunwayName(normalizedName);
        runway.setRunwayType(request.getRunwayType());
        runway.setStatus(request.getStatus() != null ? request.getStatus() : RunwayStatus.AVAILABLE);

        Runway saved = runwayRepository.save(runway);

        historyRepository.save(new SchedulingHistory(
                null,
                null,
                saved.getId(),
                saved.getRunwayName(),
                "RUNWAY_CREATED",
                saved.getStatus().name(),
                "Added runway " + saved.getRunwayName() + " (" + saved.getRunwayType() + ")"
        ));

        return saved;
    }

    @Transactional
    public Runway updateRunway(Long id, RunwayRequest request) {
        Runway existing = getRunwayById(id);
        String normalizedName = request.getRunwayName().trim().toUpperCase();

        if (!existing.getRunwayName().equalsIgnoreCase(normalizedName)
                && runwayRepository.existsByRunwayNameIgnoreCase(normalizedName)) {
            throw new DuplicateResourceException("Runway name already exists: " + normalizedName);
        }

        if (request.getStatus() == RunwayStatus.MAINTENANCE
                && scheduleRepository.existsByRunwayIdAndSchedulingStatus(id, SchedulingStatus.ACTIVE)) {
            throw new IllegalArgumentException(
                    "Cannot move runway " + existing.getRunwayName() + " to MAINTENANCE while an active flight is assigned.");
        }

        existing.setRunwayName(normalizedName);
        existing.setRunwayType(request.getRunwayType());
        if (request.getStatus() != null) {
            existing.setStatus(request.getStatus());
        }

        Runway updated = runwayRepository.save(existing);

        historyRepository.save(new SchedulingHistory(
                null,
                null,
                updated.getId(),
                updated.getRunwayName(),
                "RUNWAY_UPDATED",
                updated.getStatus().name(),
                "Updated runway " + updated.getRunwayName() + " status to " + updated.getStatus()
        ));

        return updated;
    }

    @Transactional
    public void deleteRunway(Long id) {
        Runway existing = getRunwayById(id);
        if (scheduleRepository.existsByRunwayIdAndSchedulingStatus(id, SchedulingStatus.ACTIVE)) {
            throw new IllegalArgumentException(
                    "Cannot delete runway " + existing.getRunwayName() + " with active scheduled flights.");
        }
        runwayRepository.delete(existing);
    }
}
