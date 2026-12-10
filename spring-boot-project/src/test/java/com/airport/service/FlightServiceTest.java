package com.airport.service;

import com.airport.dto.FlightRequest;
import com.airport.exception.DuplicateResourceException;
import com.airport.model.*;
import com.airport.repository.FlightRepository;
import com.airport.repository.FlightScheduleRepository;
import com.airport.repository.SchedulingHistoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FlightServiceTest {

    @Mock
    private FlightRepository flightRepository;

    @Mock
    private FlightScheduleRepository scheduleRepository;

    @Mock
    private SchedulingHistoryRepository historyRepository;

    @InjectMocks
    private FlightService flightService;

    private FlightRequest validRequest(String flightNum) {
        FlightRequest req = new FlightRequest();
        req.setFlightNumber(flightNum);
        req.setAirline("Air India");
        req.setSource("DEL");
        req.setDestination("BOM");
        req.setFlightType(FlightType.ARRIVAL);
        req.setPriority(FlightPriority.NORMAL);
        req.setScheduledTime(LocalDateTime.of(2026, 12, 10, 14, 0));
        req.setEstimatedDuration(20);
        return req;
    }

    @Test
    void createsFlightSuccessfullyWhenUnique() {
        FlightRequest req = validRequest("ai-808");
        when(flightRepository.existsByFlightNumberIgnoreCase("AI-808")).thenReturn(false);
        when(flightRepository.findMaxInsertionOrder()).thenReturn(12L);
        when(flightRepository.save(any(Flight.class))).thenAnswer(inv -> {
            Flight f = inv.getArgument(0);
            f.setId(13L);
            return f;
        });

        Flight saved = flightService.createFlight(req);

        assertEquals("AI-808", saved.getFlightNumber());
        assertEquals(13L, saved.getInsertionOrder());
        assertEquals(FlightStatus.WAITING, saved.getStatus());
        verify(historyRepository, times(1)).save(any(SchedulingHistory.class));
    }

    @Test
    void throwsDuplicateExceptionForExistingFlightNumber() {
        FlightRequest req = validRequest("AI-101");
        when(flightRepository.existsByFlightNumberIgnoreCase("AI-101")).thenReturn(true);

        assertThrows(DuplicateResourceException.class, () -> flightService.createFlight(req));
        verify(flightRepository, never()).save(any());
    }

    @Test
    void cancelsWaitingFlightAndLogsHistory() {
        Flight waiting = new Flight();
        waiting.setId(5L);
        waiting.setFlightNumber("UK-802");
        waiting.setStatus(FlightStatus.WAITING);

        when(flightRepository.findById(5L)).thenReturn(java.util.Optional.of(waiting));
        when(scheduleRepository.existsByFlightIdAndSchedulingStatus(5L, SchedulingStatus.ACTIVE)).thenReturn(false);
        when(flightRepository.save(any(Flight.class))).thenAnswer(inv -> inv.getArgument(0));

        Flight cancelled = flightService.cancelFlight(5L);

        assertEquals(FlightStatus.CANCELLED, cancelled.getStatus());
        verify(historyRepository, times(1)).save(any(SchedulingHistory.class));
    }

    @Test
    void preventsDuplicateAssignmentDuringReschedule() {
        Flight scheduled = new Flight();
        scheduled.setId(7L);
        scheduled.setFlightNumber("AI-101");
        scheduled.setStatus(FlightStatus.SCHEDULED);

        com.airport.dto.RescheduleRequest req = new com.airport.dto.RescheduleRequest();
        req.setScheduledTime(LocalDateTime.of(2026, 12, 10, 16, 0));

        when(flightRepository.findById(7L)).thenReturn(java.util.Optional.of(scheduled));
        when(scheduleRepository.existsByFlightIdAndSchedulingStatus(7L, SchedulingStatus.ACTIVE)).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> flightService.rescheduleFlight(7L, req));
    }

    @Test
    void reschedulesWaitingOrCancelledFlightAndRestoresWaitingStatus() {
        Flight cancelled = new Flight();
        cancelled.setId(8L);
        cancelled.setFlightNumber("SG-404");
        cancelled.setStatus(FlightStatus.CANCELLED);
        cancelled.setPriority(FlightPriority.NORMAL);

        com.airport.dto.RescheduleRequest req = new com.airport.dto.RescheduleRequest();
        req.setScheduledTime(LocalDateTime.of(2026, 12, 10, 17, 30));
        req.setPriority(FlightPriority.HIGH);
        req.setEstimatedDuration(25);

        when(flightRepository.findById(8L)).thenReturn(java.util.Optional.of(cancelled));
        when(scheduleRepository.existsByFlightIdAndSchedulingStatus(8L, SchedulingStatus.ACTIVE)).thenReturn(false);
        when(flightRepository.save(any(Flight.class))).thenAnswer(inv -> inv.getArgument(0));

        Flight rescheduled = flightService.rescheduleFlight(8L, req);

        assertEquals(FlightStatus.WAITING, rescheduled.getStatus());
        assertEquals(FlightPriority.HIGH, rescheduled.getPriority());
        assertEquals(25, rescheduled.getEstimatedDuration());
        verify(historyRepository, times(1)).save(any(SchedulingHistory.class));
    }
}
