package com.airport.repository;

import com.airport.model.SchedulingHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SchedulingHistoryRepository extends JpaRepository<SchedulingHistory, Long> {

    List<SchedulingHistory> findAllByOrderByTimestampDesc();
}
