package com.airport.service;

import com.airport.dto.AnalyticsDto;
import com.airport.dto.DashboardStatsDto;
import com.airport.model.*;
import com.airport.repository.FlightRepository;
import com.airport.repository.FlightScheduleRepository;
import com.airport.repository.RunwayRepository;
import com.airport.repository.SchedulingHistoryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class DashboardService {

    private final FlightRepository flightRepository;
    private final RunwayRepository runwayRepository;
    private final FlightScheduleRepository scheduleRepository;
    private final SchedulingHistoryRepository historyRepository;

    @Value("${airport.scheduler.turnaround-buffer-minutes:10}")
    private int turnaroundBufferMinutes;

    public DashboardService(FlightRepository flightRepository,
                            RunwayRepository runwayRepository,
                            FlightScheduleRepository scheduleRepository,
                            SchedulingHistoryRepository historyRepository) {
        this.flightRepository = flightRepository;
        this.runwayRepository = runwayRepository;
        this.scheduleRepository = scheduleRepository;
        this.historyRepository = historyRepository;
    }

    @Transactional(readOnly = true)
    public DashboardStatsDto getStats() {
        DashboardStatsDto stats = new DashboardStatsDto();
        stats.setTotalFlights(flightRepository.count());
        stats.setScheduledFlights(flightRepository.countByStatus(FlightStatus.SCHEDULED));
        stats.setWaitingFlights(flightRepository.countByStatus(FlightStatus.WAITING));
        stats.setCompletedFlights(flightRepository.countByStatus(FlightStatus.COMPLETED));
        stats.setEmergencyFlights(flightRepository.countByPriority(FlightPriority.EMERGENCY));
        stats.setHighPriorityFlights(flightRepository.countByPriority(FlightPriority.HIGH));
        stats.setNormalFlights(flightRepository.countByPriority(FlightPriority.NORMAL));
        stats.setAvailableRunways(runwayRepository.countByStatus(RunwayStatus.AVAILABLE));
        stats.setOccupiedRunways(runwayRepository.countByStatus(RunwayStatus.OCCUPIED));
        stats.setMaintenanceRunways(runwayRepository.countByStatus(RunwayStatus.MAINTENANCE));
        stats.setTurnaroundBufferMinutes(turnaroundBufferMinutes);
        return stats;
    }

    @Transactional(readOnly = true)
    public AnalyticsDto getAnalytics() {
        List<Flight> flights = flightRepository.findAll();
        List<Runway> runways = runwayRepository.findAll();
        List<FlightSchedule> schedules = scheduleRepository.findAll();
        List<SchedulingHistory> history = historyRepository.findAll();

        AnalyticsDto dto = new AnalyticsDto();
        dto.setTotalFlights(flights.size());
        dto.setWaitingFlights(flights.stream().filter(f -> f.getStatus() == FlightStatus.WAITING).count());
        dto.setScheduledFlights(flights.stream().filter(f -> f.getStatus() == FlightStatus.SCHEDULED).count());
        dto.setCompletedFlights(flights.stream().filter(f -> f.getStatus() == FlightStatus.COMPLETED).count());
        dto.setCancelledFlights(flights.stream().filter(f -> f.getStatus() == FlightStatus.CANCELLED).count());
        dto.setEmergencyFlights(flights.stream().filter(f -> f.getPriority() == FlightPriority.EMERGENCY).count());
        dto.setHighPriorityFlights(flights.stream().filter(f -> f.getPriority() == FlightPriority.HIGH).count());
        dto.setNormalFlights(flights.stream().filter(f -> f.getPriority() == FlightPriority.NORMAL).count());
        dto.setArrivalFlights(flights.stream().filter(f -> f.getFlightType() == FlightType.ARRIVAL).count());
        dto.setDepartureFlights(flights.stream().filter(f -> f.getFlightType() == FlightType.DEPARTURE).count());
        dto.setSchedulingConflictsCount(history.stream()
                .filter(h -> "ASSIGNMENT_CONFLICT".equals(h.getAction()) || "ASSIGNMENT_DEFERRED".equals(h.getAction()))
                .count());

        long avail = runways.stream().filter(r -> r.getStatus() == RunwayStatus.AVAILABLE).count();
        long occ = runways.stream().filter(r -> r.getStatus() == RunwayStatus.OCCUPIED).count();
        long maint = runways.stream().filter(r -> r.getStatus() == RunwayStatus.MAINTENANCE).count();
        dto.setAvailableRunways(avail);
        dto.setOccupiedRunways(occ);
        dto.setMaintenanceRunways(maint);

        Map<Long, FlightSchedule> scheduleByFlightId = new HashMap<>();
        for (FlightSchedule s : schedules) {
            if (s.getFlight() != null) {
                scheduleByFlightId.put(s.getFlight().getId(), s);
            }
        }

        LocalDateTime now = LocalDateTime.now();
        double totalWaitMinutes = 0.0;
        int waitSampleCount = 0;

        Map<String, List<Double>> waitByDate = new TreeMap<>();
        Map<String, Long> countByDate = new TreeMap<>();

        for (Flight f : flights) {
            String dateKey = f.getScheduledTime().toLocalDate().toString();
            countByDate.merge(dateKey, 1L, Long::sum);

            if (f.getStatus() == FlightStatus.CANCELLED) {
                continue;
            }
            FlightSchedule s = scheduleByFlightId.get(f.getId());
            long mins = 0;
            boolean hasSample = false;
            if (s != null && f.getCreatedAt() != null && s.getAssignedTime() != null) {
                mins = Math.max(0, Duration.between(f.getCreatedAt(), s.getAssignedTime()).toMinutes());
                hasSample = true;
            } else if (f.getStatus() == FlightStatus.WAITING && f.getCreatedAt() != null) {
                mins = Math.max(0, Duration.between(f.getCreatedAt(), now).toMinutes());
                hasSample = true;
            }
            if (hasSample) {
                totalWaitMinutes += mins;
                waitSampleCount++;
                waitByDate.computeIfAbsent(dateKey, k -> new ArrayList<>()).add((double) mins);
            }
        }
        double avgWait = waitSampleCount > 0 ? Math.round((totalWaitMinutes / waitSampleCount) * 10.0) / 10.0 : 0.0;
        dto.setAverageWaitingTimeMinutes(avgWait);

        long operationalRunways = avail + occ;
        double utilization = operationalRunways > 0
                ? Math.round(((double) occ / operationalRunways) * 1000.0) / 10.0
                : 0.0;
        dto.setRunwayUtilizationPercent(utilization);

        Map<Long, List<FlightSchedule>> schedulesByRunway = new HashMap<>();
        for (FlightSchedule s : schedules) {
            if (s.getRunway() != null) {
                schedulesByRunway.computeIfAbsent(s.getRunway().getId(), k -> new ArrayList<>()).add(s);
            }
        }

        List<AnalyticsDto.RunwayUtilizationItem> breakdown = new ArrayList<>();
        for (Runway r : runways) {
            List<FlightSchedule> rSchedules = schedulesByRunway.getOrDefault(r.getId(), List.of());
            long totalMins = rSchedules.stream()
                    .mapToLong(s -> Math.max(0, Duration.between(s.getEstimatedStartTime(), s.getEstimatedEndTime()).toMinutes()))
                    .sum();
            breakdown.add(new AnalyticsDto.RunwayUtilizationItem(
                    r.getRunwayName(),
                    r.getRunwayType().name(),
                    r.getStatus().name(),
                    rSchedules.size(),
                    totalMins
            ));
        }
        dto.setRunwayBreakdown(breakdown);

        List<AnalyticsDto.DailyActivityItem> daily = new ArrayList<>();
        for (Map.Entry<String, Long> entry : countByDate.entrySet()) {
            List<Double> waits = waitByDate.getOrDefault(entry.getKey(), List.of());
            double dayAvg = waits.isEmpty() ? 0.0
                    : Math.round((waits.stream().mapToDouble(Double::doubleValue).average().orElse(0.0)) * 10.0) / 10.0;
            daily.add(new AnalyticsDto.DailyActivityItem(entry.getKey(), entry.getValue(), dayAvg));
        }
        dto.setDailyActivity(daily);

        return dto;
    }
}
