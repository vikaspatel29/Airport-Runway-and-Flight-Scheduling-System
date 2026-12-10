package com.airport.controller;

import com.airport.dto.ConflictCheckResponseDto;
import com.airport.dto.ManualAssignmentRequest;
import com.airport.dto.QueueOverviewDto;
import com.airport.dto.SchedulingResultDto;
import com.airport.dto.TimelineEntryDto;
import com.airport.model.FlightSchedule;
import com.airport.model.SchedulingHistory;
import com.airport.service.SchedulingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/scheduling")
public class SchedulingController {

    private final SchedulingService schedulingService;

    public SchedulingController(SchedulingService schedulingService) {
        this.schedulingService = schedulingService;
    }

    @PostMapping("/assign")
    public ResponseEntity<SchedulingResultDto> assignNextFlight() {
        return ResponseEntity.ok(schedulingService.assignNextFlight());
    }

    @PostMapping("/assign-manual")
    public ResponseEntity<SchedulingResultDto> assignManual(@Valid @RequestBody ManualAssignmentRequest request) {
        return ResponseEntity.ok(schedulingService.assignManual(request.getFlightId(), request.getRunwayId()));
    }

    @PostMapping("/check-conflict")
    public ResponseEntity<ConflictCheckResponseDto> checkConflict(@Valid @RequestBody ManualAssignmentRequest request) {
        return ResponseEntity.ok(schedulingService.checkConflict(request.getFlightId(), request.getRunwayId()));
    }

    @PostMapping("/release/{scheduleId}")
    public ResponseEntity<FlightSchedule> releaseSchedule(@PathVariable Long scheduleId) {
        return ResponseEntity.ok(schedulingService.releaseSchedule(scheduleId));
    }

    @GetMapping("/queue")
    public ResponseEntity<QueueOverviewDto> getQueueOverview() {
        return ResponseEntity.ok(schedulingService.getQueueOverview());
    }

    @GetMapping("/timeline")
    public ResponseEntity<List<TimelineEntryDto>> getTimeline() {
        return ResponseEntity.ok(schedulingService.getTimeline());
    }

    @GetMapping("/assignments")
    public ResponseEntity<List<FlightSchedule>> getAssignments() {
        return ResponseEntity.ok(schedulingService.getAllAssignments());
    }

    @GetMapping("/history")
    public ResponseEntity<List<SchedulingHistory>> getHistory() {
        return ResponseEntity.ok(schedulingService.getSchedulingHistory());
    }
}
