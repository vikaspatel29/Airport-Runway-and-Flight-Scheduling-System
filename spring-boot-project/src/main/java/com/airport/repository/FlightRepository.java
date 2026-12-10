package com.airport.repository;

import com.airport.model.Flight;
import com.airport.model.FlightPriority;
import com.airport.model.FlightStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FlightRepository extends JpaRepository<Flight, Long> {

    Optional<Flight> findByFlightNumberIgnoreCase(String flightNumber);

    boolean existsByFlightNumberIgnoreCase(String flightNumber);

    List<Flight> findByStatus(FlightStatus status);

    List<Flight> findByStatusOrderByInsertionOrderAsc(FlightStatus status);

    long countByStatus(FlightStatus status);

    long countByPriority(FlightPriority priority);

    long countByPriorityAndStatus(FlightPriority priority, FlightStatus status);

    @Query("SELECT COALESCE(MAX(f.insertionOrder), 0) FROM Flight f")
    Long findMaxInsertionOrder();
}
