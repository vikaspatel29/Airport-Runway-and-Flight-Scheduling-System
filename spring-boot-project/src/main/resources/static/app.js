const API_BASE = '/api';

let state = {
    flights: [],
    runways: [],
    queue: { priorityQueue: [], emergencyQueue: [], normalFifoQueue: [], availableRunways: [] },
    timeline: [],
    analytics: null,
    assignments: [],
    history: [],
    stats: {},
    role: 'ADMIN'
};

let flightChart = null;
let runwayChart = null;
let analyticsPriorityChart = null;
let analyticsRunwayChart = null;

const DSA_DOCS = [
    { title: '1. Priority Queue / Min Heap', file: 'FlightPriorityQueue.java', purpose: 'Prioritize EMERGENCY > HIGH > NORMAL flights with O(log n) insertion and extraction.', time: 'O(log n)', space: 'O(n)', how: 'Array-backed binary heap ordered by FlightSorter.getFlightComparator().', example: 'AI-911 (EMERGENCY) bubbles above AI-101 (NORMAL) immediately.' },
    { title: '2. FIFO Queue', file: 'FlightQueue.java', purpose: 'Schedule normal waiting flights in strict arrival registration order.', time: 'O(1)', space: 'O(n)', how: 'LinkedList-backed java.util.Queue with offer/poll operations.', example: '6E-204 registered before QP-318 is dequeued first.' },
    { title: '3. Comparator', file: 'FlightSorter.java', purpose: 'Provide deterministic multi-key tie-breaking across Priority, Scheduled Time, and Insertion Order.', time: 'O(1) compare', space: 'O(1)', how: 'Cascades Integer.compare(rank) -> LocalDateTime.compareTo -> Long.compare(insertionOrder).', example: 'Same-priority flights break ties by earliest scheduled timestamp.' },
    { title: '4. Sorting', file: 'FlightSorter.java', purpose: 'Produce sorted non-destructive views for tables and timelines.', time: 'O(n log n)', space: 'O(n)', how: 'Copies input list and sorts using Java TimSort.', example: '12 flights sorted cleanly with emergencies at top.' },
    { title: '5. Greedy Runway Allocation', file: 'RunwayScheduler.java', purpose: 'Assign highest-priority eligible flight to the best available compatible runway.', time: 'O(n log n + n*r*k)', space: 'O(n + s)', how: 'Prefers specialized runways before MIXED runways and retains unassignable flights safely.', example: 'AI-911 (ARRIVAL) selects RWY-27R (ARRIVAL) keeping RWY-09L (MIXED) free.' },
    { title: '6. HashMap', file: 'RunwayScheduler.java', purpose: 'O(1) schedule lookup per runway or flight ID.', time: 'O(s) build / O(1) lookup', space: 'O(s)', how: 'Groups active FlightSchedule objects by runwayId using HashMap<Long, List<FlightSchedule>>.', example: 'Conflict check for RWY-14 fetches only RWY-14 schedules in O(1).' },
    { title: '7. Runway Interval Conflict Detection', file: 'RunwayScheduler.java', purpose: 'Enforce 10-minute turnaround buffer and suggest alternative runways.', time: 'O(k) check / O(r*k) suggest', space: 'O(r)', how: 'Checks reqStart < existingEnd + 10m AND reqEnd + 10m > existingStart.', example: 'Slot 12:00-12:20 blocks 12:25 (+10m buffer=12:30) and suggests RWY-09L.' }
];

document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    renderDsaDocs();
    loadAllData();
});

function bindEvents() {
    document.querySelectorAll('#sidebarNav .nav-link').forEach(btn => {
        btn.addEventListener('click', () => switchSection(btn.dataset.section, btn.textContent.trim()));
    });

    document.getElementById('roleSelector').addEventListener('change', (e) => {
        state.role = e.target.value;
        document.querySelectorAll('.admin-only').forEach(el => {
            el.classList.toggle('d-none', state.role !== 'ADMIN');
        });
        renderFlightsTable();
        renderRunways();
    });

    document.getElementById('btnRefreshAll').addEventListener('click', loadAllData);
    document.getElementById('btnRefreshTimeline').addEventListener('click', loadAllData);
    document.getElementById('btnScheduleTop').addEventListener('click', handleScheduleNext);
    document.getElementById('btnScheduleMain').addEventListener('click', handleScheduleNext);
    document.getElementById('btnCheckConflict').addEventListener('click', handleCheckConflict);
    document.getElementById('btnManualAssign').addEventListener('click', () => handleManualAssign());

    document.getElementById('flightForm').addEventListener('submit', handleFlightSubmit);
    document.getElementById('flightCancelEdit').addEventListener('click', resetFlightForm);
    document.getElementById('flightSearch').addEventListener('input', renderFlightsTable);
    document.getElementById('flightFilterPriority').addEventListener('change', renderFlightsTable);
    document.getElementById('flightFilterStatus').addEventListener('change', renderFlightsTable);

    document.getElementById('runwayForm').addEventListener('submit', handleRunwaySubmit);
    document.getElementById('runwayCancelEdit').addEventListener('click', resetRunwayForm);

    document.getElementById('timelineFilterStatus').addEventListener('change', renderTimeline);
    document.getElementById('historySearch').addEventListener('input', renderHistory);
    document.getElementById('historyFilterStatus').addEventListener('change', renderHistory);
}

function switchSection(section, title) {
    document.querySelectorAll('.app-section').forEach(s => s.classList.add('d-none'));
    document.getElementById(`section-${section}`).classList.remove('d-none');
    document.querySelectorAll('#sidebarNav .nav-link').forEach(b => b.classList.toggle('active', b.dataset.section === section));
    document.getElementById('pageTitle').textContent = title;
}

async function apiFetch(url, options = {}) {
    const res = await fetch(`${API_BASE}${url}`, {
        headers: { 'Content-Type': 'application/json' },
        ...options
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const err = new Error(data.message || `Request failed (${res.status})`);
        err.suggestedRunways = data.suggestedRunways || [];
        throw err;
    }
    return data;
}

function showAlert(message, type = 'success') {
    const box = document.getElementById('toastContainer');
    box.innerHTML = `<div class="alert alert-${type} alert-dismissible fade show" role="alert">
        ${escapeHtml(message)}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>`;
}

async function loadAllData() {
    try {
        const [stats, analytics, health, flights, runways, queue, timeline, assignments, history] = await Promise.all([
            apiFetch('/dashboard/stats'),
            apiFetch('/dashboard/analytics'),
            apiFetch('/dashboard/health').catch(() => null),
            apiFetch('/flights'),
            apiFetch('/runways'),
            apiFetch('/scheduling/queue'),
            apiFetch('/scheduling/timeline'),
            apiFetch('/scheduling/assignments'),
            apiFetch('/scheduling/history')
        ]);
        state.stats = stats;
        state.analytics = analytics;
        if (health) {
            const badge = document.getElementById('systemHealthBadge');
            if (badge) badge.textContent = `System: ${health.status} (${health.database})`;
        }
        state.flights = flights;
        state.runways = runways;
        state.queue = queue;
        state.timeline = timeline;
        state.assignments = assignments;
        state.history = history;
        renderAll();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
}

function renderAll() {
    renderDashboard();
    renderFlightsTable();
    renderRunways();
    renderScheduling();
    renderTimeline();
    renderAnalytics();
    renderHistory();
}

function renderDashboard() {
    const s = state.stats;
    const emergencies = state.queue.emergencyQueue || [];
    const alertEl = document.getElementById('emergencyAlertBanner');
    if (emergencies.length > 0) {
        alertEl.classList.remove('d-none');
        alertEl.innerHTML = `<div><strong>Emergency Priority Alert:</strong> ${emergencies.map(e => `${escapeHtml(e.flightNumber)} (${escapeHtml(e.flightType)})`).join(', ')}</div>
            <button class="btn btn-danger btn-sm" onclick="handleScheduleNext()">Dispatch Emergency</button>`;
    } else {
        alertEl.classList.add('d-none');
    }

    const cards = [
        ['Total Flights', s.totalFlights ?? 0],
        ['Scheduled Flights', s.scheduledFlights ?? 0],
        ['Waiting Flights', s.waitingFlights ?? 0],
        ['Emergency Flights', s.emergencyFlights ?? 0],
        ['Available Runways', s.availableRunways ?? 0],
        ['Occupied Runways', s.occupiedRunways ?? 0]
    ];
    document.getElementById('kpiGrid').innerHTML = cards.map(([label, val]) => `
        <div class="col-6 col-md-4 col-xl-2">
            <div class="kpi-card">
                <div class="small text-muted">${label}</div>
                <div class="kpi-value">${val}</div>
            </div>
        </div>
    `).join('');

    const pqBody = document.getElementById('dashPriorityTable');
    pqBody.innerHTML = (state.queue.priorityQueue || []).slice(0, 5).map(f => `
        <tr>
            <td class="mono fw-semibold">${escapeHtml(f.flightNumber)}</td>
            <td>${escapeHtml(f.priority)} · ${escapeHtml(f.flightType)}</td>
            <td class="mono text-end">${formatTime(f.scheduledTime)}</td>
        </tr>
    `).join('') || '<tr><td class="text-muted p-3">Priority queue is empty.</td></tr>';

    const recentBody = document.getElementById('dashRecentTable');
    recentBody.innerHTML = (state.history || []).slice(0, 5).map(h => `
        <tr>
            <td class="mono">${escapeHtml(h.flightNumber || h.runwayName || '-')}</td>
            <td>${escapeHtml(h.action)}</td>
            <td class="text-muted small text-end">${formatTime(h.timestamp)}</td>
        </tr>
    `).join('') || '<tr><td class="text-muted p-3">No recent activity.</td></tr>';

    renderDashboardCharts();
}

function renderDashboardCharts() {
    if (typeof Chart === 'undefined') return;
    const s = state.stats;
    if (flightChart) flightChart.destroy();
    if (runwayChart) runwayChart.destroy();

    flightChart = new Chart(document.getElementById('flightStatusChart'), {
        type: 'bar',
        data: {
            labels: ['Waiting', 'Scheduled', 'Completed'],
            datasets: [{ label: 'Flights', data: [s.waitingFlights || 0, s.scheduledFlights || 0, s.completedFlights || 0], backgroundColor: ['#D97706', '#2563EB', '#16A34A'] }]
        },
        options: { plugins: { legend: { display: false } } }
    });

    runwayChart = new Chart(document.getElementById('runwayChart'), {
        type: 'doughnut',
        data: {
            labels: ['Available', 'Occupied', 'Maintenance'],
            datasets: [{ data: [s.availableRunways || 0, s.occupiedRunways || 0, s.maintenanceRunways || 0], backgroundColor: ['#16A34A', '#2563EB', '#DC2626'] }]
        }
    });
}

function renderFlightsTable() {
    const q = document.getElementById('flightSearch').value.toLowerCase();
    const pFilter = document.getElementById('flightFilterPriority').value;
    const sFilter = document.getElementById('flightFilterStatus').value;

    const filtered = state.flights.filter(f => {
        const matchText = f.flightNumber.toLowerCase().includes(q) || f.airline.toLowerCase().includes(q) ||
            f.source.toLowerCase().includes(q) || f.destination.toLowerCase().includes(q);
        const matchP = pFilter === 'ALL' || f.priority === pFilter;
        const matchS = sFilter === 'ALL' || f.status === sFilter;
        return matchText && matchP && matchS;
    });

    document.getElementById('flightsTableBody').innerHTML = filtered.map(f => `
        <tr>
            <td class="mono fw-semibold">${escapeHtml(f.flightNumber)}</td>
            <td>${escapeHtml(f.airline)}</td>
            <td class="mono">${escapeHtml(f.source)} → ${escapeHtml(f.destination)}</td>
            <td>${escapeHtml(f.flightType)}</td>
            <td class="fw-semibold ${f.priority === 'EMERGENCY' ? 'text-danger' : ''}">${escapeHtml(f.priority)}</td>
            <td class="mono">${formatTime(f.scheduledTime)}</td>
            <td>${escapeHtml(f.status)}</td>
            <td class="text-end">
                ${state.role === 'ADMIN' ? `
                ${(f.status === 'WAITING' || f.status === 'CANCELLED') ? `<button class="btn btn-sm btn-outline-info me-1" onclick="rescheduleFlightPrompt(${f.id}, '${escapeHtml(f.flightNumber)}', '${escapeHtml(f.scheduledTime)}')">Reschedule</button>` : ''}
                ${f.status === 'WAITING' ? `<button class="btn btn-sm btn-outline-warning me-1" onclick="cancelFlight(${f.id}, '${escapeHtml(f.flightNumber)}')">Cancel</button>` : ''}
                <button class="btn btn-sm btn-outline-primary me-1" onclick="editFlight(${f.id})">Edit</button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteFlight(${f.id}, '${escapeHtml(f.flightNumber)}')">Delete</button>
                ` : '<span class="text-muted small">View Only</span>'}
            </td>
        </tr>
    `).join('') || '<tr><td colspan="8" class="text-center text-muted p-4">No matching flights found.</td></tr>';
}

function renderRunways() {
    const activeByRunway = {};
    state.assignments.filter(a => a.schedulingStatus === 'ACTIVE').forEach(a => {
        activeByRunway[a.runway.id] = a;
    });

    document.getElementById('runwaysGrid').innerHTML = state.runways.map(r => {
        const active = activeByRunway[r.id];
        return `
        <div class="col-md-6 col-xl-4">
            <div class="card border shadow-none h-100">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <div>
                            <div class="small text-muted mono">ID #${r.id} · ${escapeHtml(r.runwayType)}</div>
                            <h5 class="fw-bold mono mb-0">${escapeHtml(r.runwayName)}</h5>
                        </div>
                        <span class="fw-semibold small">${escapeHtml(r.status)}</span>
                    </div>
                    <div class="small text-muted mb-3">
                        Assigned Flight: <strong class="mono">${active ? escapeHtml(active.flight.flightNumber) : 'None'}</strong><br>
                        Est. Available: <strong class="mono">${active ? formatTime(active.estimatedEndTime) : 'Immediate'}</strong>
                    </div>
                    <div class="d-flex gap-2">
                        ${active ? `<button class="btn btn-sm btn-outline-success" onclick="releaseSchedule(${active.id})">Clear Runway</button>` : ''}
                        ${state.role === 'ADMIN' ? `<button class="btn btn-sm btn-outline-secondary" onclick="editRunway(${r.id})">Edit</button>` : ''}
                    </div>
                </div>
            </div>
        </div>`;
    }).join('');
}

function renderScheduling() {
    const pq = state.queue.priorityQueue || [];
    document.getElementById('manualFlightSelect').innerHTML = pq.map(f =>
        `<option value="${f.id}">${escapeHtml(f.flightNumber)} · ${escapeHtml(f.priority)} · ${escapeHtml(f.flightType)}</option>`
    ).join('') || '<option value="">No waiting flights</option>';

    document.getElementById('manualRunwaySelect').innerHTML = state.runways.map(r =>
        `<option value="${r.id}">${escapeHtml(r.runwayName)} · ${escapeHtml(r.runwayType)} · ${escapeHtml(r.status)}</option>`
    ).join('');

    document.getElementById('emergencyQueueBody').innerHTML = (state.queue.emergencyQueue || []).map(f => `
        <tr><td class="mono fw-semibold text-danger">${escapeHtml(f.flightNumber)}</td><td>${escapeHtml(f.flightType)}</td><td class="mono text-end">${formatTime(f.scheduledTime)}</td></tr>
    `).join('') || '<tr><td class="p-3 text-muted">No emergency flights waiting.</td></tr>';

    document.getElementById('normalQueueBody').innerHTML = (state.queue.normalFifoQueue || []).map(f => `
        <tr><td class="mono fw-semibold">${escapeHtml(f.flightNumber)}</td><td>${escapeHtml(f.flightType)}</td><td class="mono text-end">${formatTime(f.scheduledTime)}</td></tr>
    `).join('') || '<tr><td class="p-3 text-muted">No normal flights waiting.</td></tr>';

    document.getElementById('availRunwaysBody').innerHTML = (state.queue.availableRunways || []).map(r => `
        <tr><td class="mono fw-semibold">${escapeHtml(r.runwayName)}</td><td>${escapeHtml(r.runwayType)}</td><td class="text-success text-end">AVAILABLE</td></tr>
    `).join('') || '<tr><td class="p-3 text-muted">No runways currently available.</td></tr>';

    const active = state.assignments.filter(a => a.schedulingStatus === 'ACTIVE');
    document.getElementById('assignmentsBody').innerHTML = active.map(a => `
        <tr>
            <td class="mono fw-semibold">${escapeHtml(a.flight.flightNumber)}</td>
            <td class="mono">${escapeHtml(a.runway.runwayName)}</td>
            <td class="mono">${formatTime(a.estimatedStartTime)}</td>
            <td class="text-end"><button class="btn btn-sm btn-outline-success" onclick="releaseSchedule(${a.id})">Complete</button></td>
        </tr>
    `).join('') || '<tr><td class="p-3 text-muted">No active runway assignments.</td></tr>';
}

function renderTimeline() {
    const filter = document.getElementById('timelineFilterStatus').value;
    const rows = state.timeline.filter(t => filter === 'ALL' || t.status === filter);
    document.getElementById('timelineTableBody').innerHTML = rows.map(t => `
        <tr>
            <td class="mono fw-semibold">${escapeHtml(t.flightNumber)} <span class="text-muted small">(${escapeHtml(t.priority)})</span></td>
            <td class="mono">${escapeHtml(t.runwayName)}</td>
            <td class="mono">${formatTime(t.startTime)}</td>
            <td class="mono">${formatTime(t.endTime)}</td>
            <td class="fw-semibold">${escapeHtml(t.status)}</td>
            <td style="min-width:160px"><div class="progress" style="height:10px"><div class="progress-bar ${t.status === 'WAITING' ? 'bg-warning' : t.status === 'COMPLETED' ? 'bg-success' : 'bg-primary'}" style="width:100%"></div></div></td>
        </tr>
    `).join('') || '<tr><td colspan="6" class="text-center text-muted p-4">No timeline entries found.</td></tr>';
}

function renderAnalytics() {
    const a = state.analytics;
    if (!a) return;
    const cards = [
        ['Total Flights', a.totalFlights],
        ['Avg Waiting Time', `${a.averageWaitingTimeMinutes} min`],
        ['Runway Utilization', `${a.runwayUtilizationPercent}%`],
        ['Emergency / Normal', `${a.emergencyFlights} / ${a.normalFlights}`]
    ];
    document.getElementById('analyticsKpiGrid').innerHTML = cards.map(([label, val]) => `
        <div class="col-md-3"><div class="kpi-card"><div class="small text-muted">${label}</div><div class="kpi-value">${val}</div></div></div>
    `).join('');

    if (typeof Chart === 'undefined') return;
    if (analyticsPriorityChart) analyticsPriorityChart.destroy();
    if (analyticsRunwayChart) analyticsRunwayChart.destroy();

    analyticsPriorityChart = new Chart(document.getElementById('analyticsPriorityChart'), {
        type: 'doughnut',
        data: {
            labels: ['Emergency', 'High', 'Normal'],
            datasets: [{ data: [a.emergencyFlights, a.highPriorityFlights, a.normalFlights], backgroundColor: ['#DC2626', '#D97706', '#2563EB'] }]
        }
    });

    analyticsRunwayChart = new Chart(document.getElementById('analyticsRunwayChart'), {
        type: 'bar',
        data: {
            labels: a.runwayBreakdown.map(r => r.runwayName),
            datasets: [{ label: 'Allocated Minutes', data: a.runwayBreakdown.map(r => r.totalMinutes), backgroundColor: '#2563EB' }]
        }
    });
}

function renderHistory() {
    const q = document.getElementById('historySearch').value.toLowerCase();
    const sFilter = document.getElementById('historyFilterStatus').value;
    const filtered = state.history.filter(h => {
        const matchText = (h.flightNumber || '').toLowerCase().includes(q) ||
            (h.runwayName || '').toLowerCase().includes(q) ||
            (h.action || '').toLowerCase().includes(q);
        const matchStatus = sFilter === 'ALL' || h.schedulingStatus === sFilter;
        return matchText && matchStatus;
    });

    document.getElementById('historyTableBody').innerHTML = filtered.map(h => `
        <tr>
            <td class="mono fw-semibold">${escapeHtml(h.flightNumber || '-')}</td>
            <td class="mono">${escapeHtml(h.runwayName || '-')}</td>
            <td class="mono">${formatTime(h.timestamp)}</td>
            <td>${escapeHtml(h.previousStatus || '-')} → ${escapeHtml(h.newStatus || h.schedulingStatus)}</td>
            <td>${escapeHtml(h.action)}</td>
            <td class="small text-secondary">${escapeHtml(h.description)}</td>
        </tr>
    `).join('') || '<tr><td colspan="6" class="text-center text-secondary p-4">No history entries found.</td></tr>';
}

function renderDsaDocs() {
    document.getElementById('dsaDocsContainer').innerHTML = DSA_DOCS.map(d => `
        <div class="col-lg-6">
            <div class="card border shadow-none h-100">
                <div class="card-header bg-white d-flex justify-content-between">
                    <strong>${escapeHtml(d.title)}</strong>
                    <span class="mono small text-primary">${escapeHtml(d.file)}</span>
                </div>
                <div class="card-body small">
                    <p><strong>Purpose:</strong> ${escapeHtml(d.purpose)}</p>
                    <p><strong>How it works:</strong> ${escapeHtml(d.how)}</p>
                    <p class="mono mb-1"><strong>Time:</strong> ${escapeHtml(d.time)} | <strong>Space:</strong> ${escapeHtml(d.space)}</p>
                    <div class="p-2 bg-light border rounded"><strong>Example:</strong> ${escapeHtml(d.example)}</div>
                </div>
            </div>
        </div>
    `).join('');
}

async function handleCheckConflict() {
    const flightId = Number(document.getElementById('manualFlightSelect').value);
    const runwayId = Number(document.getElementById('manualRunwaySelect').value);
    if (!flightId || !runwayId) return;
    try {
        const res = await apiFetch('/scheduling/check-conflict', {
            method: 'POST',
            body: JSON.stringify({ flightId, runwayId })
        });
        renderConflictBox(res.conflict, res.message, res.suggestedRunways || []);
    } catch (err) {
        showAlert(err.message, 'danger');
    }
}

async function handleManualAssign(overrideRunwayId) {
    const flightId = Number(document.getElementById('manualFlightSelect').value);
    const runwayId = overrideRunwayId || Number(document.getElementById('manualRunwaySelect').value);
    if (!flightId || !runwayId) return;
    try {
        const res = await apiFetch('/scheduling/assign-manual', {
            method: 'POST',
            body: JSON.stringify({ flightId, runwayId })
        });
        document.getElementById('conflictResultBox').classList.add('d-none');
        showAlert(res.message, 'success');
        await loadAllData();
    } catch (err) {
        renderConflictBox(true, err.message, err.suggestedRunways || []);
    }
}

function renderConflictBox(isConflict, message, suggestions) {
    const box = document.getElementById('conflictResultBox');
    box.className = `mt-3 alert ${isConflict ? 'alert-warning' : 'alert-success'}`;
    const buttons = suggestions.map(r =>
        `<button class="btn btn-sm btn-outline-dark me-2 mt-2 mono" onclick="handleManualAssign(${r.id})">Assign ${escapeHtml(r.runwayName)}</button>`
    ).join('');
    box.innerHTML = `<div>${escapeHtml(message)}</div>${buttons ? `<div class="mt-1">${buttons}</div>` : ''}`;
}

window.handleManualAssign = handleManualAssign;
window.handleScheduleNext = handleScheduleNext;

async function handleScheduleNext() {
    try {
        const res = await apiFetch('/scheduling/assign', { method: 'POST' });
        showAlert(res.message, 'success');
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'warning');
    }
}

async function releaseSchedule(scheduleId) {
    try {
        await apiFetch(`/scheduling/release/${scheduleId}`, { method: 'POST' });
        showAlert('Runway cleared and marked AVAILABLE.', 'success');
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
}

window.cancelFlight = async function(id, number) {
    if (!confirm(`Cancel waiting flight ${number}?`)) return;
    try {
        await apiFetch(`/flights/${id}/cancel`, { method: 'POST' });
        showAlert(`Cancelled flight ${number}.`, 'success');
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
};

window.rescheduleFlightPrompt = async function(id, number, currentIso) {
    const next = prompt(`Enter new ISO date-time (YYYY-MM-DDTHH:mm) for ${number}:`, currentIso.slice(0, 16));
    if (!next) return;
    try {
        await apiFetch(`/flights/${id}/reschedule`, {
            method: 'POST',
            body: JSON.stringify({ scheduledTime: next.length === 16 ? `${next}:00` : next })
        });
        showAlert(`Rescheduled flight ${number}.`, 'success');
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
};

async function handleFlightSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('flightId').value;
    const payload = {
        flightNumber: document.getElementById('flightNumber').value.trim(),
        airline: document.getElementById('airline').value.trim(),
        source: document.getElementById('source').value.trim(),
        destination: document.getElementById('destination').value.trim(),
        flightType: document.getElementById('flightType').value,
        priority: document.getElementById('priority').value,
        scheduledTime: document.getElementById('scheduledTime').value + ':00',
        estimatedDuration: parseInt(document.getElementById('estimatedDuration').value, 10)
    };
    try {
        if (id) {
            await apiFetch(`/flights/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showAlert(`Updated flight ${payload.flightNumber}.`, 'success');
        } else {
            await apiFetch('/flights', { method: 'POST', body: JSON.stringify(payload) });
            showAlert(`Registered flight ${payload.flightNumber}.`, 'success');
        }
        resetFlightForm();
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
}

window.editFlight = function(id) {
    const f = state.flights.find(x => x.id === id);
    if (!f) return;
    document.getElementById('flightId').value = f.id;
    document.getElementById('flightNumber').value = f.flightNumber;
    document.getElementById('airline').value = f.airline;
    document.getElementById('source').value = f.source;
    document.getElementById('destination').value = f.destination;
    document.getElementById('flightType').value = f.flightType;
    document.getElementById('priority').value = f.priority;
    document.getElementById('scheduledTime').value = f.scheduledTime.slice(0, 16);
    document.getElementById('estimatedDuration').value = f.estimatedDuration;
    document.getElementById('flightSubmitBtn').textContent = 'Save Changes';
    document.getElementById('flightCancelEdit').classList.remove('d-none');
};

function resetFlightForm() {
    document.getElementById('flightForm').reset();
    document.getElementById('flightId').value = '';
    document.getElementById('flightSubmitBtn').textContent = 'Add Flight';
    document.getElementById('flightCancelEdit').classList.add('d-none');
}

window.deleteFlight = async function(id, number) {
    if (!confirm(`Delete flight ${number}?`)) return;
    try {
        await apiFetch(`/flights/${id}`, { method: 'DELETE' });
        showAlert(`Deleted flight ${number}.`, 'success');
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
};

async function handleRunwaySubmit(e) {
    e.preventDefault();
    const id = document.getElementById('runwayId').value;
    const payload = {
        runwayName: document.getElementById('runwayName').value.trim(),
        runwayType: document.getElementById('runwayType').value,
        status: document.getElementById('runwayStatus').value
    };
    try {
        if (id) {
            await apiFetch(`/runways/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showAlert(`Updated runway ${payload.runwayName}.`, 'success');
        } else {
            await apiFetch('/runways', { method: 'POST', body: JSON.stringify(payload) });
            showAlert(`Added runway ${payload.runwayName}.`, 'success');
        }
        resetRunwayForm();
        await loadAllData();
    } catch (err) {
        showAlert(err.message, 'danger');
    }
}

window.editRunway = function(id) {
    const r = state.runways.find(x => x.id === id);
    if (!r) return;
    document.getElementById('runwayId').value = r.id;
    document.getElementById('runwayName').value = r.runwayName;
    document.getElementById('runwayType').value = r.runwayType;
    document.getElementById('runwayStatus').value = r.status;
    document.getElementById('runwaySubmitBtn').textContent = 'Save Runway';
    document.getElementById('runwayCancelEdit').classList.remove('d-none');
};

function resetRunwayForm() {
    document.getElementById('runwayForm').reset();
    document.getElementById('runwayId').value = '';
    document.getElementById('runwaySubmitBtn').textContent = 'Add Runway';
    document.getElementById('runwayCancelEdit').classList.add('d-none');
}

function formatTime(iso) {
    if (!iso) return '-';
    return iso.replace('T', ' ').slice(0, 16);
}

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
}
