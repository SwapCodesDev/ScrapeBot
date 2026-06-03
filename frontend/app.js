// API URL configurations
const API_BASE_URL = "http://127.0.0.1:8000/api";

// Core App State
let appState = {
    activeTab: "dashboard",
    jobs: [],
    selectedJobId: null,
    pollingInterval: null,
    activeSnippetTab: "curl"
};

// Initial default schema fields to wow the user out of the box
const DEFAULT_FIELDS = [
    { name: "book_title", type: "string", description: "The full title of the book" },
    { name: "price", type: "number", description: "The price of the book as a floating number" },
    { name: "stock_availability", type: "string", description: "Stock status, e.g. In stock or Out of stock" }
];

// Document Load Event Setup
document.addEventListener("DOMContentLoaded", () => {
    // 1. Initialize clock timer
    setInterval(updateClock, 1000);
    updateClock();
    
    // 2. Load standard schema rows
    resetConfig();
    
    // 3. Perform initial backend data fetch
    refreshData();
    
    // 4. Set recurring poll for background updates
    setInterval(refreshData, 10000);
});

// Update System Header Clock Ticker
function updateClock() {
    const timeSpan = document.getElementById("current-time");
    if (timeSpan) {
        const now = new Date();
        timeSpan.textContent = now.toTimeString().split(' ')[0];
    }
}

// Switch SPA tab displays
function switchTab(tabId) {
    appState.activeTab = tabId;
    
    // 1. Update navigation button styles
    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.remove("text-primary", "border-b-2", "border-primary", "font-bold");
        btn.classList.add("text-outline");
    });
    
    const activeBtn = document.getElementById(`nav-${tabId}`);
    if (activeBtn) {
        activeBtn.classList.remove("text-outline");
        activeBtn.classList.add("text-primary", "border-b-2", "border-primary", "font-bold");
    }
    
    // 2. Update panel visibilities
    document.querySelectorAll(".tab-content").forEach(tab => {
        tab.classList.add("hidden");
    });
    
    const activeTabPanel = document.getElementById(`tab-${tabId}`);
    if (activeTabPanel) {
        activeTabPanel.classList.remove("hidden");
    }
    
    // Refresh if dashboard loaded
    if (tabId === "dashboard") {
        refreshData();
    }
}

// Add dynamic fields configuration row inside Schema Builder
function addSchemaRow(name = "", type = "string", description = "") {
    const container = document.getElementById("schema-rows-container");
    if (!container) return;
    
    const rowId = 'schema-row-' + Math.random().toString(36).substr(2, 9);
    
    const rowDiv = document.createElement("div");
    rowDiv.id = rowId;
    rowDiv.className = "grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-surface-container-highest brutalist-border relative group";
    
    rowDiv.innerHTML = `
        <div class="md:col-span-4">
            <label class="block text-[10px] text-outline uppercase font-headline font-bold mb-1">Field Name (camelCase/under_score)</label>
            <input type="text" class="schema-field-name w-full bg-[#000] border-none text-xs text-primary focus:ring-1 focus:ring-primary py-2 px-3 font-mono" placeholder="product_name" value="${name}" required/>
        </div>
        <div class="md:col-span-3">
            <label class="block text-[10px] text-outline uppercase font-headline font-bold mb-1">Field Type</label>
            <select class="schema-field-type w-full bg-[#000] border-none text-xs text-on-surface focus:ring-1 focus:ring-primary py-2 px-3 font-headline font-bold uppercase">
                <option value="string" ${type === "string" ? "selected" : ""}>String</option>
                <option value="number" ${type === "number" ? "selected" : ""}>Number</option>
                <option value="boolean" ${type === "boolean" ? "selected" : ""}>Boolean</option>
                <option value="array" ${type === "array" ? "selected" : ""}>Array (Strings)</option>
            </select>
        </div>
        <div class="md:col-span-4">
            <label class="block text-[10px] text-outline uppercase font-headline font-bold mb-1">Description Context (For Gemini LLM)</label>
            <input type="text" class="schema-field-desc w-full bg-[#000] border-none text-xs text-on-surface-variant focus:ring-1 focus:ring-primary py-2 px-3" placeholder="Full name of product" value="${description}" required/>
        </div>
        <div class="md:col-span-1 flex items-end justify-center">
            <button class="w-full bg-error/10 hover:bg-error/30 text-error brutalist-border py-2 px-1 transition-colors flex items-center justify-center" onclick="removeSchemaRow('${rowId}')">
                <span class="material-symbols-outlined text-sm font-bold">delete</span>
            </button>
        </div>
    `;
    
    container.appendChild(rowDiv);
}

// Remove dynamic row
function removeSchemaRow(rowId) {
    const row = document.getElementById(rowId);
    if (row) {
        row.remove();
    }
}

// Restore default visual schema configuration
function resetConfig() {
    const container = document.getElementById("schema-rows-container");
    if (!container) return;
    container.innerHTML = "";
    
    // Default seed URL
    document.getElementById("input-url").value = "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html";
    
    // Add default fields
    DEFAULT_FIELDS.forEach(f => {
        addSchemaRow(f.name, f.type, f.description);
    });
}

// Fetch cumulative Stats and job lists from local database API
async function refreshData() {
    try {
        // 1. Fetch Tickers Stats
        const statsRes = await fetch(`${API_BASE_URL}/stats`);
        if (statsRes.ok) {
            const stats = await statsRes.json();
            document.getElementById("stat-success-rate").innerHTML = `${stats.success_rate} <span class="text-sm font-normal text-outline">%</span>`;
            document.getElementById("stat-latency").innerHTML = `${Math.round(stats.average_latency_ms)} <span class="text-sm font-normal text-outline">ms</span>`;
            document.getElementById("stat-total-jobs").innerHTML = `${stats.total_jobs} <span class="text-sm font-normal text-outline">Runs</span>`;
            document.getElementById("stat-tokens-saved").innerHTML = `${(stats.total_tokens_saved / 1000).toFixed(1)} <span class="text-sm font-normal text-outline">K</span>`;
        }
        
        // 2. Fetch Jobs Database Records
        const jobsRes = await fetch(`${API_BASE_URL}/jobs`);
        if (jobsRes.ok) {
            appState.jobs = await jobsRes.json();
            renderJobsTable();
            renderSidebarJobs();
            updateExplorerDropdown();
        }
    } catch (err) {
        console.error("Failed to fetch statistics and jobs from backend: ", err);
    }
}

// Render historical datatable records inside Overview tab
function renderJobsTable() {
    const tbody = document.getElementById("jobs-table-body");
    const countBadge = document.getElementById("jobs-count-badge");
    if (!tbody) return;
    
    const query = document.getElementById("search-bar").value.toLowerCase();
    const filteredJobs = appState.jobs.filter(j => 
        j.url.toLowerCase().includes(query) || 
        j.id.toLowerCase().includes(query) ||
        j.status.toLowerCase().includes(query)
    );
    
    countBadge.textContent = `${filteredJobs.length} ENTRIES MATCHED`;
    
    if (filteredJobs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-10 text-outline">No runs match your search query.</td></tr>`;
        return;
    }
    
    tbody.innerHTML = filteredJobs.map(job => {
        const dateStr = new Date(job.created_at).toLocaleString();
        
        // Status Pill configuration
        let statusClass = "bg-surface-container-highest text-outline border-l-2 border-outline";
        if (job.status === "COMPLETED") {
            statusClass = "bg-primary-container/20 text-primary border-l-2 border-primary";
        } else if (job.status === "FAILED") {
            statusClass = "bg-error-container/20 text-error border-l-2 border-error";
        } else if (["SCRAPING", "CLEANING", "PARSING"].includes(job.status)) {
            statusClass = "bg-tertiary-container/25 text-tertiary border-l-2 border-tertiary animate-pulse";
        }
        
        // Compression details
        const compressionRatio = job.raw_html_size > 0 
            ? ((1 - job.cleaned_markdown_size / job.raw_html_size) * 100).toFixed(1) 
            : 0;
            
        return `
            <tr class="hover:bg-surface-container-high transition-colors group cursor-pointer" onclick="viewJobInExplorer('${job.id}')">
                <td class="px-4 py-4 text-outline font-bold text-[10px] uppercase">${job.id.substring(0, 8)}...</td>
                <td class="px-4 py-4 text-primary underline underline-offset-4 decoration-primary/20 truncate max-w-sm">${job.url}</td>
                <td class="px-4 py-4 text-on-surface-variant text-[10px]">${job.use_playwright ? "PLAYWRIGHT" : "STATIC_HTTP"}</td>
                <td class="px-4 py-4 text-center font-bold text-primary text-[10px]">${job.status === "COMPLETED" || job.status === "FAILED" ? `${compressionRatio}%` : "-"}</td>
                <td class="px-4 py-4 text-outline text-[11px]">${dateStr}</td>
                <td class="px-4 py-4">
                    <span class="px-2 py-0.5 text-[9px] font-bold tracking-widest uppercase ${statusClass}">${job.status}</span>
                </td>
                <td class="px-4 py-4 text-right">
                    <button class="text-primary hover:text-white font-headline text-[10px] tracking-widest" onclick="event.stopPropagation(); viewJobInExplorer('${job.id}')">VIEW</button>
                </td>
            </tr>
        `;
    }).join("");
}

// Populate Sidebar lists
function renderSidebarJobs() {
    const list = document.getElementById("sidebar-jobs-list");
    if (!list) return;
    
    if (appState.jobs.length === 0) {
        list.innerHTML = `<div class="text-outline text-center py-4">No scraping runs logged yet.</div>`;
        return;
    }
    
    list.innerHTML = appState.jobs.slice(0, 10).map(job => {
        let dotColor = "bg-outline";
        if (job.status === "COMPLETED") dotColor = "bg-primary";
        else if (job.status === "FAILED") dotColor = "bg-error";
        else if (["SCRAPING", "CLEANING", "PARSING"].includes(job.status)) dotColor = "bg-tertiary animate-pulse";
        
        return `
            <div class="p-2 border border-outline-variant/10 hover:border-primary/30 bg-surface-container-lowest/50 hover:bg-surface-container-low transition-all cursor-pointer flex items-center justify-between" onclick="viewJobInExplorer('${job.id}')">
                <div class="truncate max-w-[130px]">
                    <span class="text-primary block text-[10px] font-bold">${job.id.substring(0, 8)}</span>
                    <span class="text-outline text-[9px] truncate block">${job.url.replace("https://", "").replace("http://", "")}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <span class="w-1.5 h-1.5 ${dotColor} rounded-full"></span>
                    <span class="text-[9px] text-outline font-headline uppercase">${job.status}</span>
                </div>
            </div>
        `;
    }).join("");
}

// Update select dropdown inside explorer tab
function updateExplorerDropdown() {
    const select = document.getElementById("explorer-job-select");
    if (!select) return;
    
    const currentVal = select.value;
    
    if (appState.jobs.length === 0) {
        select.innerHTML = `<option value="">NO_JOB_RUNS</option>`;
        return;
    }
    
    select.innerHTML = appState.jobs.map(job => {
        const shortUrl = job.url.replace("https://", "").replace("http://", "").substring(0, 20);
        return `<option value="${job.id}" ${currentVal === job.id ? "selected" : ""}>[${job.id.substring(0, 8)}] ${shortUrl}...</option>`;
    }).join("");
    
    // If nothing is selected, select the first item
    if (!select.value && appState.jobs.length > 0) {
        select.value = appState.jobs[0].id;
    }
}

// Client filter trigger
function filterJobs() {
    renderJobsTable();
}

// Select a job, switch tab, and trigger log viewer loading
function viewJobInExplorer(jobId) {
    appState.selectedJobId = jobId;
    switchTab("explorer");
    
    const select = document.getElementById("explorer-job-select");
    if (select) {
        select.value = jobId;
    }
    
    loadJobToExplorer(jobId);
}

// Trigger detailed polling for log entries and data extraction display
async function loadJobToExplorer(jobId) {
    if (!jobId) {
        document.getElementById("json-code-container").innerHTML = `<code class="text-outline-variant">// Select a completed job from the dropdown above to display extracted JSON results.</code>`;
        document.getElementById("explorer-job-url").textContent = "-";
        document.getElementById("metric-raw-dom").textContent = "0.00 KB";
        document.getElementById("metric-clean-dom").textContent = "0.00 KB";
        document.getElementById("terminal-logs-console").innerHTML = `<div class="text-outline">[00:00:00.000] System Terminal awaiting run execution inputs...</div><div class="flex gap-4"><div class="w-2 h-4 bg-primary mt-0.5 terminal-cursor"></div></div>`;
        return;
    }
    
    appState.selectedJobId = jobId;
    
    // Clear old polling
    if (appState.pollingInterval) {
        clearInterval(appState.pollingInterval);
        appState.pollingInterval = null;
    }
    
    // Immediate poll
    await pollJobDetail(jobId);
    
    // Poll every 1s if running, or every 4s if completed/failed to reduce API traffic
    const jobObj = appState.jobs.find(j => j.id === jobId);
    const isRunning = jobObj && ["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(jobObj.status);
    
    const pollRate = isRunning ? 1000 : 4000;
    appState.pollingInterval = setInterval(() => pollJobDetail(jobId), pollRate);
}

// Fetch detailed logs, payload sizes, metrics, and JSON output
async function pollJobDetail(jobId) {
    try {
        const res = await fetch(`${API_BASE_URL}/jobs/${jobId}`);
        if (!res.ok) return;
        
        const job = await res.json();
        
        // 1. Update URL telemetry HUD
        document.getElementById("explorer-job-url").textContent = job.url;
        document.getElementById("explorer-job-url").title = job.url;
        
        // 2. Update Clean sizes metrics
        document.getElementById("metric-raw-dom").textContent = `${(job.raw_html_size / 1024).toFixed(2)} KB`;
        document.getElementById("metric-clean-dom").textContent = `${(job.cleaned_markdown_size / 1024).toFixed(2)} KB`;
        
        // 3. Update active log console
        renderConsoleLogs(job.logs, job.status);
        
        // 4. Update JSON preview container
        renderJSONOutput(job.extracted_data, job.status, job.error_message);
        
        // 5. Update live stream status tickers
        const dot = document.getElementById("live-stream-dot");
        const txt = document.getElementById("live-stream-text");
        if (["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(job.status)) {
            dot.className = "w-2 h-2 bg-tertiary rounded-full status-pulse";
            txt.className = "font-mono text-tertiary uppercase";
            txt.textContent = `RUNNING: ${job.status}`;
        } else if (job.status === "COMPLETED") {
            dot.className = "w-2 h-2 bg-primary rounded-full";
            txt.className = "font-mono text-primary uppercase";
            txt.textContent = "Run Completed";
            // stop rapid polling if complete
            if (appState.pollingInterval) {
                clearInterval(appState.pollingInterval);
                appState.pollingInterval = setInterval(() => pollJobDetail(jobId), 5000);
            }
        } else {
            dot.className = "w-2 h-2 bg-error rounded-full";
            txt.className = "font-mono text-error uppercase";
            txt.textContent = "Run Failed";
            if (appState.pollingInterval) {
                clearInterval(appState.pollingInterval);
                appState.pollingInterval = setInterval(() => pollJobDetail(jobId), 5000);
            }
        }
        
        // 6. Generate copy-paste snippets matches config
        generateCodeSnippets(job.url, JSON.parse(job.schema_json), job.use_playwright);
        
    } catch (err) {
        console.error("Detailed job polling failed: ", err);
    }
}

// Parse and format visual text log streams
function renderConsoleLogs(logsText, status) {
    const console = document.getElementById("terminal-logs-console");
    if (!console) return;
    
    if (!logsText) {
        console.innerHTML = `<div class="text-outline">[00:00:00.000] Allocating background scraping thread...</div>`;
        return;
    }
    
    const lines = logsText.trim().split("\n");
    const formattedLines = lines.map(line => {
        let lineClass = "text-on-surface";
        if (line.includes("ERROR") || line.includes("CRITICAL")) {
            lineClass = "text-error font-bold bg-error-container/10 px-1";
        } else if (line.includes("SUCCESS")) {
            lineClass = "text-primary font-bold";
        } else if (line.includes("Token compression") || line.includes("Saved approximately")) {
            lineClass = "text-primary opacity-90";
        }
        
        // Split timestamp and text
        const matches = line.match(/^\[(.*?)\] (.*)$/);
        if (matches) {
            return `
                <div class="flex gap-4 mb-0.5">
                    <span class="text-outline whitespace-nowrap font-mono">[${matches[1]}]</span>
                    <span class="${lineClass} font-mono select-text">${matches[2]}</span>
                </div>
            `;
        }
        return `<div class="text-on-surface font-mono select-text mb-0.5">${line}</div>`;
    }).join("");
    
    // Add flashing cursor at the end if currently running
    const isRunning = ["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(status);
    const cursor = isRunning 
        ? `<div class="flex gap-4"><span class="text-outline font-mono">[${new Date().toTimeString().split(' ')[0]}]</span><div class="terminal-cursor"></div></div>` 
        : "";
        
    console.innerHTML = formattedLines + cursor;
    
    // Auto-scroll to bottom of logs console
    console.scrollTop = console.scrollHeight;
}

// Format JSON object and color-code tokens
function renderJSONOutput(dataObj, status, errMsg) {
    const container = document.getElementById("json-code-container");
    if (!container) return;
    
    if (status === "FAILED") {
        container.innerHTML = `<code class="text-error font-bold select-text">// ERROR: EXTRACTION PIPELINE FAILURE\n// Reason: ${errMsg || "Unknown API Connection Failure"}</code>`;
        return;
    }
    
    if (!dataObj) {
        if (["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(status)) {
            container.innerHTML = `<code class="text-tertiary select-text animate-pulse">// Extractor Engine parsing target content...\n// Awaiting raw DOM compression output...\n// Querying Gemini 2.5 Flash structured output schema...</code>`;
        } else {
            container.innerHTML = `<code class="text-outline-variant">// Awaiting job extraction data payload...</code>`;
        }
        return;
    }
    
    // Beautiful JSON syntax highlighting
    const jsonString = JSON.stringify(dataObj, null, 4);
    const highlighted = jsonString
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, function (match) {
            let cls = 'json-value-number';
            if (/^"/.test(match)) {
                if (/:$/.test(match)) {
                    cls = 'json-key';
                } else {
                    cls = 'json-value-string';
                }
            } else if (/true|false/.test(match)) {
                cls = 'json-value-boolean';
            } else if (/null/.test(match)) {
                cls = 'json-value-null';
            }
            return '<span class="' + cls + '">' + match + '</span>';
        });
        
    container.innerHTML = `<code class="select-text">${highlighted}</code>`;
}

// Generate code blocks
function generateCodeSnippets(url, fields, usePlaywright) {
    const curl = document.getElementById("snippet-code-curl");
    const python = document.getElementById("snippet-code-python");
    
    const requestPayload = {
        url: url,
        fields: fields.map(f => ({
            name: f.name,
            type: f.type,
            description: f.description
        })),
        use_playwright: usePlaywright
    };
    
    const jsonBody = JSON.stringify(requestPayload, null, 2);
    
    // cURL Snippet
    curl.textContent = `curl -X POST "${API_BASE_URL}/jobs" \\\n` +
                       `  -H "Content-Type: application/json" \\\n` +
                       `  -d '${jsonBody.replace(/'/g, "'\\''")}'`;
                       
    // Python Snippet
    python.textContent = `import requests\n\n` +
                         `url = "${API_BASE_URL}/jobs"\n` +
                         `payload = ${JSON.stringify(requestPayload, null, 4).replace(/true/g, 'True').replace(/false/g, 'False')}\n\n` +
                         `response = requests.post(url, json=payload)\n` +
                         `if response.status_code == 200:\n` +
                         `    job = response.json()\n` +
                         `    print(f"Scraper launched! Job ID: {job['id']}")\n` +
                         `    # Poll detailed results using: GET ${API_BASE_URL}/jobs/{job['id']}\n` +
                         `else:\n` +
                         `    print(f"Error: {response.text}")`;
}

// Switch between Snippet sub-tabs
function switchSnippetTab(type) {
    appState.activeSnippetTab = type;
    
    const curlBtn = document.getElementById("snippet-btn-curl");
    const pythonBtn = document.getElementById("snippet-btn-python");
    const curlCode = document.getElementById("snippet-code-curl");
    const pythonCode = document.getElementById("snippet-code-python");
    
    if (type === "curl") {
        curlBtn.className = "px-4 py-1.5 border-b-2 border-primary text-primary font-bold";
        pythonBtn.className = "px-4 py-1.5 text-outline hover:text-primary transition-colors font-medium";
        curlCode.classList.remove("hidden");
        pythonCode.classList.add("hidden");
    } else {
        pythonBtn.className = "px-4 py-1.5 border-b-2 border-primary text-primary font-bold";
        curlBtn.className = "px-4 py-1.5 text-outline hover:text-primary transition-colors font-medium";
        pythonCode.classList.remove("hidden");
        curlCode.classList.add("hidden");
    }
}

// Clear Terminal console logs
function clearLogsConsole() {
    const console = document.getElementById("terminal-logs-console");
    if (console) {
        console.innerHTML = `<div class="text-outline">[00:00:00.000] Console buffer flushed. Awaiting updates...</div><div class="flex gap-4"><div class="w-2 h-4 bg-primary mt-0.5 terminal-cursor"></div></div>`;
    }
}

// Collect form data and send POST request to create scraping Job
async function launchScraper() {
    const url = document.getElementById("input-url").value;
    const usePlaywright = document.getElementById("toggle-playwright").checked;
    
    if (!url) {
        alert("Please supply a valid target Seed URL.");
        return;
    }
    
    // Parse Schema Builder dynamic fields
    const fieldsList = [];
    const rows = document.getElementById("schema-rows-container").children;
    
    if (rows.length === 0) {
        alert("Please add at least one extraction field to the schema.");
        return;
    }
    
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const name = row.querySelector(".schema-field-name").value.trim();
        const type = row.querySelector(".schema-field-type").value;
        const description = row.querySelector(".schema-field-desc").value.trim();
        
        if (!name) {
            alert(`Field Name in row ${i+1} cannot be empty.`);
            return;
        }
        
        // simple validation to guarantee camelCase or snake_case without symbols
        if (!/^[a-zA-Z0-9_]+$/.test(name)) {
            alert(`Field Name '${name}' is invalid. Use alphanumeric characters and underscores only.`);
            return;
        }
        
        fieldsList.push({
            name: name,
            type: type,
            description: description
        });
    }
    
    // Launch Button transition
    const launchBtn = document.getElementById("btn-launch");
    launchBtn.disabled = true;
    launchBtn.textContent = "LAUNCHING PIPELINE...";
    
    try {
        const payload = {
            url: url,
            fields: fieldsList,
            use_playwright: usePlaywright
        };
        
        const res = await fetch(`${API_BASE_URL}/jobs`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
        
        if (!res.ok) {
            throw new Error(await res.text());
        }
        
        const newJob = await res.json();
        
        // Trigger rapid refresh
        await refreshData();
        
        // Auto-switch tabs to Data Logs and trigger polling focus
        viewJobInExplorer(newJob.id);
        
    } catch (err) {
        alert("Failed to compile extraction request: " + err.message);
    } finally {
        launchBtn.disabled = false;
        launchBtn.innerHTML = `<span class="material-symbols-outlined text-sm font-bold">bolt</span> LAUNCH_EXTRACTION`;
    }
}

// Download Extracted JSON locally
function downloadJSON() {
    const jsonPre = document.getElementById("json-code-container");
    if (!jsonPre) return;
    
    const text = jsonPre.textContent;
    if (text.startsWith("//") || text.includes("Select a completed job")) {
        alert("No valid structured JSON data is loaded to download.");
        return;
    }
    
    const blob = new Blob([text], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `autoparse_extract_${appState.selectedJobId.substring(0, 8)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Copy JSON to clipboard
function copyJSON() {
    const jsonPre = document.getElementById("json-code-container");
    if (!jsonPre) return;
    
    const text = jsonPre.textContent;
    if (text.startsWith("//") || text.includes("Select a completed job")) {
        alert("No valid extraction JSON loaded to copy.");
        return;
    }
    
    navigator.clipboard.writeText(text)
        .then(() => alert("Structured JSON copied to clipboard successfully!"))
        .catch(err => console.error("Clipboard copy failed: ", err));
}
