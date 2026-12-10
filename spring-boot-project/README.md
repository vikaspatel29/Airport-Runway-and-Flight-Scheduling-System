# Airport Runway and Flight Scheduling System

An academic Data Structures and Algorithms (DSA) mini project built with **Java 17**, **Spring Boot 3**, **Spring Data JPA / Hibernate**, **PostgreSQL**, **Bootstrap 5**, **Chart.js**, and **JUnit 5 + Mockito**.

> **Academic Disclaimer:** This is an academic scheduling simulator designed to demonstrate DSA concepts and full-stack software engineering. It is not a real-world aviation control system.

---

## 1. System Architecture

The backend follows a strict layered Spring Boot architecture under `com.airport`:

- `controller`: REST API endpoints (`/api/flights`, `/api/runways`, `/api/scheduling`, `/api/dashboard`)
- `service`: Transactional business logic (`@Transactional`) and coordination between JPA repositories and the DSA engine
- `dsa`: Core Data Structures & Algorithms (`FlightPriorityQueue`, `FlightQueue`, `FlightSorter`, `RunwayScheduler`)
- `repository`: Spring Data JPA interfaces backed by PostgreSQL
- `model`: JPA entities (`Flight`, `Runway`, `FlightSchedule`, `SchedulingHistory`) with foreign keys and unique constraints
- `dto`: Validated request/response objects (`FlightRequest`, `RunwayRequest`, `SchedulingResultDto`, `QueueOverviewDto`, `DashboardStatsDto`)
- `exception`: Global `@RestControllerAdvice` exception handling returning structured JSON errors
- `config`: CORS configuration and `DataSeeder` (automatically seeds 5 runways and 12 realistic flights)

---

## 2. Data Structures & Algorithms (DSA) Explained

### A. `FlightPriorityQueue.java` (Binary Min-Heap)
Uses `java.util.PriorityQueue<Flight>` with a custom multi-key comparator:
1. **Priority Rank**: `EMERGENCY (1)` -> `HIGH (2)` -> `NORMAL (3)`
2. **Scheduled Time**: Earlier scheduled timestamp first
3. **Insertion Order**: Monotonic `insertionOrder` breaks ties deterministically (FIFO)

| Operation | Time Complexity | Space Complexity |
| :--- | :--- | :--- |
| `addFlight()` | $O(\log n)$ | $O(n)$ |
| `getNextFlight()` | $O(\log n)$ | $O(1)$ auxiliary |
| `peekNextFlight()` | $O(1)$ | $O(1)$ |
| `removeFlight()` | $O(n)$ | $O(1)$ |
| `displayQueue()` | $O(n \log n)$ | $O(n)$ |

### B. `FlightQueue.java` (FIFO Queue)
Uses `java.util.Queue<Flight>` backed by `LinkedList` to manage normal waiting flights in strict First-In, First-Out order.

| Operation | Time Complexity | Space Complexity |
| :--- | :--- | :--- |
| `enqueue()` / `dequeue()` / `peek()` / `isEmpty()` | $O(1)$ | $O(n)$ |
| `displayQueue()` | $O(n)$ | $O(n)$ |

### C. `FlightSorter.java` (Multi-Key Comparator + TimSort)
Provides a reusable `Comparator<Flight>` sorting flights by Priority -> Scheduled Time -> Insertion Order in $O(n \log n)$ time and $O(n)$ space.

### D. `RunwayScheduler.java` (Greedy Runway Allocation + Interval Conflict Detection)
1. Loads all `WAITING` flights into `FlightPriorityQueue`.
2. Extracts the highest-priority flight.
3. Filters runways by:
   - Status is `AVAILABLE` (rejects `OCCUPIED` and `MAINTENANCE`).
   - Compatibility (`MIXED` accepts all, `ARRIVAL` accepts `ARRIVAL`, `DEPARTURE` accepts `DEPARTURE`, `EMERGENCY` accepts `EMERGENCY` flights).
   - Interval overlap check with configurable turnaround buffer $B$ (default `10` minutes):
     $$\text{conflict} \iff \text{reqStart} < \text{existingEnd} + B \;\land\; \text{reqEnd} + B > \text{existingStart}$$
4. Prefers specialized runways first so `MIXED` runways remain flexible.
5. If no runway is available for the candidate, retains the candidate safely (zero flight loss) and checks subsequent eligible flights or returns a conflict message.

- **Time Complexity:** $O(n \log n + n \cdot r \cdot s)$ where $n$ = waiting flights, $r$ = runways, $s$ = active schedules per runway.
- **Space Complexity:** $O(n)$

---

## 3. Windows 11 Setup & Execution Commands

### Step 1: Create PostgreSQL Database
Open PowerShell or Command Prompt and connect to PostgreSQL:
```powershell
psql -U postgres
```
Inside `psql`:
```sql
CREATE DATABASE airport_scheduler_db;
\q
```

### Step 2: Configure Database Credentials (Environment Variables)
In Windows 11 PowerShell (inside `spring-boot-project`):
```powershell
$env:DB_URL="jdbc:postgresql://localhost:5432/airport_scheduler_db"
$env:DB_USERNAME="postgres"
$env:DB_PASSWORD="your_postgres_password"
```

### Step 3: Run JUnit 5 Unit Tests
```powershell
mvn test
```

### Step 4: Build & Run the Spring Boot Application
```powershell
mvn clean package
mvn spring-boot:run
```

### Step 5: Open the Web Application
Open your browser and visit:
```
http://localhost:8080
```

### Step 6: Test the REST APIs (PowerShell / curl)
```powershell
# Dashboard statistics
curl http://localhost:8080/api/dashboard/stats

# List all flights
curl http://localhost:8080/api/flights

# Register a new emergency flight
curl -X POST http://localhost:8080/api/flights `
  -H "Content-Type: application/json" `
  -d '{"flightNumber":"AI-999","airline":"Air India","source":"BOM","destination":"DEL","flightType":"ARRIVAL","priority":"EMERGENCY","scheduledTime":"2026-12-10T15:30:00","estimatedDuration":20}'

# Trigger DSA Greedy Runway Scheduler
curl -X POST http://localhost:8080/api/scheduling/assign

# View queues & history
curl http://localhost:8080/api/scheduling/queue
curl http://localhost:8080/api/scheduling/history
```
