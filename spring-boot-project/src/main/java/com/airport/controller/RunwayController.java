package com.airport.controller;

import com.airport.dto.RunwayRequest;
import com.airport.model.Runway;
import com.airport.service.RunwayService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/runways")
public class RunwayController {

    private final RunwayService runwayService;

    public RunwayController(RunwayService runwayService) {
        this.runwayService = runwayService;
    }

    @PostMapping
    public ResponseEntity<Runway> createRunway(@Valid @RequestBody RunwayRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(runwayService.createRunway(request));
    }

    @GetMapping
    public ResponseEntity<List<Runway>> getAllRunways() {
        return ResponseEntity.ok(runwayService.getAllRunways());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Runway> getRunwayById(@PathVariable Long id) {
        return ResponseEntity.ok(runwayService.getRunwayById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Runway> updateRunway(@PathVariable Long id, @Valid @RequestBody RunwayRequest request) {
        return ResponseEntity.ok(runwayService.updateRunway(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRunway(@PathVariable Long id) {
        runwayService.deleteRunway(id);
        return ResponseEntity.noContent().build();
    }
}
