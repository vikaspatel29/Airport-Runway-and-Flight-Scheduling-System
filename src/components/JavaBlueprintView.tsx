import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Eye,
  Hash,
  Layers,
  Plus,
  RotateCcw,
  Route,
  Search,
  Trash2,
} from 'lucide-react';
import { airportApi } from '../api/client';
import { compareFlights, isRunwayCompatible } from '../dsa/schedulerEngine';
import {
  Flight,
  FlightPriority,
  FlightType,
  JavaSourceFile,
  Runway,
} from '../types/airport';
import { formatTimeOnly, priorityChipClass } from '../utils/format';

interface JavaBlueprintViewProps {
  flights: Flight[];
  runways: Runway[];
}

type LabModuleId = 'heap' | 'fifo' | 'sorting' | 'greedy' | 'hashmap';

interface DsaAlgorithmDoc {
  id: string;
  title: string;
  classFile: string;
  purpose: string;
  howItWorks: string[];
  timeComplexity: string;
  spaceComplexity: string;
  exampleExecution: string;
  javaSnippet: string;
}

const DSA_ALGORITHMS: DsaAlgorithmDoc[] = [
  {
    id: 'priority-queue',
    title: '1. Priority Queue / Min Heap',
    classFile: 'FlightPriorityQueue.java',
    purpose:
      'Guarantees that EMERGENCY flights always preempt HIGH and NORMAL priority flights, while breaking ties fairly by scheduled time and registration sequence.',
    howItWorks: [
      'Wraps java.util.PriorityQueue<Flight> backed by an array-based Binary Min-Heap.',
      'Lower priority rank values bubble to index 0 (EMERGENCY=1 < HIGH=2 < NORMAL=3).',
      'addFlight() inserts at the tail and sifts up; getNextFlight() extracts root and heapifies down.',
      'displayQueue() clones the heap and sorts the copy so inspecting the queue never mutates heap order.',
    ],
    timeComplexity: 'addFlight: O(log n) · getNextFlight: O(log n) · peekNextFlight: O(1) · displayQueue: O(n log n)',
    spaceComplexity: 'O(n) for storing n waiting flights in the binary heap',
    exampleExecution:
      'Insert [AI-101 (NORMAL, 10:00), UK-802 (HIGH, 10:10), AI-911 (EMERGENCY, 10:05)]. Heap root is immediately AI-911. Calling getNextFlight() pops AI-911 first, then UK-802, then AI-101.',
    javaSnippet: `private final Comparator<Flight> priorityComparator = FlightSorter.getFlightComparator();
private final PriorityQueue<Flight> heap = new PriorityQueue<>(priorityComparator);

public void addFlight(Flight flight) {
    heap.offer(flight); // O(log n) sift-up
}

public Flight getNextFlight() {
    return heap.poll(); // O(log n) extract-min
}`,
  },
  {
    id: 'fifo-queue',
    title: '2. FIFO Queue',
    classFile: 'FlightQueue.java',
    purpose:
      'Maintains strict First-In, First-Out ordering for NORMAL priority waiting flights so no regular commercial flight starves indefinitely behind later normal arrivals.',
    howItWorks: [
      'Uses java.util.Queue<Flight> implemented with java.util.LinkedList<Flight>.',
      'enqueue() appends newly registered normal flights at the tail via offer().',
      'dequeue() removes from the head via poll() in constant time.',
    ],
    timeComplexity: 'enqueue: O(1) · dequeue: O(1) · peek: O(1) · displayQueue: O(n)',
    spaceComplexity: 'O(n) linked nodes for n normal waiting flights',
    exampleExecution:
      'Enqueue 6E-204 (seq #6) then QP-318 (seq #7). Calling dequeue() returns 6E-204 first, preserving exact arrival registration order.',
    javaSnippet: `private final Queue<Flight> queue = new LinkedList<>();

public void enqueue(Flight flight) {
    queue.offer(flight); // O(1)
}

public Flight dequeue() {
    return queue.poll();  // O(1)
}`,
  },
  {
    id: 'comparator',
    title: '3. Custom Multi-Key Comparator',
    classFile: 'FlightSorter.java',
    purpose:
      'Defines deterministic total ordering across heterogeneous Flight objects using three cascading keys: Priority Rank -> Scheduled Time -> Insertion Order.',
    howItWorks: [
      'Compares FlightPriority.getRank() numerically (1, 2, 3).',
      'If ranks match, compares LocalDateTime scheduledTime chronologically.',
      'If scheduled timestamps are identical, compares monotonic insertionOrder (FIFO tie-breaker).',
    ],
    timeComplexity: 'O(1) per pairwise comparison',
    spaceComplexity: 'O(1) auxiliary memory',
    exampleExecution:
      'Compare UK-802 (HIGH, 10:10, seq 3) vs SG-404 (HIGH, 10:15, seq 4): ranks tie at 2, so scheduledTime breaks tie -> UK-802 precedes SG-404.',
    javaSnippet: `private static final Comparator<Flight> FLIGHT_COMPARATOR = (f1, f2) -> {
    int priorityCompare = Integer.compare(f1.getPriority().getRank(), f2.getPriority().getRank());
    if (priorityCompare != 0) return priorityCompare;

    int timeCompare = f1.getScheduledTime().compareTo(f2.getScheduledTime());
    if (timeCompare != 0) return timeCompare;

    return Long.compare(f1.getInsertionOrder(), f2.getInsertionOrder());
};`,
  },
  {
    id: 'sorting',
    title: '4. Flight Sorting (TimSort)',
    classFile: 'FlightSorter.java',
    purpose:
      'Produces non-destructive sorted views of the flight registry for dashboard tables, timeline displays, and queue previews.',
    howItWorks: [
      'Copies the input list into a fresh ArrayList so caller collections remain untouched.',
      'Invokes List.sort(FLIGHT_COMPARATOR), which runs Java TimSort (hybrid MergeSort + InsertionSort).',
      'Also provides sortByScheduledTime() for chronological Flight Timeline rendering.',
    ],
    timeComplexity: 'O(n log n) worst/average case, O(n) best case on nearly-sorted schedules',
    spaceComplexity: 'O(n) for the sorted copy and TimSort merge runs',
    exampleExecution:
      'Sorting 12 seeded flights places AI-911 & 6E-777 (EMERGENCY) at indices 0–1, UK-802 & SG-404 (HIGH) at indices 2–3, followed by 8 NORMAL flights ordered by scheduledTime.',
    javaSnippet: `public static List<Flight> sortFlights(List<Flight> flights) {
    List<Flight> sorted = new ArrayList<>(flights);
    sorted.sort(FLIGHT_COMPARATOR); // TimSort O(n log n)
    return sorted;
}`,
  },
  {
    id: 'greedy-allocation',
    title: '5. Greedy Runway Allocation',
    classFile: 'RunwayScheduler.java',
    purpose:
      'Assigns the highest-priority eligible flight to the best available compatible runway while preserving MIXED runways whenever a specialized runway fits.',
    howItWorks: [
      'Loads all WAITING flights into FlightPriorityQueue.',
      'Pops candidates in priority order and checks every runway for: status == AVAILABLE, type compatibility, and zero overlap.',
      'Prefers specialized runways (EMERGENCY, ARRIVAL, DEPARTURE) before falling back to MIXED.',
      'If a candidate has no free compatible runway, holds it safely in retainedFlights (zero flight loss) and checks the next flight.',
    ],
    timeComplexity: 'O(n log n + s + n · r · k) where r = runways, s = total active schedules, k = max schedules per runway',
    spaceComplexity: 'O(n + s)',
    exampleExecution:
      'AI-911 (EMERGENCY ARRIVAL) pops first. RWY-27R (ARRIVAL, AVAILABLE) and RWY-09L (MIXED, AVAILABLE) both match; greedy heuristic picks RWY-27R first so RWY-09L remains open for departures.',
    javaSnippet: `if (runway.getRunwayType() == RunwayType.MIXED) {
    if (fallbackMixed == null) fallbackMixed = runway;
} else {
    return Optional.of(runway); // Prefer specialized runway first
}`,
  },
  {
    id: 'hashmap',
    title: '6. HashMap Indexing & Fast Lookup',
    classFile: 'RunwayScheduler.java / SchedulingService.java',
    purpose:
      'Eliminates repeated O(s) linear scans when matching runways or flights to their active schedules during conflict detection, timeline building, and analytics.',
    howItWorks: [
      'indexActiveSchedulesByRunway() builds Map<Long, List<FlightSchedule>> keyed by runwayId in a single O(s) pass.',
      'getTimeline() and getAnalytics() build Map<Long, FlightSchedule> keyed by flightId for instant O(1) schedule lookup per flight.',
    ],
    timeComplexity: 'Build: O(s) · Lookup per runway or flight: O(1) average',
    spaceComplexity: 'O(s) hash buckets for active/total schedule records',
    exampleExecution:
      'When evaluating RWY-14, schedulesByRunway.getOrDefault(14L, List.of()) fetches only [AI-101] in O(1) instead of scanning every schedule across all 5 runways.',
    javaSnippet: `Map<Long, List<FlightSchedule>> map = new HashMap<>();
for (FlightSchedule schedule : activeSchedules) {
    if (schedule.getSchedulingStatus() == SchedulingStatus.ACTIVE) {
        map.computeIfAbsent(schedule.getRunway().getId(), k -> new ArrayList<>())
           .add(schedule);
    }
}`,
  },
  {
    id: 'conflict-detection',
    title: '7. Runway Interval Conflict Detection',
    classFile: 'RunwayScheduler.java',
    purpose:
      'Prevents overlapping runway occupancy and enforces a configurable 10-minute turnaround safety buffer, rejecting unsafe assignments and suggesting alternative runways.',
    howItWorks: [
      'Given requested [reqStart, reqEnd] and buffer B=10 min, expands both intervals by B.',
      'Detects overlap iff reqStart < existingEnd + B AND reqEnd + B > existingStart.',
      'When a conflict, MAINTENANCE status, or type mismatch occurs, suggestAlternativeRunways() scans remaining runways and returns all conflict-free compatible options.',
    ],
    timeComplexity: 'O(k) per runway (where k = active schedules on that runway) and O(r · k) for alternative suggestions',
    spaceComplexity: 'O(r) for the suggested alternative runway list',
    exampleExecution:
      'AI-101 occupies RWY-14 from 12:00–12:25 (+10m buffer = 12:35). A flight requesting RWY-14 at 12:30 triggers conflict and suggests RWY-09L (MIXED, AVAILABLE). Requesting 12:35 succeeds.',
    javaSnippet: `LocalDateTime reqEndWithBuffer = reqEnd.plusMinutes(turnaroundBufferMinutes);
for (FlightSchedule existing : existingSchedules) {
    LocalDateTime existingStart = existing.getEstimatedStartTime();
    LocalDateTime existingEndWithBuffer = existing.getEstimatedEndTime().plusMinutes(turnaroundBufferMinutes);
    if (reqStart.isBefore(existingEndWithBuffer) && reqEndWithBuffer.isAfter(existingStart)) {
        return Optional.of(existing); // Overlap within turnaround buffer
    }
}`,
  },
];

function buildHeapArray(flights: Flight[]): Flight[] {
  const heap: Flight[] = [];
  for (const f of flights) {
    heap.push(f);
    let idx = heap.length - 1;
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (compareFlights(heap[idx], heap[parent]) < 0) {
        [heap[idx], heap[parent]] = [heap[parent], heap[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }
  return heap;
}

export function JavaBlueprintView({ flights, runways }: JavaBlueprintViewProps) {
  const [activeModule, setActiveModule] = useState<LabModuleId>('heap');

  // Module 1: Binary Min-Heap interactive state
  const waitingFlights = useMemo(
    () => flights.filter((f) => f.status === 'WAITING'),
    [flights]
  );
  const [heapItems, setHeapItems] = useState<Flight[]>(() => buildHeapArray(waitingFlights.slice(0, 7)));
  const [heapLog, setHeapLog] = useState<string>('Heap initialized from live waiting flights.');
  const [newHeapFlightNum, setNewHeapFlightNum] = useState('QR-909');
  const [newHeapPriority, setNewHeapPriority] = useState<FlightPriority>('EMERGENCY');

  // Module 2: FIFO Queue interactive state
  const [fifoItems, setFifoItems] = useState<Flight[]>(() =>
    waitingFlights.filter((f) => f.priority === 'NORMAL').slice(0, 5)
  );
  const [fifoLog, setFifoLog] = useState<string>('FIFO Queue loaded with NORMAL priority flights.');
  const [newFifoNum, setNewFifoNum] = useState('6E-881');

  // Module 3: Sorting comparator explorer
  const [compareAId, setCompareAId] = useState<number>(() => flights[0]?.id ?? 0);
  const [compareBId, setCompareBId] = useState<number>(() => flights[1]?.id ?? 0);

  // Module 4: Greedy allocation trace
  const [greedyFlightId, setGreedyFlightId] = useState<number>(() => waitingFlights[0]?.id ?? 0);

  // Module 5: HashMap bucket explorer
  const [lookupFlightId, setLookupFlightId] = useState<string>(() =>
    flights[0] ? String(flights[0].id) : '1'
  );

  // Reference & Source explorer state
  const [files, setFiles] = useState<JavaSourceFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [activeDocId, setActiveDocId] = useState<string>(DSA_ALGORITHMS[0].id);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    airportApi
      .getJavaBlueprint()
      .then((data) => {
        setFiles(data);
        const defaultFile =
          data.find((f) => f.path.endsWith('RunwayScheduler.java')) ?? data[0];
        if (defaultFile) setSelectedPath(defaultFile.path);
      })
      .finally(() => setLoading(false));
  }, []);

  // Sync defaults if live flights load after mount
  useEffect(() => {
    if (heapItems.length === 0 && waitingFlights.length > 0) {
      setHeapItems(buildHeapArray(waitingFlights.slice(0, 7)));
    }
    if (fifoItems.length === 0 && waitingFlights.length > 0) {
      setFifoItems(waitingFlights.filter((f) => f.priority === 'NORMAL').slice(0, 5));
    }
    if (!compareAId && flights[0]) setCompareAId(flights[0].id);
    if (!compareBId && flights[1]) setCompareBId(flights[1].id);
    if (!greedyFlightId && waitingFlights[0]) setGreedyFlightId(waitingFlights[0].id);
  }, [flights, waitingFlights, heapItems.length, fifoItems.length, compareAId, compareBId, greedyFlightId]);

  // Heap interactive actions
  function handleHeapInsert() {
    const code = newHeapFlightNum.trim().toUpperCase() || `SIM-${Math.floor(100 + Math.random() * 899)}`;
    const synthetic: Flight = {
      id: Date.now(),
      flightNumber: code,
      airline: 'Lab Simulation',
      source: 'DEL',
      destination: 'BOM',
      flightType: 'ARRIVAL',
      priority: newHeapPriority,
      scheduledTime: new Date(Date.now() + 10 * 60_000).toISOString(),
      estimatedDuration: 20,
      status: 'WAITING',
      insertionOrder: heapItems.length + 50,
      createdAt: new Date().toISOString(),
    };
    const next = buildHeapArray([...heapItems, synthetic]);
    setHeapItems(next);
    setHeapLog(`Inserted ${code} (${newHeapPriority}) and sifted up to maintain Min-Heap property.`);
    setNewHeapFlightNum(`AI-${Math.floor(200 + Math.random() * 700)}`);
  }

  function handleHeapPeek() {
    if (heapItems.length === 0) {
      setHeapLog('Peek: Heap is empty.');
      return;
    }
    const root = heapItems[0];
    setHeapLog(`Peek Root (O(1)): ${root.flightNumber} (${root.priority} · ${formatTimeOnly(root.scheduledTime)})`);
  }

  function handleHeapExtract() {
    if (heapItems.length === 0) {
      setHeapLog('Extract Min: Heap is empty.');
      return;
    }
    const copy = [...heapItems];
    const root = copy[0];
    const last = copy.pop()!;
    if (copy.length > 0) {
      copy[0] = last;
      let idx = 0;
      while (true) {
        let smallest = idx;
        const l = 2 * idx + 1;
        const r = 2 * idx + 2;
        if (l < copy.length && compareFlights(copy[l], copy[smallest]) < 0) smallest = l;
        if (r < copy.length && compareFlights(copy[r], copy[smallest]) < 0) smallest = r;
        if (smallest !== idx) {
          [copy[idx], copy[smallest]] = [copy[smallest], copy[idx]];
          idx = smallest;
        } else {
          break;
        }
      }
    }
    setHeapItems(copy);
    setHeapLog(`Extracted Min Root (O(log n)): ${root.flightNumber} (${root.priority}). Re-heapified remaining ${copy.length} node(s).`);
  }

  function handleHeapReset() {
    setHeapItems(buildHeapArray(waitingFlights.slice(0, 7)));
    setHeapLog('Reset Min-Heap from live backend waiting queue.');
  }

  // FIFO interactive actions
  function handleFifoEnqueue() {
    const code = newFifoNum.trim().toUpperCase() || `6E-${Math.floor(100 + Math.random() * 899)}`;
    const synthetic: Flight = {
      id: Date.now(),
      flightNumber: code,
      airline: 'FIFO Lab',
      source: 'BLR',
      destination: 'DEL',
      flightType: 'DEPARTURE',
      priority: 'NORMAL',
      scheduledTime: new Date(Date.now() + 25 * 60_000).toISOString(),
      estimatedDuration: 20,
      status: 'WAITING',
      insertionOrder: fifoItems.length + 100,
      createdAt: new Date().toISOString(),
    };
    setFifoItems((prev) => [...prev, synthetic]);
    setFifoLog(`Enqueued ${code} at Rear (O(1)). Queue size: ${fifoItems.length + 1}.`);
    setNewFifoNum(`QP-${Math.floor(200 + Math.random() * 700)}`);
  }

  function handleFifoDequeue() {
    if (fifoItems.length === 0) {
      setFifoLog('Dequeue: FIFO queue is empty.');
      return;
    }
    const [front, ...rest] = fifoItems;
    setFifoItems(rest);
    setFifoLog(`Dequeued ${front.flightNumber} from Front (O(1)). Remaining: ${rest.length}.`);
  }

  // Sorting & Comparator trace
  const sortedPreview = useMemo(() => [...flights].sort(compareFlights).slice(0, 8), [flights]);
  const compFlightA = flights.find((f) => f.id === compareAId) ?? flights[0];
  const compFlightB = flights.find((f) => f.id === compareBId) ?? flights[1];

  // Greedy Runway Allocation trace
  const greedyFlight = waitingFlights.find((f) => f.id === greedyFlightId) ?? waitingFlights[0];
  const greedySteps = useMemo(() => {
    if (!greedyFlight) return null;
    const evaluations = runways.map((r) => {
      const statusOk = r.status === 'AVAILABLE';
      const typeOk = isRunwayCompatible(r, greedyFlight);
      const isMixed = r.runwayType === 'MIXED';
      return {
        runway: r,
        statusOk,
        typeOk,
        eligible: statusOk && typeOk,
        tier: !statusOk || !typeOk ? 'REJECTED' : isMixed ? 'MIXED_FALLBACK' : 'SPECIALIZED_MATCH',
      };
    });
    const chosen =
      evaluations.find((e) => e.tier === 'SPECIALIZED_MATCH')?.runway ??
      evaluations.find((e) => e.tier === 'MIXED_FALLBACK')?.runway ??
      null;
    return { evaluations, chosen };
  }, [greedyFlight, runways]);

  // HashMap Bucket Visualization
  const hashBuckets = useMemo(() => {
    const bucketCount = 8;
    const buckets: Array<Array<{ key: number; flight: Flight }>> = Array.from(
      { length: bucketCount },
      () => []
    );
    for (const f of flights) {
      const idx = Math.abs(f.id) % bucketCount;
      buckets[idx].push({ key: f.id, flight: f });
    }
    return buckets;
  }, [flights]);

  const parsedLookupId = Number(lookupFlightId);
  const lookupBucketIdx = Number.isFinite(parsedLookupId) ? Math.abs(parsedLookupId) % 8 : -1;
  const lookupHit = flights.find((f) => f.id === parsedLookupId) ?? null;

  const activeFile = files.find((f) => f.path === selectedPath);
  const activeDoc = DSA_ALGORITHMS.find((d) => d.id === activeDocId) ?? DSA_ALGORITHMS[0];

  async function copyCode() {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      {/* Interactive DSA Visualization Lab */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
            <Cpu className="h-4 w-4" />
            <span>Interactive Computer Science Simulator</span>
          </div>
          <h2 className="mt-1 text-base font-bold text-[#F8FAFC]">
            DSA Visualization Lab
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Experiment directly with the 5 live data structures powering AeroSchedule ATC: Binary Min-Heap, FIFO Queue, Multi-Key Comparator Sorting, Greedy Runway Allocation, and HashMap Buckets.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {(
              [
                { id: 'heap', label: '1. Priority Queue (Min-Heap)' },
                { id: 'fifo', label: '2. FIFO Queue' },
                { id: 'sorting', label: '3. Multi-Key Sorting' },
                { id: 'greedy', label: '4. Greedy Runway Allocation' },
                { id: 'hashmap', label: '5. HashMap Buckets' },
              ] as Array<{ id: LabModuleId; label: string }>
            ).map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveModule(mod.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  activeModule === mod.id
                    ? 'bg-[#2563EB] text-white shadow-[0_0_16px_-4px_rgba(37,99,235,0.75)]'
                    : 'border border-slate-700/80 bg-[#080F1E] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {mod.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5">
          {/* MODULE 1: Binary Min-Heap */}
          {activeModule === 'heap' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080F1E]/80 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newHeapFlightNum}
                    onChange={(e) => setNewHeapFlightNum(e.target.value)}
                    placeholder="Flight #"
                    className="w-28 rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 font-mono text-xs text-[#F8FAFC] uppercase focus:border-[#3B82F6] focus:outline-none"
                  />
                  <select
                    value={newHeapPriority}
                    onChange={(e) => setNewHeapPriority(e.target.value as FlightPriority)}
                    className="rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="EMERGENCY">EMERGENCY (Rank 1)</option>
                    <option value="HIGH">HIGH (Rank 2)</option>
                    <option value="NORMAL">NORMAL (Rank 3)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleHeapInsert}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Insert</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleHeapPeek}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 text-xs font-medium text-[#22D3EE] hover:border-[#22D3EE]/50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Peek Root</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleHeapExtract}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-3 py-1.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove (Extract Min)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleHeapReset}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#22D3EE]/30 bg-[#22D3EE]/8 px-4 py-2.5 font-mono text-xs text-[#67E8F9]">
                {heapLog}
              </div>

              {/* Binary Tree Levels */}
              {heapItems.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#080F1E]/70 p-8 text-center text-xs text-[#94A3B8]">
                  Heap is empty. Click Insert or Reset to visualize Binary Min-Heap nodes.
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-slate-800 bg-[#080F1E]/75 p-5">
                  <div className="text-center text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                    Binary Min-Heap Tree Layout (Root Index 0 = Highest Priority)
                  </div>

                  {/* Level 0: Root */}
                  <div className="flex justify-center">
                    <div className="w-52 rounded-xl border border-[#22D3EE]/60 bg-[#111E33] p-3 text-center shadow-[0_0_24px_-8px_rgba(34,211,238,0.6)]">
                      <div className="font-mono text-[10px] text-[#22D3EE]">Index [0] · ROOT</div>
                      <div className="mt-1 font-mono text-sm font-bold text-[#F8FAFC]">
                        {heapItems[0].flightNumber}
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-1.5">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityChipClass(heapItems[0].priority)}`}>
                          {heapItems[0].priority}
                        </span>
                        <span className="font-mono text-[10px] text-[#94A3B8]">
                          {formatTimeOnly(heapItems[0].scheduledTime)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Level 1: Indices 1, 2 */}
                  {heapItems.length > 1 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[1, 2].map((idx) => {
                        const node = heapItems[idx];
                        if (!node) return <div key={idx} />;
                        return (
                          <div key={idx} className="flex justify-center">
                            <div className="w-52 rounded-xl border border-slate-700 bg-[#111E33] p-3 text-center">
                              <div className="font-mono text-[10px] text-[#94A3B8]">
                                Index [{idx}] · Child of [0]
                              </div>
                              <div className="mt-1 font-mono text-sm font-bold text-[#F8FAFC]">
                                {node.flightNumber}
                              </div>
                              <div className="mt-1 flex items-center justify-center gap-1.5">
                                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityChipClass(node.priority)}`}>
                                  {node.priority}
                                </span>
                                <span className="font-mono text-[10px] text-[#94A3B8]">
                                  {formatTimeOnly(node.scheduledTime)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Level 2+: Indices 3..n */}
                  {heapItems.length > 3 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {heapItems.slice(3).map((node, offset) => {
                        const idx = offset + 3;
                        const parentIdx = Math.floor((idx - 1) / 2);
                        return (
                          <div key={`${node.id}-${idx}`} className="rounded-xl border border-slate-800 bg-[#111E33] p-2.5 text-center">
                            <div className="font-mono text-[10px] text-[#94A3B8]">
                              [{idx}] ← [{parentIdx}]
                            </div>
                            <div className="mt-1 font-mono text-xs font-bold text-[#F8FAFC]">
                              {node.flightNumber}
                            </div>
                            <span className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-semibold ${priorityChipClass(node.priority)}`}>
                              {node.priority}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODULE 2: FIFO Queue */}
          {activeModule === 'fifo' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080F1E]/80 p-4">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newFifoNum}
                    onChange={(e) => setNewFifoNum(e.target.value)}
                    placeholder="Flight #"
                    className="w-32 rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 font-mono text-xs text-[#F8FAFC] uppercase focus:border-[#3B82F6] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleFifoEnqueue}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3B82F6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Enqueue (Rear)</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleFifoDequeue}
                    className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FCD34D] hover:bg-[#F59E0B]/25"
                  >
                    Dequeue (Front)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFifoItems(waitingFlights.filter((f) => f.priority === 'NORMAL').slice(0, 5));
                      setFifoLog('Reset FIFO Queue from live NORMAL waiting flights.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#22D3EE]/30 bg-[#22D3EE]/8 px-4 py-2.5 font-mono text-xs text-[#67E8F9]">
                {fifoLog}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#080F1E]/75 p-5">
                {fifoItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#94A3B8]">
                    FIFO queue is empty. Enqueue a flight to see Front and Rear pointers.
                  </p>
                ) : (
                  <div className="flex items-center gap-3">
                    {fifoItems.map((item, idx) => {
                      const isFront = idx === 0;
                      const isRear = idx === fifoItems.length - 1;
                      return (
                        <div key={`${item.id}-${idx}`} className="flex items-center gap-3">
                          <div
                            className={`w-40 shrink-0 rounded-xl border p-3 ${
                              isFront
                                ? 'border-[#10B981]/60 bg-[#10B981]/12'
                                : isRear
                                ? 'border-[#3B82F6]/60 bg-[#2563EB]/15'
                                : 'border-slate-700 bg-[#111E33]'
                            }`}
                          >
                            <div className="flex items-center justify-between font-mono text-[10px]">
                              <span className="text-[#94A3B8]">Slot #{idx + 1}</span>
                              {isFront && <span className="font-bold text-[#10B981]">FRONT</span>}
                              {!isFront && isRear && <span className="font-bold text-[#3B82F6]">REAR</span>}
                              {isFront && isRear && <span className="font-bold text-[#22D3EE]">FRONT/REAR</span>}
                            </div>
                            <div className="mt-1.5 font-mono text-sm font-bold text-[#F8FAFC]">
                              {item.flightNumber}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                              {item.flightType} · Seq #{item.insertionOrder}
                            </div>
                          </div>
                          {idx < fifoItems.length - 1 && (
                            <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODULE 3: Multi-Key Sorting & Comparator */}
          {activeModule === 'sorting' && (
            <div className="space-y-5">
              {compFlightA && compFlightB && (
                <div className="rounded-xl border border-slate-800 bg-[#080F1E]/80 p-4">
                  <div className="text-xs font-semibold text-[#F8FAFC]">
                    Interactive Pairwise Comparator Trace
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <select
                      value={compFlightA.id}
                      onChange={(e) => setCompareAId(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-[#111E33] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                    >
                      {flights.map((f) => (
                        <option key={f.id} value={f.id}>
                          Flight A: {f.flightNumber} ({f.priority} · {formatTimeOnly(f.scheduledTime)} · Seq #{f.insertionOrder})
                        </option>
                      ))}
                    </select>
                    <select
                      value={compFlightB.id}
                      onChange={(e) => setCompareBId(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-[#111E33] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                    >
                      {flights.map((f) => (
                        <option key={f.id} value={f.id}>
                          Flight B: {f.flightNumber} ({f.priority} · {formatTimeOnly(f.scheduledTime)} · Seq #{f.insertionOrder})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 rounded-lg border border-[#22D3EE]/35 bg-[#111E33] p-3 font-mono text-xs text-[#F8FAFC]">
                    {compareFlights(compFlightA, compFlightB) < 0 ? (
                      <span>
                        Result: <strong className="text-[#10B981]">{compFlightA.flightNumber}</strong> precedes{' '}
                        <strong>{compFlightB.flightNumber}</strong> ({compFlightA.priority} vs {compFlightB.priority},{' '}
                        {formatTimeOnly(compFlightA.scheduledTime)} vs {formatTimeOnly(compFlightB.scheduledTime)}, Seq #
                        {compFlightA.insertionOrder} vs #{compFlightB.insertionOrder})
                      </span>
                    ) : compareFlights(compFlightA, compFlightB) > 0 ? (
                      <span>
                        Result: <strong className="text-[#10B981]">{compFlightB.flightNumber}</strong> precedes{' '}
                        <strong>{compFlightA.flightNumber}</strong>
                      </span>
                    ) : (
                      <span>Result: Equal comparator keys (0)</span>
                    )}
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#080F1E]/75">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0C1629] text-[#94A3B8]">
                      <th className="px-4 py-2.5">Sorted Pos</th>
                      <th className="px-4 py-2.5">Flight</th>
                      <th className="px-4 py-2.5">Key 1: Priority</th>
                      <th className="px-4 py-2.5">Key 2: Scheduled Time</th>
                      <th className="px-4 py-2.5">Key 3: Insertion Seq</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {sortedPreview.map((f, idx) => (
                      <tr key={f.id}>
                        <td className="px-4 py-2.5 font-mono text-[#22D3EE]">#{idx + 1}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#F8FAFC]">{f.flightNumber}</td>
                        <td className="px-4 py-2.5">
                          <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${priorityChipClass(f.priority)}`}>
                            {f.priority}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[#94A3B8]">{formatTimeOnly(f.scheduledTime)}</td>
                        <td className="px-4 py-2.5 font-mono text-[#94A3B8]">#{f.insertionOrder}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MODULE 4: Greedy Runway Allocation Trace */}
          {activeModule === 'greedy' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080F1E]/80 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                  <Route className="h-4 w-4 text-[#22D3EE]" />
                  <span>Select Waiting Flight to Trace Greedy Runway Selection:</span>
                </div>
                <select
                  value={greedyFlight?.id ?? ''}
                  onChange={(e) => setGreedyFlightId(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-[#111E33] px-3 py-1.5 font-mono text-xs text-[#F8FAFC]"
                >
                  {waitingFlights.length === 0 ? (
                    <option value="">No waiting flights</option>
                  ) : (
                    waitingFlights.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.flightNumber} · {f.priority} · {f.flightType}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {greedyFlight && greedySteps && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-[#080F1E]/75 p-4">
                    <div className="text-[11px] font-semibold text-[#94A3B8] uppercase">
                      Step 1 · Selected Flight
                    </div>
                    <div className="mt-2 font-mono text-lg font-bold text-[#F8FAFC]">
                      {greedyFlight.flightNumber}
                    </div>
                    <div className="mt-1 text-xs text-[#94A3B8]">
                      {greedyFlight.priority} · {greedyFlight.flightType} · {greedyFlight.estimatedDuration}m slot
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#080F1E]/75 p-4">
                    <div className="text-[11px] font-semibold text-[#94A3B8] uppercase">
                      Step 2 · Runway Compatibility & Status Check
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {greedySteps.evaluations.map((ev) => (
                        <div key={ev.runway.id} className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[#F8FAFC]">
                            {ev.runway.runwayName} ({ev.runway.runwayType})
                          </span>
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              ev.tier === 'SPECIALIZED_MATCH'
                                ? 'text-[#10B981]'
                                : ev.tier === 'MIXED_FALLBACK'
                                ? 'text-[#22D3EE]'
                                : 'text-[#EF4444]'
                            }`}
                          >
                            {ev.tier === 'SPECIALIZED_MATCH'
                              ? 'SPECIALIZED FIT'
                              : ev.tier === 'MIXED_FALLBACK'
                              ? 'MIXED FALLBACK'
                              : !ev.statusOk
                              ? ev.runway.status
                              : 'TYPE MISMATCH'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-4">
                    <div className="text-[11px] font-semibold text-[#6EE7B7] uppercase">
                      Step 3 · Greedy Decision
                    </div>
                    {greedySteps.chosen ? (
                      <>
                        <div className="mt-2 font-mono text-lg font-bold text-[#F8FAFC]">
                          Assign → {greedySteps.chosen.runwayName}
                        </div>
                        <p className="mt-1 text-xs text-[#6EE7B7]">
                          Selected {greedySteps.chosen.runwayType} runway cleanly with 10-minute turnaround verification.
                        </p>
                      </>
                    ) : (
                      <p className="mt-2 text-xs text-[#FCD34D]">
                        No compatible AVAILABLE runway right now; flight stays safely queued.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODULE 5: HashMap Buckets */}
          {activeModule === 'hashmap' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080F1E]/80 p-4">
                <div className="flex items-center gap-2 text-xs text-[#F8FAFC]">
                  <Hash className="h-4 w-4 text-[#22D3EE]" />
                  <span>O(1) Hash Bucket Lookup · Enter Flight ID:</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#94A3B8]" />
                    <input
                      type="number"
                      min={1}
                      value={lookupFlightId}
                      onChange={(e) => setLookupFlightId(e.target.value)}
                      className="w-28 rounded-lg border border-slate-700 bg-[#111E33] py-1.5 pr-2 pl-8 font-mono text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                  <span className="font-mono text-xs text-[#22D3EE]">
                    {lookupBucketIdx >= 0
                      ? `hash(${lookupFlightId}) % 8 = Bucket [${lookupBucketIdx}]`
                      : 'Enter valid ID'}
                  </span>
                </div>
              </div>

              {lookupHit && (
                <div className="rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-2.5 font-mono text-xs text-[#6EE7B7]">
                  O(1) Hit in Bucket [{lookupBucketIdx}]: ID #{lookupHit.id} → {lookupHit.flightNumber} ({lookupHit.source} → {lookupHit.destination} · {lookupHit.status})
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {hashBuckets.map((bucket, idx) => {
                  const highlighted = idx === lookupBucketIdx;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 ${
                        highlighted
                          ? 'border-[#22D3EE]/70 bg-[#22D3EE]/10'
                          : 'border-slate-800 bg-[#080F1E]/75'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 font-mono text-[11px]">
                        <span className="font-bold text-[#22D3EE]">Bucket [{idx}]</span>
                        <span className="text-[#94A3B8]">{bucket.length} node(s)</span>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {bucket.length === 0 ? (
                          <div className="font-mono text-[11px] text-slate-600">null</div>
                        ) : (
                          bucket.map((entry) => (
                            <div
                              key={entry.key}
                              className={`flex items-center justify-between rounded px-2 py-1 font-mono text-[11px] ${
                                entry.key === parsedLookupId
                                  ? 'bg-[#10B981]/25 font-bold text-[#6EE7B7]'
                                  : 'bg-[#111E33] text-[#F8FAFC]'
                              }`}
                            >
                              <span>ID #{entry.key}</span>
                              <span>{entry.flight.flightNumber}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 7-Algorithm Educational Reference */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
            <Layers className="h-4 w-4" />
            <span>Java Implementation & Complexity Analysis</span>
          </div>
          <h3 className="mt-1 text-base font-bold text-[#F8FAFC]">
            Core Data Structures & Algorithms Reference
          </h3>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {DSA_ALGORITHMS.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setActiveDocId(doc.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeDocId === doc.id
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-slate-700/80 bg-[#080F1E] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {doc.title}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div>
              <div className="font-mono text-xs font-semibold text-[#22D3EE]">{activeDoc.classFile}</div>
              <h4 className="mt-0.5 text-base font-bold text-[#F8FAFC]">{activeDoc.title}</h4>
            </div>

            <div>
              <h5 className="text-xs font-semibold text-[#F8FAFC]">1. Purpose</h5>
              <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">{activeDoc.purpose}</p>
            </div>

            <div>
              <h5 className="text-xs font-semibold text-[#F8FAFC]">3. How It Works</h5>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[#94A3B8]">
                {activeDoc.howItWorks.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
              <div>
                <h5 className="text-xs font-semibold text-[#F8FAFC]">4. Time Complexity</h5>
                <p className="mt-1 font-mono text-xs text-[#22D3EE]">{activeDoc.timeComplexity}</p>
              </div>
              <div>
                <h5 className="text-xs font-semibold text-[#F8FAFC]">5. Space Complexity</h5>
                <p className="mt-1 font-mono text-xs text-[#94A3B8]">{activeDoc.spaceComplexity}</p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#080F1E]/75 p-3.5">
              <h5 className="text-xs font-semibold text-[#F8FAFC]">6. Example Execution</h5>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                {activeDoc.exampleExecution}
              </p>
            </div>
          </div>

          <div className="flex flex-col lg:col-span-5">
            <h5 className="mb-2 text-xs font-semibold text-[#F8FAFC]">2. Java Implementation</h5>
            <pre className="flex-1 overflow-auto rounded-xl border border-slate-800 bg-[#080F1E] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
              <code>{activeDoc.javaSnippet}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Java Source File Browser */}
      <section className="aviation-surface grid grid-cols-1 overflow-hidden rounded-xl lg:grid-cols-12">
        <div className="max-h-[520px] overflow-y-auto border-b border-slate-800 bg-[#0C1629] lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold text-[#F8FAFC]">
            Spring Boot Java & SQL Source Files ({files.length})
          </div>
          {loading ? (
            <p className="p-4 text-xs text-[#94A3B8]">Loading Java source files...</p>
          ) : (
            <div className="divide-y divide-slate-800/60">
              {files.map((file) => (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`block w-full truncate px-4 py-2.5 text-left font-mono text-xs transition-colors ${
                    selectedPath === file.path
                      ? 'bg-[#2563EB] font-semibold text-white'
                      : 'text-[#94A3B8] hover:bg-slate-800/60 hover:text-[#F8FAFC]'
                  }`}
                  title={file.path}
                >
                  {file.path}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex max-h-[520px] flex-col lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-800 bg-[#0C1629] px-4 py-2.5">
            <span className="truncate font-mono text-xs font-semibold text-[#22D3EE]">
              {activeFile?.path || 'Select a file'}
            </span>
            {activeFile && (
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080F1E] px-2.5 py-1 text-xs font-medium text-[#F8FAFC] hover:border-slate-500"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
          <pre className="flex-1 overflow-auto bg-[#080F1E] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
            <code>{activeFile?.content || ''}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
