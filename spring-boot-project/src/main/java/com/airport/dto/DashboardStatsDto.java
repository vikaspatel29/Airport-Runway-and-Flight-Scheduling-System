package com.airport.dto;

public class DashboardStatsDto {

    private long totalFlights;
    private long scheduledFlights;
    private long waitingFlights;
    private long completedFlights;
    private long emergencyFlights;
    private long highPriorityFlights;
    private long normalFlights;
    private long availableRunways;
    private long occupiedRunways;
    private long maintenanceRunways;
    private int turnaroundBufferMinutes;

    public long getTotalFlights() { return totalFlights; }
    public void setTotalFlights(long totalFlights) { this.totalFlights = totalFlights; }

    public long getScheduledFlights() { return scheduledFlights; }
    public void setScheduledFlights(long scheduledFlights) { this.scheduledFlights = scheduledFlights; }

    public long getWaitingFlights() { return waitingFlights; }
    public void setWaitingFlights(long waitingFlights) { this.waitingFlights = waitingFlights; }

    public long getCompletedFlights() { return completedFlights; }
    public void setCompletedFlights(long completedFlights) { this.completedFlights = completedFlights; }

    public long getEmergencyFlights() { return emergencyFlights; }
    public void setEmergencyFlights(long emergencyFlights) { this.emergencyFlights = emergencyFlights; }

    public long getHighPriorityFlights() { return highPriorityFlights; }
    public void setHighPriorityFlights(long highPriorityFlights) { this.highPriorityFlights = highPriorityFlights; }

    public long getNormalFlights() { return normalFlights; }
    public void setNormalFlights(long normalFlights) { this.normalFlights = normalFlights; }

    public long getAvailableRunways() { return availableRunways; }
    public void setAvailableRunways(long availableRunways) { this.availableRunways = availableRunways; }

    public long getOccupiedRunways() { return occupiedRunways; }
    public void setOccupiedRunways(long occupiedRunways) { this.occupiedRunways = occupiedRunways; }

    public long getMaintenanceRunways() { return maintenanceRunways; }
    public void setMaintenanceRunways(long maintenanceRunways) { this.maintenanceRunways = maintenanceRunways; }

    public int getTurnaroundBufferMinutes() { return turnaroundBufferMinutes; }
    public void setTurnaroundBufferMinutes(int turnaroundBufferMinutes) { this.turnaroundBufferMinutes = turnaroundBufferMinutes; }
}
