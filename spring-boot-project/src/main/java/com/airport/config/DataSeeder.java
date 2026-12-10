package com.airport.config;

import com.airport.model.*;
import com.airport.repository.FlightRepository;
import com.airport.repository.FlightScheduleRepository;
import com.airport.repository.RunwayRepository;
import com.airport.repository.SchedulingHistoryRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private final RunwayRepository runwayRepository;
    private final FlightRepository flightRepository;
    private final FlightScheduleRepository scheduleRepository;
    private final SchedulingHistoryRepository historyRepository;

    @Value("${airport.scheduler.seed-sample-data:true}")
    private boolean seedSampleData;

    public DataSeeder(RunwayRepository runwayRepository,
                      FlightRepository flightRepository,
                      FlightScheduleRepository scheduleRepository,
                      SchedulingHistoryRepository historyRepository) {
        this.runwayRepository = runwayRepository;
        this.flightRepository = flightRepository;
        this.scheduleRepository = scheduleRepository;
        this.historyRepository = historyRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!seedSampleData || runwayRepository.count() > 0 || flightRepository.count() > 0) {
            return;
        }

        Runway r1 = createRunway("RWY-09L", RunwayType.MIXED, RunwayStatus.AVAILABLE);
        Runway r2 = createRunway("RWY-27R", RunwayType.ARRIVAL, RunwayStatus.AVAILABLE);
        Runway r3 = createRunway("RWY-14", RunwayType.DEPARTURE, RunwayStatus.OCCUPIED);
        Runway r4 = createRunway("RWY-32", RunwayType.EMERGENCY, RunwayStatus.AVAILABLE);
        Runway r5 = createRunway("RWY-18C", RunwayType.MIXED, RunwayStatus.MAINTENANCE);
        runwayRepository.saveAll(List.of(r1, r2, r3, r4, r5));

        LocalDateTime base = LocalDateTime.now().withSecond(0).withNano(0);

        Flight f1 = createFlight("AI-911", "Air India", "BOM", "DEL", FlightType.ARRIVAL, FlightPriority.EMERGENCY, base.plusMinutes(5), 25, FlightStatus.WAITING, 1L);
        Flight f2 = createFlight("6E-777", "IndiGo", "DEL", "BLR", FlightType.DEPARTURE, FlightPriority.EMERGENCY, base.plusMinutes(12), 20, FlightStatus.WAITING, 2L);
        Flight f3 = createFlight("UK-802", "Vistara", "HYD", "DEL", FlightType.ARRIVAL, FlightPriority.HIGH, base.plusMinutes(10), 20, FlightStatus.WAITING, 3L);
        Flight f4 = createFlight("SG-404", "SpiceJet", "DEL", "CCU", FlightType.DEPARTURE, FlightPriority.HIGH, base.plusMinutes(15), 20, FlightStatus.WAITING, 4L);
        Flight f5 = createFlight("AI-101", "Air India", "DEL", "JFK", FlightType.DEPARTURE, FlightPriority.NORMAL, base.minusMinutes(5), 25, FlightStatus.SCHEDULED, 5L);
        Flight f6 = createFlight("6E-204", "IndiGo", "MAA", "DEL", FlightType.ARRIVAL, FlightPriority.NORMAL, base.plusMinutes(10), 20, FlightStatus.WAITING, 6L);
        Flight f7 = createFlight("QP-318", "Akasa Air", "DEL", "GOI", FlightType.DEPARTURE, FlightPriority.NORMAL, base.plusMinutes(20), 20, FlightStatus.WAITING, 7L);
        Flight f8 = createFlight("EK-512", "Emirates", "DXB", "DEL", FlightType.ARRIVAL, FlightPriority.NORMAL, base.plusMinutes(25), 30, FlightStatus.WAITING, 8L);
        Flight f9 = createFlight("LH-760", "Lufthansa", "FRA", "DEL", FlightType.ARRIVAL, FlightPriority.NORMAL, base.plusMinutes(40), 25, FlightStatus.WAITING, 9L);
        Flight f10 = createFlight("AI-505", "Air India", "DEL", "SIN", FlightType.DEPARTURE, FlightPriority.NORMAL, base.plusMinutes(45), 20, FlightStatus.WAITING, 10L);
        Flight f11 = createFlight("UK-945", "Vistara", "BOM", "DEL", FlightType.ARRIVAL, FlightPriority.NORMAL, base.plusMinutes(60), 20, FlightStatus.WAITING, 11L);
        Flight f12 = createFlight("6E-519", "IndiGo", "DEL", "PNQ", FlightType.DEPARTURE, FlightPriority.NORMAL, base.plusMinutes(75), 15, FlightStatus.WAITING, 12L);

        flightRepository.saveAll(List.of(f1, f2, f3, f4, f5, f6, f7, f8, f9, f10, f11, f12));

        FlightSchedule initialSchedule = new FlightSchedule();
        initialSchedule.setFlight(f5);
        initialSchedule.setRunway(r3);
        initialSchedule.setAssignedTime(base.minusMinutes(5));
        initialSchedule.setEstimatedStartTime(f5.getScheduledTime());
        initialSchedule.setEstimatedEndTime(f5.getScheduledTime().plusMinutes(f5.getEstimatedDuration()));
        initialSchedule.setSchedulingStatus(SchedulingStatus.ACTIVE);
        scheduleRepository.save(initialSchedule);

        historyRepository.save(new SchedulingHistory(
                f5.getId(), f5.getFlightNumber(), r3.getId(), r3.getRunwayName(),
                "FLIGHT_SCHEDULED", "WAITING", "SCHEDULED", "SCHEDULED",
                "Initial active assignment: AI-101 (NORMAL DEPARTURE) assigned to RWY-14"
        ));
    }

    private Runway createRunway(String name, RunwayType type, RunwayStatus status) {
        Runway r = new Runway();
        r.setRunwayName(name);
        r.setRunwayType(type);
        r.setStatus(status);
        return r;
    }

    private Flight createFlight(String number, String airline, String src, String dst,
                                FlightType type, FlightPriority priority, LocalDateTime time,
                                int duration, FlightStatus status, long order) {
        Flight f = new Flight();
        f.setFlightNumber(number);
        f.setAirline(airline);
        f.setSource(src);
        f.setDestination(dst);
        f.setFlightType(type);
        f.setPriority(priority);
        f.setScheduledTime(time);
        f.setEstimatedDuration(duration);
        f.setStatus(status);
        f.setInsertionOrder(order);
        return f;
    }
}
