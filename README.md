<div align="center">

# ✈️ AeroSchedule ATC

### Airport Runway and Flight Scheduling System

An academic Data Structures and Algorithms (DSA) simulator and operations management dashboard demonstrating real-world scheduling, runway conflict prevention, and priority queue dispatching.

> **Disclaimer:** AeroSchedule ATC is an academic DSA scheduling simulator built for educational purposes. It is **not** a certified real-world Air Traffic Control (ATC) system.

[![Java](https://img.shields.io/badge/Java-17-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Spring Data JPA](https://img.shields.io/badge/Spring%20Data%20JPA-Hibernate-59666C?style=for-the-badge&logo=hibernate&logoColor=white)](https://spring.io/projects/spring-data-jpa)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bootstrap 5](https://img.shields.io/badge/Bootstrap-5.3.3-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)](https://getbootstrap.com/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.x-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org/)
[![JUnit 5](https://img.shields.io/badge/JUnit-5%20%2B%20Mockito-25A162?style=for-the-badge&logo=junit5&logoColor=white)](https://junit.org/junit5/)

</div>

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Technology Stack](#3-technology-stack)
4. [Data Structures and Algorithms](#4-data-structures-and-algorithms)
5. [Project Architecture](#5-project-architecture)
6. [Project Screenshots](#6-project-screenshots)
7. [Installation and Setup](#7-installation-and-setup)
8. [Database Configuration](#8-database-configuration)
9. [API Documentation](#9-api-documentation)
10. [Project Workflow](#10-project-workflow)
11. [Testing](#11-testing)
12. [Future Enhancements](#12-future-enhancements)
13. [Project Team](#13-project-team)
14. [Contribution and License](#14-contribution-and-license)

---

## 1. Project Overview

### What AeroSchedule ATC Is
**AeroSchedule ATC** is a full-stack academic airport operations simulator designed to model how incoming arrivals and outgoing departures are queued, prioritized, validated for time-slot safety, and allocated across multiple airport runways.

### Why the Project Was Developed
In introductory and intermediate Data Structures and Algorithms coursework, queues, heaps, comparators, hash maps, and greedy algorithms are often studied in isolation. This project demonstrates how those foundational data structures work together inside a transactional backend system backed by relational persistence (**PostgreSQL**) and interactive operations dashboards.

### Problems Addressed
- **Priority Preemption:** Ensuring `EMERGENCY` flights (such as medical or fuel emergencies) bypass `HIGH` and `NORMAL` traffic without starving regular flights.
- **Fair Tie-Breaking:** Resolving ties among equal-priority flights deterministically using scheduled departure/arrival time and registration sequence (`insertionOrder`).
- **Runway Time Conflicts:** Preventing double-booking of runways and enforcing a configurable **10-minute turnaround safety buffer** between consecutive operations.
- **Compatibility Enforcement:** Restricting runways by operational role (`ARRIVAL`, `DEPARTURE`, `MIXED`, `EMERGENCY`) and operational status (`AVAILABLE`, `OCCUPIED`, `MAINTENANCE`).
- **Auditability & Recovery:** Recording every registration, assignment, conflict, cancellation, rescheduling, and runway release in a persistent scheduling audit log.

### How DSA Optimizes Scheduling
Rather than scanning unsorted database lists repeatedly or arbitrarily picking runways, AeroSchedule ATC combines:
- A **Min-Heap Priority Queue** (`FlightPriorityQueue`) for $O(\log n)$ priority extraction.
- A **FIFO Queue** (`FlightQueue`) for strict arrival-order visibility of `NORMAL` traffic.
- A **Multi-Key Custom Comparator** (`FlightSorter`) for deterministic ordering and non-destructive sorted snapshots.
- **HashMap Indexing** (`HashMap<Long, List<FlightSchedule>>`) for $O(1)$ per-runway schedule lookups.
- **Greedy Runway Allocation & Interval Overlap Detection** (`RunwayScheduler`) that prefers specialized runways (`EMERGENCY`, `ARRIVAL`, `DEPARTURE`) before falling back to `MIXED` runways while suggesting conflict-free alternatives when manual assignments collide.

---

## 2. Key Features

All features listed below are verified directly from the existing source code (`spring-boot-project/` and the root `src/` React workspace):

### Core Operational Features
- **Flight Operations Management (CRUD):** Register arrivals and departures with flight number uniqueness validation, airline, origin/destination IATA codes, flight type (`ARRIVAL` / `DEPARTURE`), priority (`EMERGENCY`, `HIGH`, `NORMAL`), scheduled timestamp, and estimated runway duration.
- **Flight Cancellation & Rescheduling:** Cancel `WAITING` or `SCHEDULED` flights (automatically releasing any occupied runway and cleaning up active schedules) or reschedule waiting/cancelled flights back into `WAITING` while preventing duplicate assignments inside `@Transactional` database transactions.
- **Runway Control (CRUD):** Create, edit, delete, and manage runway types (`ARRIVAL`, `DEPARTURE`, `MIXED`, `EMERGENCY`) and statuses (`AVAILABLE`, `OCCUPIED`, `MAINTENANCE`), while guarding against deletion of runways with active assignments.
- **Smart Automatic Scheduling:** Dispatches the highest-priority eligible flight onto the best compatible, conflict-free runway while retaining unassignable flights safely in the queue without losing records.
- **Manual Runway Allocation & Pre-Check:** Supports dry-run conflict checks (`POST /api/scheduling/check-conflict`) and manual assignment (`POST /api/scheduling/assign-manual`), rejecting conflicting slots with `409 Conflict` and returning compatible alternative runway suggestions.
- **Runway Release & Completion:** Completes active schedules (`POST /api/scheduling/release/{scheduleId}`), transitions the flight to `COMPLETED`, and frees the runway back to `AVAILABLE`.
- **Emergency Alerting:** Surfaces live dashboard banners whenever `EMERGENCY` flights are waiting in the queue or active.
- **Role View Toggle (Academic UI Profile):** Switches UI permissions between `Admin` (full create/edit/delete/schedule controls) and `Air Traffic Controller` (operations dispatch & release focus) in both the React and Bootstrap interfaces.

### Visualization, Timeline, Analytics & Audit Features
- **Flight Timeline:** Visualizes `WAITING`, `SCHEDULED`/`ACTIVE`, `COMPLETED`, and `CANCELLED` flight slots with runway assignments and start/end windows.
- **Analytics & Reports (`Chart.js`):** Computes real-time metrics from backend records—total flights, average waiting time (minutes), runway utilization percentage, scheduling conflicts count, priority breakdown, arrival vs. departure split, per-runway utilization, and daily activity trends—with **CSV report export** in the React interface (`AnalyticsView.tsx`).
- **Scheduling History Audit Log:** Persists and displays timestamped audit events (`FLIGHT_CREATED`, `FLIGHT_SCHEDULED`, `ASSIGNMENT_CONFLICT`, `ASSIGNMENT_DEFERRED`, `FLIGHT_COMPLETED`, `FLIGHT_RESCHEDULED`, `FLIGHT_CANCELLED`, etc.) with previous and new statuses.
- **DSA Visualization Lab & Java Source Blueprint:** Dedicated interactive lab in the React interface (`JavaBlueprintView.tsx`) plus explanation views in the Spring Boot UI (`index.html`), visualizing Min-Heap sift-up/extract-min, FIFO enqueue/dequeue, multi-key Comparator sorting, Greedy runway matching, HashMap schedule indexing, and live inspection of the `/spring-boot-project/` Java source files via `/api/java-blueprint`.

---

## 3. Technology Stack

| Layer | Technology | Version / Details | Source |
| :--- | :--- | :--- | :--- |
| **Backend Language** | Java | 17 | `spring-boot-project/pom.xml` |
| **Backend Framework** | Spring Boot (Web, Data JPA, Validation) | 3.3.5 | `spring-boot-project/pom.xml` |
| **Database** | PostgreSQL | Relational DB (`airport_scheduler_db`) | `schema.sql`, `application.properties` |
| **ORM** | Hibernate / Spring Data JPA | `ddl-auto=update`, `PostgreSQLDialect` | `application.properties` |
| **Build Tool (Backend)** | Maven | `spring-boot-maven-plugin` | `spring-boot-project/pom.xml` |
| **Testing (Backend)** | JUnit 5 & Mockito | `spring-boot-starter-test` | `spring-boot-project/pom.xml` |
| **Spring Boot Static UI** | HTML5, CSS3, Vanilla JS, Bootstrap, Chart.js | Bootstrap `5.3.3`, Chart.js `4.4.3` | `spring-boot-project/src/main/resources/static/` |
| **Modern Aviation SPA** | React, TypeScript, Tailwind CSS, Chart.js, Lucide, Motion | React `19.0.1`, Vite `8.3.0`, Tailwind `4.3.3`, Chart.js `4.6.3` | `package.json`, `src/` |
| **Preview / Mirror Server** | Node.js, Express, `tsx` | Express `4.21.2`, `tsx` `4.21.0` | `package.json`, `server.ts` |

---

## 4. Data Structures and Algorithms

AeroSchedule ATC implements its core scheduling algorithms in `spring-boot-project/src/main/java/com/airport/dsa/` (and mirrors them in `src/dsa/schedulerEngine.ts` for the interactive React sandbox).

### Summary Complexity Table

| Component / Class | Data Structure / Algorithm | Key Operations & Time Complexity | Space Complexity |
| :--- | :--- | :--- | :--- |
| `FlightPriorityQueue` | Binary Min-Heap (`java.util.PriorityQueue`) | `addFlight`: $O(\log n)$ · `getNextFlight`: $O(\log n)$ · `peekNextFlight`: $O(1)$ · `removeFlightById`: $O(n)$ · `displayQueue`: $O(n \log n)$ | $O(n)$ |
| `FlightQueue` | FIFO Queue (`LinkedList` implementing `Queue`) | `enqueue`: $O(1)$ · `dequeue`: $O(1)$ · `peek`: $O(1)$ · `displayQueue`: $O(n)$ | $O(n)$ |
| `FlightSorter` | Multi-key `Comparator` + TimSort (`List.sort`) | `sortByPriority`: $O(n \log n)$ · `sortByScheduledTime`: $O(n \log n)$ | $O(n)$ |
| `RunwayScheduler` (Index) | Hash Table (`HashMap<Long, List<FlightSchedule>>`) | `indexActiveSchedulesByRunway`: $O(s)$ build · $O(1)$ average lookup per runway | $O(s)$ |
| `RunwayScheduler` (Conflict) | Interval Overlap Check with Turnaround Buffer $B$ | `findConflictingSchedule` / `hasTimeConflict`: $O(k)$ per runway | $O(1)$ extra |
| `RunwayScheduler` (Dispatch) | Greedy Priority Allocation + Alternative Finder | `scheduleNextEligibleFlight`: $O(n \log n + s + n \cdot r \cdot k)$ · `evaluateAssignment`: $O(s + r \cdot k)$ | $O(n + s)$ |

> Notation: $n$ = waiting flights, $r$ = total runways, $s$ = active schedules, $k$ = active schedules on a single runway ($k \le s$).

---

### 4.1 Priority Queue (Min-Heap) — `FlightPriorityQueue.java`
- **Where Used:** Core queue engine in `SchedulingService.assignNextFlight()`, `SchedulingService.getQueueOverview()`, and `RunwayScheduler.scheduleNextEligibleFlight()`.
- **Why Used:** When multiple flights wait simultaneously, emergency landings and high-priority departures must immediately jump ahead of normal traffic without scanning and sorting the entire waiting list on every insertion or extraction.
- **How It Works:** Wraps `java.util.PriorityQueue<Flight>` backed by a binary min-heap parameterized by `FlightSorter.getFlightComparator()`. Priority rank mapping ensures `EMERGENCY (1) < HIGH (2) < NORMAL (3)`. `displayQueue()` creates a shallow copy of the heap and sorts it into a non-destructive snapshot list so viewing the UI never mutates heap structure.
- **Complexity:** Insertion `offer()` and extraction `poll()` run in $O(\log n)$; `peek()` runs in $O(1)$; full ordered snapshot runs in $O(n \log n)$; space is $O(n)$.

### 4.2 FIFO Queue — `FlightQueue.java`
- **Where Used:** Tracks `NORMAL` priority waiting flights in strict First-In, First-Out arrival order (`SchedulingService.getQueueOverview()` and `DSA Visualization Lab`).
- **Why Used:** Demonstrates classic linear queueing behavior for regular commercial operations where fairness follows registration arrival order rather than priority preemption.
- **How It Works:** Uses `java.util.LinkedList<Flight>` behind the `java.util.Queue<Flight>` interface. `enqueue(flight)` appends to the tail (`offer()`), and `dequeue()` removes from the head (`poll()`).
- **Complexity:** `enqueue()`, `dequeue()`, `peek()`, and `isEmpty()` each run in $O(1)$ time; `displayQueue()` traverses the list in $O(n)$ time and $O(n)$ space.

### 4.3 Custom Multi-Key Comparator & Sorting — `FlightSorter.java`
- **Where Used:** Powers `FlightPriorityQueue`, sorts queue inspection snapshots, and provides chronological timeline ordering (`sortByScheduledTime`).
- **Why Used:** A single priority enum is insufficient when multiple emergencies or high-priority flights arrive around the same window—ties must break consistently and fairly.
- **How It Works:** Chains three deterministic comparison keys inside `getFlightComparator()`:
  1. **Priority Rank:** `EMERGENCY (1)` $\rightarrow$ `HIGH (2)` $\rightarrow$ `NORMAL (3)`
  2. **Scheduled Time:** Earlier `LocalDateTime` first
  3. **Insertion Order:** Lower `insertionOrder` (monotonically assigned on registration) first
  `sortByPriority()` and `sortByScheduledTime()` copy the input into a new `ArrayList` and run `List.sort()` (Java's **TimSort**).
- **Complexity:** $O(n \log n)$ worst/average time ($O(n)$ best case on nearly sorted input with TimSort), $O(n)$ auxiliary space.

### 4.4 HashMap Runway Indexing — `RunwayScheduler.java`, `SchedulingService.java`, `DashboardService.java`
- **Where Used:**
  - `RunwayScheduler.indexActiveSchedulesByRunway()` groups `ACTIVE` schedules into `Map<Long, List<FlightSchedule>>` keyed by `runway.getId()`.
  - `SchedulingService.getTimeline()` and `DashboardService.getAnalytics()` build `Map<Long, FlightSchedule>` keyed by `flight.getId()` to associate flights with schedules without nested loops.
- **Why Used:** Avoids $O(r \cdot s)$ repeated linear scans of all schedules when evaluating runway conflicts or building analytics/timelines.
- **How It Works:** Performs one $O(s)$ pass over active schedules using `computeIfAbsent()`, enabling $O(1)$ average-time lookup of a runway's schedule list during greedy selection and conflict checks.
- **Complexity:** $O(s)$ build time, $O(1)$ average lookup, $O(s)$ space.

### 4.5 Greedy Runway Allocation — `RunwayScheduler.scheduleNextEligibleFlight()`
- **Where Used:** Automatic dispatch via `POST /api/scheduling/assign` ("Schedule Next Flight").
- **Why Used:** Finds the best immediate valid runway for the highest-priority eligible flight without backtracking over all possible future combinations, keeping dispatch fast and predictable.
- **How It Works:**
  1. Loads all `WAITING` flights into `FlightPriorityQueue`.
  2. Iteratively polls the top flight candidate from the Min-Heap.
  3. Checks runways in `findBestRunwayForFlight()`:
     - Skips runways that are `OCCUPIED` or in `MAINTENANCE`.
     - Verifies type compatibility via `isRunwayCompatible()`:
       - `MIXED` accepts any flight type/priority.
       - `ARRIVAL` accepts only `ARRIVAL` flights.
       - `DEPARTURE` accepts only `DEPARTURE` flights.
       - `EMERGENCY` accepts only `EMERGENCY` priority flights.
     - Verifies zero time conflict (including the 10-minute turnaround buffer).
     - **Greedy preference:** Immediately selects the first compatible **specialized** runway (`EMERGENCY`, `ARRIVAL`, or `DEPARTURE`), preserving `MIXED` runways as a fallback if no specialized runway is available.
  4. If the top candidate has no free compatible runway right now, it is safely placed in `retainedFlights` (not dropped), and the scheduler checks the next eligible flight in priority order.
- **Complexity:** $O(n \log n + s + n \cdot r \cdot k)$ time and $O(n + s)$ space.

### 4.6 Runway Conflict Detection & Turnaround Buffer — `RunwayScheduler.evaluateAssignment()` & `findConflictingSchedule()`
- **Where Used:** Every automatic assignment, manual assignment (`POST /api/scheduling/assign-manual`), and dry-run conflict check (`POST /api/scheduling/check-conflict`).
- **Why Used:** Prevents simultaneous runway occupation and enforces wake-turbulence / runway-clearing safety gaps.
- **How It Works:** Given a requested interval $[\text{reqStart}, \text{reqEnd}]$ (where $\text{reqEnd} = \text{reqStart} + \text{estimatedDuration}$) and turnaround buffer $B = 10$ minutes (`airport.scheduler.turnaround-buffer-minutes`), a conflict occurs against an `ACTIVE` schedule $[\text{existingStart}, \text{existingEnd}]$ if and only if:
  $$\text{reqStart} < (\text{existingEnd} + B) \quad \land \quad (\text{reqEnd} + B) > \text{existingStart}$$
  Boundary contacts separated by exactly $B$ minutes (e.g., existing ends at `10:20`, buffer `10` min, next starts at `10:30`) are permitted. When a conflict or maintenance restriction is detected, `suggestAlternativeRunways()` scans all other runways and returns every compatible, conflict-free option.
- **Complexity:** $O(k)$ per runway conflict check; $O(s + r \cdot k)$ when evaluating an assignment and generating alternative runway suggestions.

---

## 5. Project Architecture

This repository includes **two** aligned web interfaces sharing the exact same REST API contract and DSA behavior:
1. **Primary Production/Academic Stack (`/spring-boot-project/`):** Java 17 + Spring Boot 3.3.5 + Spring Data JPA/Hibernate + PostgreSQL + Bootstrap 5.3.3 static frontend on port **`8080`**.
2. **Modern Operations SPA + Sandbox Server (root `/`):** React 19 + TypeScript + Tailwind CSS v4 + Chart.js 4.6.3 served by an Express/Vite server on port **`3000`** (`server.ts`), which mirrors all REST endpoints in memory for quick UI testing and serves `/spring-boot-project/` Java source files to the **DSA Visualization Lab**.

### System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Web Interfaces"]
        UI_SB["Bootstrap 5 + Chart.js Static UI<br/>(Spring Boot :8080)"]
        UI_REACT["React 19 + TypeScript + Tailwind UI<br/>(Vite / Express :3000)"]
    end

    subgraph SpringBoot["Spring Boot Backend (:8080)"]
        CTRL["REST Controllers<br/>Flight | Runway | Scheduling | Dashboard"]
        SVC["Service Layer (@Transactional)<br/>FlightService | RunwayService<br/>SchedulingService | DashboardService"]
        DSA["DSA Engine (com.airport.dsa)<br/>FlightPriorityQueue | FlightQueue<br/>FlightSorter | RunwayScheduler"]
        REPO["Spring Data JPA Repositories<br/>Hibernate ORM"]
    end

    subgraph ExpressSandbox["Express Preview Mirror (:3000)"]
        EXP["Express API Mirror (server.ts)<br/>+ /api/java-blueprint"]
        TS_DSA["TypeScript DSA Mirror<br/>(src/dsa/schedulerEngine.ts)"]
    end

    PG[("PostgreSQL Database<br/>airport_scheduler_db<br/>flights | runways<br/>flight_schedules | scheduling_history")]

    UI_SB -->|"HTTP /api/*"| CTRL
    CTRL --> SVC
    SVC --> DSA
    SVC --> REPO
    REPO -->|"JDBC / JPA"| PG

    UI_REACT -->|"HTTP /api/*"| EXP
    EXP --> TS_DSA
    EXP -.->|"Reads .java files"| DSA
```

### Folder Structure

```text
.
├── package.json                                  # React 19 + Vite + Express dependencies & scripts
├── server.ts                                     # Express API mirror (:3000) & /api/java-blueprint endpoint
├── index.html                                    # Vite entry HTML
├── vite.config.ts                                # Vite + Tailwind CSS configuration
├── src/                                          # Modern React + TypeScript Operations UI
│   ├── App.tsx                                   # Main shell, navigation, global search, role switcher
│   ├── api/client.ts                             # Typed REST API client
│   ├── dsa/schedulerEngine.ts                    # TypeScript DSA mirror for interactive lab & preview
│   ├── types/airport.ts                          # Domain & DTO TypeScript interfaces
│   ├── utils/format.ts                           # Formatting & badge style utilities
│   └── components/
│       ├── DashboardView.tsx                     # Command Center KPIs & Chart.js overview
│       ├── FlightManagementView.tsx              # Flight CRUD, cancel & reschedule modals
│       ├── RunwayManagementView.tsx              # Runway CRUD & status control
│       ├── FlightSchedulingView.tsx              # Smart dispatch, manual check/assign & queues
│       ├── TimelineView.tsx                      # Visual flight & runway schedule timeline
│       ├── AnalyticsView.tsx                     # Chart.js analytics, date filter & CSV export
│       ├── SchedulingHistoryView.tsx             # Audit log viewer
│       ├── JavaBlueprintView.tsx                 # Interactive DSA Visualization Lab + Java source browser
│       └── ConfirmModal.tsx                      # Reusable confirmation dialog
└── spring-boot-project/                          # Primary Java 17 + Spring Boot + PostgreSQL Backend
    ├── pom.xml                                   # Maven build (Spring Boot 3.3.5, Java 17, PostgreSQL, JUnit 5)
    └── src/
        ├── main/
        │   ├── java/com/airport/
        │   │   ├── AirportSchedulerApplication.java
        │   │   ├── config/DataSeeder.java        # Seeds 5 runways & 12 flights when DB is empty
        │   │   ├── controller/                   # Flight, Runway, Scheduling & Dashboard REST endpoints
        │   │   ├── dsa/                          # FlightPriorityQueue, FlightQueue, FlightSorter, RunwayScheduler
        │   │   ├── dto/                          # Request & Response DTOs
        │   │   ├── exception/                    # GlobalExceptionHandler & custom HTTP exceptions
        │   │   ├── model/                        # JPA entities (Flight, Runway, FlightSchedule, SchedulingHistory) & enums
        │   │   ├── repository/                   # Spring Data JPA repositories
        │   │   └── service/                      # @Transactional business logic & audit logging
        │   └── resources/
        │       ├── application.properties        # PostgreSQL, Hibernate, port 8080 & 10-min buffer config
        │       ├── schema.sql                    # PostgreSQL DDL reference schema & indexes
        │       └── static/                       # Bootstrap 5.3.3 + Chart.js 4.4.3 standalone web UI
        │           ├── index.html
        │           ├── styles.css
        │           └── app.js
        └── test/java/com/airport/                # JUnit 5 + Mockito unit test suite (5 classes, 17 tests)
            ├── dsa/
            │   ├── FlightPriorityQueueTest.java
            │   ├── FlightQueueTest.java
            │   ├── FlightSorterTest.java
            │   └── RunwaySchedulerTest.java
            └── service/
                └── FlightServiceTest.java
```

---

## 6. Project Screenshots

> **Note:** Screenshot image files are not yet committed to this repository. Capture screenshots from your running application and save them into a `docs/screenshots/` directory using the paths below so they render automatically on GitHub.

| Screen | Description | Expected Image Path |
| :--- | :--- | :--- |
| **Command Center (Dashboard)** | Live KPI cards, Emergency alert banner, Flight Status & Runway Availability Chart.js visualizations, Priority Queue summary | `docs/screenshots/01-command-center.png` |
| **Flight Operations** | Flight registration form, search/filter table, Cancel & Reschedule actions | `docs/screenshots/02-flight-operations.png` |
| **Runway Control** | Runway inventory (`RWY-09L`, `RWY-27R`, `RWY-14`, `RWY-32`, `RWY-18C`), type/status controls | `docs/screenshots/03-runway-control.png` |
| **Smart Scheduling** | Priority Queue vs. Normal FIFO Queue comparison, Auto-Dispatch, Manual Conflict Check & alternative runway suggestions | `docs/screenshots/04-smart-scheduling.png` |
| **Flight Timeline** | Visual flight & runway schedule slots across statuses (`WAITING`, `SCHEDULED`, `COMPLETED`, `CANCELLED`) | `docs/screenshots/05-flight-timeline.png` |
| **Analytics & Reports** | Average waiting time, runway utilization, Chart.js breakdowns, date filter & CSV export | `docs/screenshots/06-analytics-reports.png` |
| **Scheduling History** | Persistent audit trail with action types and status transitions | `docs/screenshots/07-scheduling-history.png` |
| **DSA Visualization Lab** | Interactive Min-Heap, FIFO Queue, Comparator, Greedy Allocation & HashMap simulators + Java source viewer | `docs/screenshots/08-dsa-visualization-lab.png` |

<!-- Once images are added to docs/screenshots/, uncomment or embed directly:
![Command Center](docs/screenshots/01-command-center.png)
![Smart Scheduling](docs/screenshots/04-smart-scheduling.png)
![Flight Timeline](docs/screenshots/05-flight-timeline.png)
![DSA Visualization Lab](docs/screenshots/08-dsa-visualization-lab.png)
-->

---

## 7. Installation and Setup

### Option A: Primary Java Spring Boot + PostgreSQL Application (Port `8080`)

#### Prerequisites
- **Java Development Kit (JDK) 17** or later (`java -version`)
- **Apache Maven 3.8+** (`mvn -version`)
- **PostgreSQL 14+** running locally (`psql --version`)

#### 1. Create the PostgreSQL Database
Open a PostgreSQL shell (`psql`) or pgAdmin and create the database:
```sql
CREATE DATABASE airport_scheduler_db;
```
*(Optional)* Apply the reference schema manually if desired, or let Hibernate create/update tables automatically on startup (`spring.jpa.hibernate.ddl-auto=update`):
```bash
psql -U postgres -d airport_scheduler_db -f spring-boot-project/src/main/resources/schema.sql
```

#### 2. Configure Database Environment Variables
`spring-boot-project/src/main/resources/application.properties` reads `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` with safe local defaults. Set your own credentials in your terminal before launching:

**Windows 11 (PowerShell):**
```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/airport_scheduler_db"
$env:DB_USERNAME = "your_postgres_username"
$env:DB_PASSWORD = "your_postgres_password"
```

**macOS / Linux (Bash/Zsh):**
```bash
export DB_URL="jdbc:postgresql://localhost:5432/airport_scheduler_db"
export DB_USERNAME="your_postgres_username"
export DB_PASSWORD="your_postgres_password"
```

#### 3. Build, Test, and Run Spring Boot
```bash
cd spring-boot-project
mvn test
mvn spring-boot:run
```
Once started, open **http://localhost:8080** in your browser to access the Spring Boot + Bootstrap 5 dashboard backed by PostgreSQL. On an empty database, `DataSeeder.java` automatically seeds **5 runways**, **12 sample flights**, **1 active schedule**, and **1 initial history entry** (controlled by `airport.scheduler.seed-sample-data=true`).

---

### Option B: Modern React Operations UI & Express Sandbox (Port `3000`)

#### Prerequisites
- **Node.js 20+** and **npm**

#### Run Locally
From the repository root directory:
```bash
npm install
npm run dev
```
Open **http://localhost:3000** to explore the React 19 + Tailwind CSS v4 aviation command center (including the interactive **DSA Visualization Lab** and CSV analytics export) backed by the Express mirror (`server.ts`).

To run TypeScript type-checking and a production Vite frontend build:
```bash
npm run lint
npm run build
```

---

## 8. Database Configuration

The PostgreSQL schema is defined in `spring-boot-project/src/main/resources/schema.sql` and mapped via Hibernate JPA entities in `com.airport.model`.

### Database Name
`airport_scheduler_db`

### Tables & Relationships

| Table | Entity Class | Key Columns & Constraints | Purpose |
| :--- | :--- | :--- | :--- |
| `flights` | `Flight.java` | `id` (PK), `flight_number` (`UNIQUE`), `airline`, `source`, `destination`, `flight_type` (`ARRIVAL`/`DEPARTURE`), `priority` (`EMERGENCY`/`HIGH`/`NORMAL`), `scheduled_time`, `estimated_duration`, `status` (`WAITING`/`SCHEDULED`/`COMPLETED`/`CANCELLED`), `insertion_order`, `created_at` | Stores all registered flights and FIFO sequence order |
| `runways` | `Runway.java` | `id` (PK), `runway_name` (`UNIQUE`), `runway_type` (`ARRIVAL`/`DEPARTURE`/`MIXED`/`EMERGENCY`), `status` (`AVAILABLE`/`OCCUPIED`/`MAINTENANCE`), `created_at` | Stores airport runways and live operational status |
| `flight_schedules` | `FlightSchedule.java` | `id` (PK), `flight_id` (`FK -> flights.id`, `UNIQUE`), `runway_id` (`FK -> runways.id`), `assigned_time`, `estimated_start_time`, `estimated_end_time`, `scheduling_status` (`ACTIVE`/`COMPLETED`/`CANCELLED`) | Links flights to assigned runways and prevents duplicate flight assignments |
| `scheduling_history` | `SchedulingHistory.java` | `id` (PK), `flight_id`, `flight_number`, `runway_id`, `runway_name`, `action`, `previous_status`, `new_status`, `scheduling_status`, `description`, `timestamp` | Persistent audit log of every scheduling transition and conflict |

### Indexes Defined in `schema.sql`
- `idx_flights_status_priority` on `flights(status, priority)`
- `idx_schedules_runway_status` on `flight_schedules(runway_id, scheduling_status)`
- `idx_history_timestamp` on `scheduling_history(timestamp DESC)`

### Safe `application.properties` Reference
```properties
server.port=8080

spring.datasource.url=${DB_URL:jdbc:postgresql://localhost:5432/airport_scheduler_db}
spring.datasource.username=${DB_USERNAME:postgres}
spring.datasource.password=${DB_PASSWORD:postgres}
spring.datasource.driver-class-name=org.postgresql.Driver

spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=false
spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.PostgreSQLDialect
spring.jpa.properties.hibernate.format_sql=true

airport.scheduler.turnaround-buffer-minutes=10
airport.scheduler.seed-sample-data=true

spring.web.resources.static-locations=classpath:/static/
```

---

## 9. API Documentation

All backend REST endpoints live under `/api/*` (`spring-boot-project/src/main/java/com/airport/controller/` and mirrored in `server.ts`).

### Endpoints Reference

| Resource | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Flights** | `POST` | `/api/flights` | Register a new flight (`201 Created`) |
| **Flights** | `GET` | `/api/flights` | List all flights |
| **Flights** | `GET` | `/api/flights/{id}` | Get a single flight by ID |
| **Flights** | `PUT` | `/api/flights/{id}` | Update flight details |
| **Flights** | `DELETE` | `/api/flights/{id}` | Delete a flight (`204 No Content`) |
| **Flights** | `POST` | `/api/flights/{id}/cancel` | Cancel flight and free runway if active |
| **Flights** | `POST` | `/api/flights/{id}/reschedule` | Reschedule flight time/priority/duration and re-queue as `WAITING` |
| **Runways** | `POST` | `/api/runways` | Create a new runway (`201 Created`) |
| **Runways** | `GET` | `/api/runways` | List all runways |
| **Runways** | `GET` | `/api/runways/{id}` | Get a runway by ID |
| **Runways** | `PUT` | `/api/runways/{id}` | Update runway name, type, or status |
| **Runways** | `DELETE` | `/api/runways/{id}` | Delete a runway (`204 No Content`) |
| **Scheduling** | `POST` | `/api/scheduling/assign` | Run Greedy Priority Queue dispatch for next eligible flight |
| **Scheduling** | `POST` | `/api/scheduling/assign-manual` | Manually assign a flight to a runway (returns `409` + suggestions on conflict) |
| **Scheduling** | `POST` | `/api/scheduling/check-conflict` | Dry-run conflict & turnaround buffer check |
| **Scheduling** | `POST` | `/api/scheduling/release/{scheduleId}` | Complete active schedule and release runway to `AVAILABLE` |
| **Scheduling** | `GET` | `/api/scheduling/queue` | Fetch Min-Heap priority snapshot, Emergency list, Normal FIFO list, and available runways |
| **Scheduling** | `GET` | `/api/scheduling/timeline` | Fetch timeline entries across waiting, active, completed, and cancelled flights |
| **Scheduling** | `GET` | `/api/scheduling/assignments` | List all `flight_schedules` assignments |
| **Scheduling** | `GET` | `/api/scheduling/history` | List audit log entries ordered by timestamp |
| **Dashboard** | `GET` | `/api/dashboard/stats` | Fetch KPI counts and turnaround buffer configuration |
| **Dashboard** | `GET` | `/api/dashboard/analytics` | Fetch wait time, utilization, priority/type splits, runway breakdown, and daily activity |
| **Dashboard** | `GET` | `/api/dashboard/health` | Operational status check (`OPERATIONAL`, `PostgreSQL`, `READY`) |
| **Express Preview Only** | `GET` | `/api/java-blueprint` | Serves `/spring-boot-project/` `.java`, `pom.xml`, `schema.sql`, and `application.properties` files for the React DSA Lab |

---

### Sample Request & Response Payloads

#### 1. Register a Flight — `POST /api/flights`
**Request:**
```json
{
  "flightNumber": "AI-205",
  "airline": "Air India",
  "source": "BOM",
  "destination": "DEL",
  "flightType": "ARRIVAL",
  "priority": "EMERGENCY",
  "scheduledTime": "2026-04-15T10:30:00",
  "estimatedDuration": 25
}
```
**Response (`201 Created`):**
```json
{
  "id": 13,
  "flightNumber": "AI-205",
  "airline": "Air India",
  "source": "BOM",
  "destination": "DEL",
  "flightType": "ARRIVAL",
  "priority": "EMERGENCY",
  "scheduledTime": "2026-04-15T10:30:00",
  "estimatedDuration": 25,
  "status": "WAITING",
  "insertionOrder": 13,
  "createdAt": "2026-04-15T10:15:00"
}
```

#### 2. Auto-Schedule Next Flight — `POST /api/scheduling/assign`
**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Assigned AI-205 (EMERGENCY ARRIVAL) to RWY-32",
  "assignment": {
    "id": 2,
    "flight": { "id": 13, "flightNumber": "AI-205", "status": "SCHEDULED" },
    "runway": { "id": 4, "runwayName": "RWY-32", "runwayType": "EMERGENCY", "status": "OCCUPIED" },
    "assignedTime": "2026-04-15T10:16:00",
    "estimatedStartTime": "2026-04-15T10:30:00",
    "estimatedEndTime": "2026-04-15T10:55:00",
    "schedulingStatus": "ACTIVE"
  }
}
```

#### 3. Manual Assignment Conflict — `POST /api/scheduling/assign-manual`
**Request:**
```json
{
  "flightId": 6,
  "runwayId": 3
}
```
**Response (`409 Conflict` via `GlobalExceptionHandler`):**
```json
{
  "status": 409,
  "error": "Scheduling Conflict",
  "message": "Time conflict on RWY-14: AI-101 occupies 10:05 to 10:40 (includes 10-min turnaround buffer).",
  "details": [
    {
      "id": 1,
      "runwayName": "RWY-09L",
      "runwayType": "MIXED",
      "status": "AVAILABLE"
    }
  ]
}
```

---

## 10. Project Workflow

1. **Flight Registration:** An operator registers a flight (`ARRIVAL` or `DEPARTURE`) with priority (`EMERGENCY`, `HIGH`, or `NORMAL`), scheduled timestamp, and duration. The backend assigns a unique `insertionOrder` and persists the flight with status `WAITING`.
2. **Queue Ingestion:** Waiting flights are partitioned conceptually into the global **Min-Heap Priority Queue** (`FlightPriorityQueue`) and the **Normal FIFO Queue** (`FlightQueue`).
3. **Priority Extraction:** Triggering **Schedule Next Flight** loads `WAITING` flights into the Min-Heap ordered by `FlightSorter` (`Priority Rank -> Scheduled Time -> Insertion Order`).
4. **O(1) Schedule Indexing:** `RunwayScheduler` indexes all `ACTIVE` `FlightSchedule` records into a `HashMap<Long, List<FlightSchedule>>` keyed by runway ID.
5. **Compatibility & Conflict Check:** For the extracted candidate flight, the greedy allocator checks runway operational status (`AVAILABLE`), runway type compatibility, and interval overlap including the **10-minute turnaround buffer**. Specialized runways (`EMERGENCY`, `ARRIVAL`, `DEPARTURE`) are preferred before `MIXED` fallback runways.
6. **Transactional Commit or Safe Deferral:**
   - If a valid runway is found, a `FlightSchedule` (`ACTIVE`) is saved, the flight becomes `SCHEDULED`, the runway becomes `OCCUPIED`, and `FLIGHT_SCHEDULED` is logged to `scheduling_history`.
   - If no conflict-free runway exists, the flight remains safely `WAITING` (or the next eligible flight is tried), and `ASSIGNMENT_DEFERRED` is logged.
7. **Rescheduling / Cancellation:** Waiting or scheduled flights can be cancelled (releasing any occupied runway) or rescheduled to a new time window and re-entered as `WAITING`.
8. **Runway Release & Analytics:** Completing an active operation sets `FlightSchedule` to `COMPLETED`, transitions the flight to `COMPLETED`, resets the runway to `AVAILABLE`, and updates live Chart.js analytics.

```mermaid
flowchart LR
    A["1. Register Flight<br/>(status = WAITING)"] --> B["2. Insert into<br/>FlightPriorityQueue<br/>(Min-Heap)"]
    B --> C["3. Index Active Schedules<br/>via HashMap&lt;RunwayId, List&gt;"]
    C --> D["4. Poll Top Flight<br/>(Priority → Time → Sequence)"]
    D --> E{"5. Compatible &<br/>Conflict-Free Runway<br/>(+10m buffer)?"}
    E -- Yes --> F["6a. Save FlightSchedule (ACTIVE)<br/>Flight → SCHEDULED<br/>Runway → OCCUPIED"]
    E -- No --> G["6b. Retain in Queue<br/>Log ASSIGNMENT_DEFERRED<br/>(Suggest Alternatives on Manual)"]
    F --> H["7. Complete & Release<br/>Flight → COMPLETED<br/>Runway → AVAILABLE"]
```

---

## 11. Testing

Unit tests are written with **JUnit 5** and **Mockito** under `spring-boot-project/src/test/java/com/airport/`.

### Existing Test Suite (5 Classes, 17 Unit Test Methods)

| Test Class | Package | Test Count | Covered Scenarios |
| :--- | :--- | :---: | :--- |
| `FlightPriorityQueueTest` | `com.airport.dsa` | 3 | Emergency preemption over `HIGH`/`NORMAL`; tie-breaking by `scheduledTime` and `insertionOrder`; non-destructive `displayQueue()` and `removeFlightById()` |
| `FlightQueueTest` | `com.airport.dsa` | 1 | Strict FIFO ordering (`enqueue`, `peek`, `dequeue`) |
| `FlightSorterTest` | `com.airport.dsa` | 1 | Multi-key priority sort (`sortByPriority`) and chronological sort (`sortByScheduledTime`) |
| `RunwaySchedulerTest` | `com.airport.dsa` | 7 | Emergency assignment to `EMERGENCY` runway; exact **10-minute turnaround buffer** overlap rejection and boundary clearance; manual conflict detection with alternative runway suggestions; `HashMap` schedule indexing; rejection of `MAINTENANCE`/`OCCUPIED` runways; empty queue handling |
| `FlightServiceTest` | `com.airport.service` | 5 | Unique flight creation with `insertionOrder` and history logging (Mockito mocks); duplicate flight number `DuplicateResourceException`; flight cancellation releasing occupied runways; duplicate assignment prevention during reschedule; rescheduling a cancelled flight back to `WAITING` |

### Run Verification Commands

**Java Backend Unit Tests (from `spring-boot-project/`):**
```bash
cd spring-boot-project
mvn test
```

**Frontend TypeScript & Build Verification (from repository root):**
```bash
npm run lint
npm run build
```

---

## 12. Future Enhancements

Features genuinely outside the current codebase that represent natural next steps:

- **Real-Time WebSocket / SSE ATC Alerts:** Push live runway occupancy changes, countdown timers, and emergency warnings across connected browser tabs without manual or interval polling.
- **Role-Based Authentication (Spring Security + JWT):** Replace the academic UI role toggle (`Admin` / `ATC`) with database-backed user accounts, hashed credentials, and endpoint authorization.
- **PostgreSQL Integration Tests (Testcontainers):** Complement the 17 JUnit 5/Mockito unit tests with full `@SpringBootTest` controller and PostgreSQL container integration tests.
- **OpenAPI / Swagger UI Documentation:** Add `springdoc-openapi` so every `/api/*` endpoint can be tested interactively at `/swagger-ui.html`.
- **PDF Operations Report Export:** Extend the existing CSV analytics export to generate printable PDF shift summaries.
- **Predictive Delay & Dynamic Buffer Modeling:** Factor simulated weather severity or aircraft wake-turbulence categories into dynamic turnaround buffers instead of a fixed 10-minute constant.

---

## 13. Project Team

**Project:** AeroSchedule ATC — Airport Runway and Flight Scheduling System  
**Department:** Information Science and Engineering  
**Institution:** PES Institute of Technology and Management (PESITM), Shivamogga  
**University:** Visvesvaraya Technological University (VTU)  
**Semester:** 4th Semester  
**Project Guide:** **Mrs. Vidya**

### Team Members

| Sl. No. | Name | USN |
| :---: | :--- | :--- |
| 1 | **Vikas A B** | `4PM25IS109` |
| 2 | **Supreeth S Kore** | `4PM25IS099` |
| 3 | **P Mohammad Aseel** | `4PM25IS066` |
| 4 | **Nihal S** | `4PM25IS060` |

---

## 14. Contribution and License

### Contributing
1. **Fork** this repository on GitHub.
2. **Create a feature branch** (`git checkout -b feature/your-feature-name`).
3. **Commit your changes** cleanly (`git commit -m "Add your concise description"`).
4. **Push** your branch (`git push origin feature/your-feature-name`).
5. **Open a Pull Request** describing your changes and test results (`mvn test` / `npm run lint`).

### License
No `LICENSE` file is currently included in this repository. All rights remain reserved by the project authors until an explicit open-source license (such as MIT or Apache 2.0) is added.
