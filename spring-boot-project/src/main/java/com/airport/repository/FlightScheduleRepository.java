package com.airport.repository;

import com.airport.model.FlightSchedule;
import com.airport.model.SchedulingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FlightScheduleRepository extends JpaRepository<FlightSchedule, Long> {

    List<FlightSchedule> findBySchedulingStatus(SchedulingStatus schedulingStatus);

    List<FlightSchedule> findByRunwayIdAndSchedulingStatus(Long runwayId, SchedulingStatus schedulingStatus);

    Optional<FlightSchedule> findByFlightId(Long flightId);

    boolean existsByFlightIdAndSchedulingStatus(Long flightId, SchedulingStatus schedulingStatus);

    boolean existsByRunwayIdAndSchedulingStatus(Long runwayId, SchedulingStatus schedulingStatus);
}
