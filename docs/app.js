const OWNER = "Tunez666";
const REPO = "lifetree-keepalive";
const WORKFLOW = "keepalive.yml";
const API_URL = `https://api.github.com/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}/runs`;
const PER_PAGE = 100;

const elements = {
  status: document.querySelector("#service-status"),
  total: document.querySelector("#total-checks"),
  success: document.querySelector("#success-checks"),
  failed: document.querySelector("#failed-checks"),
  rate: document.querySelector("#success-rate"),
  updated: document.querySelector("#last-updated"),
  table: document.querySelector("#runs-table"),
  caption: document.querySelector("#history-caption"),
  refresh: document.querySelector("#refresh-button"),
  more: document.querySelector("#load-more"),
  range: document.querySelector("#range-select"),
  notice: document.querySelector("#notice"),
};

let runs = [];
let page = 1;
let chart;
let loading = false;

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

function formatDuration(start, end) {
  if (!start || !end) return "—";
  const seconds = Math.max(0, Math.round((new Date(end) - new Date(start)) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function showNotice(message) {
  elements.notice.textContent = message;
  elements.notice.classList.add("visible");
  window.setTimeout(() => elements.notice.classList.remove("visible"), 3500);
}

function setServiceStatus(latest) {
  const success = latest?.status === "completed" && latest?.conclusion === "success";
  const pending = latest && latest.status !== "completed";
  elements.status.className = `status-pill ${!latest ? "status-loading" : pending ? "status-loading" : success ? "status-up" : "status-down"}`;
  const label = !latest ? "No checks yet" : pending ? "Check in progress" : success ? "Operational" : "Needs attention";
  elements.status.innerHTML = `<span></span><b>${label}</b>`;
}

function renderMetrics() {
  const successful = runs.filter(run => run.status === "completed" && run.conclusion === "success").length;
  const failed = runs.filter(run => run.status === "completed" && run.conclusion !== "success").length;
  const completed = successful + failed;
  elements.total.textContent = runs.length.toLocaleString();
  elements.success.textContent = successful.toLocaleString();
  elements.failed.textContent = failed.toLocaleString();
  elements.rate.textContent = completed ? `${Math.round(successful / completed * 100)}%` : "—";
  elements.updated.textContent = runs.length ? formatDate(runs[0].updated_at || runs[0].created_at) : "—";
  setServiceStatus(runs[0]);
  elements.caption.textContent = `Showing ${runs.length} recent workflow runs`;
}

function renderTable() {
  if (!runs.length) {
    elements.table.innerHTML = '<tr><td colspan="5" class="empty-cell">No workflow runs have been recorded yet.</td></tr>';
    return;
  }

  elements.table.innerHTML = runs.map(run => {
    const success = run.status === "completed" && run.conclusion === "success";
    const pending = run.status !== "completed";
    const result = pending ? "In progress" : success ? "HTTP 200" : "Failed";
    const resultClass = pending ? "" : success ? "result-success" : "result-failure";
    const duration = formatDuration(run.run_started_at, run.updated_at);
    const title = run.name || "LifeTree backend check";
    return `<tr>
      <td><span class="result-tag ${resultClass}">${result}</span></td>
      <td><a class="run-link" href="${run.html_url}" target="_blank" rel="noreferrer">${title} #${run.run_number}</a></td>
      <td>${formatDate(run.created_at)}</td>
      <td>${duration}</td>
      <td><a class="text-link" href="${run.html_url}" target="_blank" rel="noreferrer">Logs ↗</a></td>
    </tr>`;
  }).join("");
}

function renderChart() {
  const days = Number(elements.range.value);
  const now = new Date();
  const labels = [];
  const counts = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = [day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-");
    labels.push(day.toLocaleDateString(undefined, { month: "short", day: "numeric" }));
    counts.push(runs.filter(run => {
      const created = new Date(run.created_at);
      const createdKey = [created.getFullYear(), String(created.getMonth() + 1).padStart(2, "0"), String(created.getDate()).padStart(2, "0")].join("-");
      return createdKey === key &&
        run.status === "completed" && run.conclusion === "success";
    }).length);
  }

  const canvas = document.querySelector("#activity-chart");
  if (typeof Chart === "undefined") {
    document.querySelector(".chart-wrap").innerHTML = '<p class="empty-cell">Chart library could not be loaded. Check your connection and refresh.</p>';
    return;
  }

  if (chart) chart.destroy();
  chart = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "HTTP 200 responses",
        data: counts,
        backgroundColor: "rgba(132, 174, 137, 0.78)",
        hoverBackgroundColor: "rgba(157, 198, 155, 0.92)",
        borderRadius: 6,
        maxBarThickness: 25,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { displayColors: false, callbacks: { label: context => ` ${context.parsed.y} successful checks` } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#9aaa9d", maxRotation: 0, autoSkip: true, maxTicksLimit: 10 }, border: { display: false } },
        y: { beginAtZero: true, suggestedMax: 1, ticks: { precision: 0, color: "#929f94" }, grid: { color: "#354238" }, border: { display: false } },
      },
    },
  });
}

async function fetchRuns(nextPage = 1) {
  const response = await fetch(`${API_URL}?per_page=${PER_PAGE}&page=${nextPage}`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      throw new Error("GitHub API rate limit reached. Please wait a little and refresh.");
    }
    throw new Error(`GitHub API returned HTTP ${response.status}.`);
  }
  return response.json();
}

async function loadData({ append = false } = {}) {
  if (loading) return;
  loading = true;
  elements.refresh.disabled = true;
  elements.refresh.textContent = "…";
  if (!append) {
    elements.table.innerHTML = '<tr><td colspan="5" class="empty-cell">Loading check history…</td></tr>';
  }

  try {
    const data = await fetchRuns(page);
    const incoming = data.workflow_runs || [];
    runs = append ? [...runs, ...incoming] : incoming;
    renderMetrics();
    renderTable();
    renderChart();
    elements.more.hidden = incoming.length < PER_PAGE;
    if (runs.length === 0) elements.caption.textContent = "No checks recorded yet";
  } catch (error) {
    if (!append) {
      elements.table.innerHTML = `<tr><td colspan="5" class="empty-cell">${error.message}</td></tr>`;
      elements.status.className = "status-pill status-loading";
      elements.status.innerHTML = "<span></span><b>Data unavailable</b>";
    }
    showNotice(error.message);
    elements.more.hidden = true;
  } finally {
    loading = false;
    elements.refresh.disabled = false;
    elements.refresh.textContent = "↻";
  }
}

elements.refresh.addEventListener("click", () => {
  page = 1;
  loadData();
});
elements.more.addEventListener("click", () => {
  page += 1;
  loadData({ append: true });
});
elements.range.addEventListener("change", renderChart);

loadData();
