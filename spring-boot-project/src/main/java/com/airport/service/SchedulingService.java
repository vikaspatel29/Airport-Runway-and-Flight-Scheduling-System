package com.airport.service;

import com.airport.dsa.FlightPriorityQueue;
import com.airport.dsa.FlightQueue;
import com.airport.dsa.FlightSorter;
import com.airport.dsa.RunwayScheduler;
import com.airport.dto.ConflictCheckResponseDto;
import com.airport.dto.QueueOverviewDto;
import com.airport.dto.SchedulingResultDto;
import com.airport.dto.TimelineEntryDto;
import com.airport.exception.NoAvailableRunwayException;
import com.airport.exception.ResourceNotFoundException;
import com.airport.exception.SchedulingConflictException;
import com.airport.model.*;
import com.airport.repository.FlightRepository;
import com.airport.repository.FlightScheduleRepository;
import com.airport.repository.RunwayRepository;
import com.airport.repository.SchedulingHistoryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class SchedulingService {

    private final FlightRepository flightRepository;
    private final RunwayRepository runwayRepository;
    private final FlightScheduleRepository scheduleRepository;
    private final SchedulingHistoryRepository historyRepository;
    private final RunwayScheduler runwayScheduler = new RunwayScheduler();

    @Value("${airport.scheduler.turnaround-buffer-minutes:10}")
    private int turnaroundBufferMinutes;

    public SchedulingService(FlightRepository flightRepository,
                             RunwayRepository runwayRepository,
                             FlightScheduleRepository scheduleRepository,
                             SchedulingHistoryRepository historyRepository) {
        this.flightRepository = flightRepository;
        this.runwayRepository = runwayRepository;
        this.scheduleRepository = scheduleRepository;
        this.historyRepository = historyRepository;
    }

    @Transactional
    public SchedulingResultDto assignNextFlight() {
        List<Flight> waitingFlights = flightRepository.findByStatusOrderByInsertionOrderAsc(FlightStatus.WAITING);
        if (waitingFlights.isEmpty()) {
            throw new NoAvailableRunwayException("Scheduling queue is empty. There are no WAITING flights.");
        }

        List<Runway> runways = runwayRepository.findAll();
        List<FlightSchedule> activeSchedules = scheduleRepository.findBySchedulingStatus(SchedulingStatus.ACTIVE);

        RunwayScheduler.AllocationDecision decision = runwayScheduler.scheduleNextEligibleFlight(
                waitingFlights, runways, activeSchedules, turnaroundBufferMinutes
        );

        if (!decision.isAssigned()) {
            Flight attemptedFlight = decision.getFlight();
            historyRepository.save(new SchedulingHistory(
                    attemptedFlight != null ? attemptedFlight.getId() : null,
                    attemptedFlight != null ? attemptedFlight.getFlightNumber() : null,
                    null,
                    null,
                    "ASSIGNMENT_DEFERRED",
                    "WAITING",
                    "WAITING",
                    "WAITING",
                    decision.getMessage()
            ));
            throw new NoAvailableRunwayException(decision.getMessage());
        }

        return commitAssignment(decision.getFlight(), decision.getRunway(), decision.getStartTime(), decision.getEndTime(), decision.getMessage());
    }

    @Transactional(readOnly = true)
    public ConflictCheckResponseDto checkConflict(Long flightId, Long runwayId) {
        Flight flight = flightRepository.findById(flightId)
                .orElseThrow(() -> new ResourceNotFoundException("Flight not found with ID: " + flightId));
        Runway runway = runwayRepository.findById(runwayId)
                .orElseThrow(() -> new ResourceNotFoundException("Runway not found with ID: " + runwayId));

        List<Runway> allRunways = runwayRepository.findAll();
        List<FlightSchedule> activeSchedules = scheduleRepository.findBySchedulingStatus(SchedulingStatus.ACTIVE);

        RunwayScheduler.ConflictEvaluation eval = runwayScheduler.evaluateAssignment(
                flight, runway, allRunways, activeSchedules, turnaroundBufferMinutes);

        return new ConflictCheckResponseDto(eval.isConflict(), eval.getReason(), eval.getSuggestedRunways());
    }

    @Transactional
    public SchedulingResultDto assignManual(Long flightId, Long runwayId) {
        Flight flight = flightRepository.findById(flightId)
                .orElseThrow(() -> new ResourceNotFoundException("Flight not found with ID: " + flightId));
        Runway runway = runwayRepository.findById(runwayId)
                .orElseThrow(() -> new ResourceNotFoundException("Runway not found with ID: " + runwayId));

        if (flight.getStatus() != FlightStatus.WAITING) {
            throw new IllegalArgumentException(
                    "Only WAITING flights can be assigned to a runway. Current status: " + flight.getStatus());
        }
        if (scheduleRepository.existsByFlightIdAndSchedulingStatus(flight.getId(), SchedulingStatus.ACTIVE)) {
            throw new IllegalStateException("Flight " + flight.getFlightNumber() + " already has an active assignment.");
        }

        List<Runway> allRunways = runwayRepository.findAll();
        List<FlightSchedule> activeSchedules = scheduleRepository.findBySchedulingStatus(SchedulingStatus.ACTIVE);

        RunwayScheduler.ConflictEvaluation eval = runwayScheduler.evaluateAssignment(
                flight, runway, allRunways, activeSchedules, turnaroundBufferMinutes);

        if (eval.isConflict()) {
            historyRepository.save(new SchedulingHistory(
                    flight.getId(),
                    flight.getFlightNumber(),
                    runway.getId(),
                    runway.getRunwayName(),
                    "ASSIGNMENT_CONFLICT",
                    "WAITING",
                    "WAITING",
                    "WAITING",
                    eval.getReason()
            ));
            throw new SchedulingConflictException(eval.getReason(), eval.getSuggestedRunways());
        }

        LocalDateTime start = flight.getScheduledTime();
        int duration = flight.getEstimatedDuration() != null ? flight.getEstimatedDuration() : 20;
        LocalDateTime end = start.plusMinutes(duration);
        String msg = String.format("Manually assigned %s (%s %s) to %s",
                flight.getFlightNumber(), flight.getPriority(), flight.getFlightType(), runway.getRunwayName());

        return commitAssignment(flight, runway, start, end, msg);
    }

    private SchedulingResultDto commitAssignment(Flight chosenFlight, Runway chosenRunway,
                                                LocalDateTime startTime, LocalDateTime endTime, String message) {
        if (scheduleRepository.existsByFlightIdAndSchedulingStatus(chosenFlight.getId(), SchedulingStatus.ACTIVE)) {
            throw new IllegalStateException("Flight " + chosenFlight.getFlightNumber() + " already has an active assignment.");
        }

        chosenFlight.setStatus(FlightStatus.SCHEDULED);
        flightRepository.save(chosenFlight);

        chosenRunway.setStatus(RunwayStatus.OCCUPIED);
        runwayRepository.save(chosenRunway);

        FlightSchedule schedule = new FlightSchedule();
        schedule.setFlight(chosenFlight);
        schedule.setRunway(chosenRunway);
        schedule.setAssignedTime(LocalDateTime.now());
        schedule.setEstimatedStartTime(startTime);
        schedule.setEstimatedEndTime(endTime);
        schedule.setSchedulingStatus(SchedulingStatus.ACTIVE);

        FlightSchedule savedSchedule = scheduleRepository.save(schedule);

        historyRepository.save(new SchedulingHistory(
                chosenFlight.getId(),
                chosenFlight.getFlightNumber(),
                chosenRunway.getId(),
                chosenRunway.getRunwayName(),
                "FLIGHT_SCHEDULED",
                "WAITING",
                "SCHEDULED",
                "SCHEDULED",
                message
        ));

        return new SchedulingResultDto(true, message, savedSchedule);
    }

    @Transactional
    public FlightSchedule releaseSchedule(Long scheduleId) {
        FlightSchedule schedule = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new ResourceNotFoundException("Schedule record not found with ID: " + scheduleId));

        if (schedule.getSchedulingStatus() != SchedulingStatus.ACTIVE) {
            throw new IllegalArgumentException("Schedule is already " + schedule.getSchedulingStatus());
        }

        schedule.setSchedulingStatus(SchedulingStatus.COMPLETED);
        Flight flight = schedule.getFlight();
        flight.setStatus(FlightStatus.COMPLETED);
        flightRepository.save(flight);

        Runway runway = schedule.getRunway();
        runway.setStatus(RunwayStatus.AVAILABLE);
        runwayRepository.save(runway);

        FlightSchedule updated = scheduleRepository.save(schedule);

        historyRepository.save(new SchedulingHistory(
                flight.getId(),
                flight.getFlightNumber(),
                runway.getId(),
                runway.getRunwayName(),
                "SCHEDULE_COMPLETED",
                "SCHEDULED",
                "COMPLETED",
                "COMPLETED",
                String.format("Cleared %s after %s completed runway operation",
                        runway.getRunwayName(), flight.getFlightNumber())
        ));

        return updated;
    }

    @Transactional(readOnly = true)
    public QueueOverviewDto getQueueOverview() {
        List<Flight> waitingFlights = flightRepository.findByStatusOrderByInsertionOrderAsc(FlightStatus.WAITING);

        FlightPriorityQueue priorityQueue = new FlightPriorityQueue();
        FlightQueue normalFifoQueue = new FlightQueue();
        List<Flight> emergencyList = new ArrayList<>();

        for (Flight flight : waitingFlights) {
            priorityQueue.addFlight(flight);
            if (flight.getPriority() == FlightPriority.EMERGENCY) {
                emergencyList.add(flight);
            } else if (flight.getPriority() == FlightPriority.NORMAL) {
                normalFifoQueue.enqueue(flight);
            }
        }

        List<Runway> availableRunways = runwayRepository.findByStatus(RunwayStatus.AVAILABLE);

        return new QueueOverviewDto(
                priorityQueue.displayQueue(),
                emergencyList,
                normalFifoQueue.displayQueue(),
                availableRunways
        );
    }

    @Transactional(readOnly = true)
    public List<TimelineEntryDto> getTimeline() {
        List<Flight> allFlights = FlightSorter.sortByScheduledTime(flightRepository.findAll());
        List<FlightSchedule> allSchedules = scheduleRepository.findAll();

        Map<Long, FlightSchedule> scheduleByFlightId = new HashMap<>();
        for (FlightSchedule s : allSchedules) {
            if (s.getFlight() != null) {
                scheduleByFlightId.put(s.getFlight().getId(), s);
            }
        }

        List<TimelineEntryDto> timeline = new ArrayList<>();
        for (Flight f : allFlights) {
            FlightSchedule schedule = scheduleByFlightId.get(f.getId());
            TimelineEntryDto entry = new TimelineEntryDto();
            entry.setFlightId(f.getId());
            entry.setFlightNumber(f.getFlightNumber());
            entry.setAirline(f.getAirline());
            entry.setSource(f.getSource());
            entry.setDestination(f.getDestination());
            entry.setFlightType(f.getFlightType());
            entry.setPriority(f.getPriority());

            int duration = f.getEstimatedDuration() != null ? f.getEstimatedDuration() : 20;
            if (schedule != null) {
                entry.setRunwayId(schedule.getRunway().getId());
                entry.setRunwayName(schedule.getRunway().getRunwayName());
                entry.setStartTime(schedule.getEstimatedStartTime());
                entry.setEndTime(schedule.getEstimatedEndTime());
                entry.setStatus(schedule.getSchedulingStatus() == SchedulingStatus.ACTIVE ? "ACTIVE" : f.getStatus().name());
            } else {
                entry.setRunwayId(null);
                entry.setRunwayName("Unassigned Queue");
                entry.setStartTime(f.getScheduledTime());
                entry.setEndTime(f.getScheduledTime().plusMinutes(duration));
                entry.setStatus(f.getStatus().name());
            }
            timeline.add(entry);
        }

        return timeline;
    }

    @Transactional(readOnly = true)
    public List<FlightSchedule> getAllAssignments() {
        return scheduleRepository.findAll();
    }

    @Transactional(readOnly = true)
    public List<SchedulingHistory> getSchedulingHistory() {
        return historyRepository.findAllByOrderByTimestampDesc();
    }
}
