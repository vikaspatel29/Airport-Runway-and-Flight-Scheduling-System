package com.airport.dto;

import java.util.List;

public class AnalyticsDto {

    public static class RunwayUtilizationItem {
        private String runwayName;
        private String runwayType;
        private String status;
        private long assignedCount;
        private long totalMinutes;

        public RunwayUtilizationItem() {}

        public RunwayUtilizationItem(String runwayName, String runwayType, String status,
                                     long assignedCount, long totalMinutes) {
            this.runwayName = runwayName;
            this.runwayType = runwayType;
            this.status = status;
            this.assignedCount = assignedCount;
            this.totalMinutes = totalMinutes;
        }

        public String getRunwayName() { return runwayName; }
        public String getRunwayType() { return runwayType; }
        public String getStatus() { return status; }
        public long getAssignedCount() { return assignedCount; }
        public long getTotalMinutes() { return totalMinutes; }
    }

    public static class DailyActivityItem {
        private String date;
        private long flightCount;
        private double avgWaitMinutes;

        public DailyActivityItem() {}

        public DailyActivityItem(String date, long flightCount, double avgWaitMinutes) {
            this.date = date;
            this.flightCount = flightCount;
            this.avgWaitMinutes = avgWaitMinutes;
        }

        public String getDate() { return date; }
        public long getFlightCount() { return flightCount; }
        public double getAvgWaitMinutes() { return avgWaitMinutes; }
    }

    private long totalFlights;
    private long waitingFlights;
    private long scheduledFlights;
    private long completedFlights;
    private long cancelledFlights;
    private long emergencyFlights;
    private long highPriorityFlights;
    private long normalFlights;
    private long arrivalFlights;
    private long departureFlights;
    private long schedulingConflictsCount;
    private double averageWaitingTimeMinutes;
    private double runwayUtilizationPercent;
    private long availableRunways;
    private long occupiedRunways;
    private long maintenanceRunways;
    private List<RunwayUtilizationItem> runwayBreakdown;
    private List<DailyActivityItem> dailyActivity;

    public long getTotalFlights() { return totalFlights; }
    public void setTotalFlights(long totalFlights) { this.totalFlights = totalFlights; }

    public long getWaitingFlights() { return waitingFlights; }
    public void setWaitingFlights(long waitingFlights) { this.waitingFlights = waitingFlights; }

    public long getScheduledFlights() { return scheduledFlights; }
    public void setScheduledFlights(long scheduledFlights) { this.scheduledFlights = scheduledFlights; }

    public long getCompletedFlights() { return completedFlights; }
    public void setCompletedFlights(long completedFlights) { this.completedFlights = completedFlights; }

    public long getCancelledFlights() { return cancelledFlights; }
    public void setCancelledFlights(long cancelledFlights) { this.cancelledFlights = cancelledFlights; }

    public long getEmergencyFlights() { return emergencyFlights; }
    public void setEmergencyFlights(long emergencyFlights) { this.emergencyFlights = emergencyFlights; }

    public long getHighPriorityFlights() { return highPriorityFlights; }
    public void setHighPriorityFlights(long highPriorityFlights) { this.highPriorityFlights = highPriorityFlights; }

    public long getNormalFlights() { return normalFlights; }
    public void setNormalFlights(long normalFlights) { this.normalFlights = normalFlights; }

    public long getArrivalFlights() { return arrivalFlights; }
    public void setArrivalFlights(long arrivalFlights) { this.arrivalFlights = arrivalFlights; }

    public long getDepartureFlights() { return departureFlights; }
    public void setDepartureFlights(long departureFlights) { this.departureFlights = departureFlights; }

    public long getSchedulingConflictsCount() { return schedulingConflictsCount; }
    public void setSchedulingConflictsCount(long schedulingConflictsCount) { this.schedulingConflictsCount = schedulingConflictsCount; }

    public double getAverageWaitingTimeMinutes() { return averageWaitingTimeMinutes; }
    public void setAverageWaitingTimeMinutes(double averageWaitingTimeMinutes) { this.averageWaitingTimeMinutes = averageWaitingTimeMinutes; }

    public double getRunwayUtilizationPercent() { return runwayUtilizationPercent; }
    public void setRunwayUtilizationPercent(double runwayUtilizationPercent) { this.runwayUtilizationPercent = runwayUtilizationPercent; }

    public long getAvailableRunways() { return availableRunways; }
    public void setAvailableRunways(long availableRunways) { this.availableRunways = availableRunways; }

    public long getOccupiedRunways() { return occupiedRunways; }
    public void setOccupiedRunways(long occupiedRunways) { this.occupiedRunways = occupiedRunways; }

    public long getMaintenanceRunways() { return maintenanceRunways; }
    public void setMaintenanceRunways(long maintenanceRunways) { this.maintenanceRunways = maintenanceRunways; }

    public List<RunwayUtilizationItem> getRunwayBreakdown() { return runwayBreakdown; }
    public void setRunwayBreakdown(List<RunwayUtilizationItem> runwayBreakdown) { this.runwayBreakdown = runwayBreakdown; }

    public List<DailyActivityItem> getDailyActivity() { return dailyActivity; }
    public void setDailyActivity(List<DailyActivityItem> dailyActivity) { this.dailyActivity = dailyActivity; }
}
