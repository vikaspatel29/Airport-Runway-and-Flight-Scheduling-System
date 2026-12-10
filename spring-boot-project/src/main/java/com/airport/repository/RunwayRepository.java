package com.airport.repository;

import com.airport.model.Runway;
import com.airport.model.RunwayStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RunwayRepository extends JpaRepository<Runway, Long> {

    Optional<Runway> findByRunwayNameIgnoreCase(String runwayName);

    boolean existsByRunwayNameIgnoreCase(String runwayName);

    List<Runway> findByStatus(RunwayStatus status);

    long countByStatus(RunwayStatus status);
}
