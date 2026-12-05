const scanForm = document.getElementById("scanForm");
const targetInput = document.getElementById("target");
const scanButton = document.getElementById("scanButton");
const demoButton = document.getElementById("demoButton");
const selectAllButton = document.getElementById("selectAll");

const resultsBody = document.getElementById("resultsBody");
const totalCount = document.getElementById("totalCount");
const openCount = document.getElementById("openCount");
const unknownCount = document.getElementById("unknownCount");
const progressBar = document.getElementById("progressBar");
const resultStatus = document.getElementById("resultStatus");
const resultNote = document.getElementById("resultNote");

const serviceNames = {
    443: "HTTPS",
    8443: "HTTPS Alternative",
    8080: "Alternative Web",
    3000: "Development Server",
    5001: "Development Server"
};

let scanning = false;

function validateTarget(host) {
    if (!host || host.length > 253) return false;
    if (host.includes("://") || host.includes("/") ||
        host.includes("@") || host.includes(":")) return false;

    const hostnamePattern =
        /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(\.([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?))*\.?$/;

    return hostnamePattern.test(host);
}

function getSelectedPorts() {
    return Array.from(
        document.querySelectorAll('input[name="ports"]:checked')
    ).map(input => Number(input.value));
}

selectAllButton.addEventListener("click", () => {
    const checkboxes = document.querySelectorAll('input[name="ports"]');
    const allSelected = Array.from(checkboxes).every(box => box.checked);

    checkboxes.forEach(box => { box.checked = !allSelected; });
    selectAllButton.textContent = allSelected ? "Select all" : "Deselect all";
});

function updateStats(total, responded, unknown) {
    totalCount.textContent = total;
    openCount.textContent = responded;
    unknownCount.textContent = unknown;
}

function addResult(port, status, details) {
    const row = document.createElement("tr");
    const portCell = document.createElement("td");
    const serviceCell = document.createElement("td");
    const statusCell = document.createElement("td");
    const detailsCell = document.createElement("td");
    const badge = document.createElement("span");

    portCell.textContent = port;
    serviceCell.textContent = serviceNames[port] || "Unknown";
    badge.className = "result-badge " +
        (status === "RESPONDED" ? "responded" : "unknown");
    badge.textContent = status;
    statusCell.appendChild(badge);
    detailsCell.textContent = details;

    row.append(portCell, serviceCell, statusCell, detailsCell);
    resultsBody.appendChild(row);
}

function resetResults() {
    resultsBody.replaceChildren();
    progressBar.style.width = "0%";
    updateStats(0, 0, 0);
}

async function probePort(host, port) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    try {
        await fetch(`https://${host}:${port}/`, {
            method: "GET",
            mode: "no-cors",
            cache: "no-store",
            signal: controller.signal
        });

        return {
            status: "RESPONDED",
            details: "HTTPS request completed (opaque response)"
        };
    } catch (error) {
        return {
            status: "UNKNOWN",
            details: error.name === "AbortError"
                ? "Timed out"
                : "No browser response"
        };
    } finally {
        clearTimeout(timeout);
    }
}

scanForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (scanning) return;

    const host = targetInput.value.trim();
    const ports = getSelectedPorts();

    if (!validateTarget(host)) {
        alert("Enter a valid hostname, such as example.com");
        return;
    }
    if (ports.length === 0) {
        alert("Please select at least one port.");
        return;
    }

    scanning = true;
    scanButton.disabled = true;
    scanButton.textContent = "Analyzing...";
    demoButton.disabled = true;
    resetResults();

    resultStatus.textContent = "RUNNING";
    resultNote.textContent = `Probing selected HTTPS endpoints on ${host}...`;
    updateStats(ports.length, 0, 0);

    let responded = 0;
    let unknown = 0;

    const results = await Promise.all(
        ports.map(async port => ({
            port,
            ...(await probePort(host, port))
        }))
    );

    results.forEach((result, index) => {
        addResult(result.port, result.status, result.details);

        if (result.status === "RESPONDED") responded++;
        else unknown++;

        progressBar.style.width = `${((index + 1) / ports.length) * 100}%`;
        updateStats(ports.length, responded, unknown);
    });

    resultStatus.textContent = "COMPLETED";
    resultNote.textContent =
        `Analysis completed for ${host}. A response indicates that the browser received an HTTPS response. UNKNOWN does not mean CLOSED.`;

    scanning = false;
    scanButton.disabled = false;
    scanButton.textContent = "⌕ Start Analysis";
    demoButton.disabled = false;
});

demoButton.addEventListener("click", () => {
    if (scanning) return;

    const demoResults = [
        { port: 443, status: "RESPONDED", details: "Sample HTTPS response" },
        { port: 8443, status: "UNKNOWN", details: "Sample inconclusive result" },
        { port: 8080, status: "UNKNOWN", details: "Sample inconclusive result" },
        { port: 3000, status: "RESPONDED", details: "Sample HTTPS response" },
        { port: 5001, status: "UNKNOWN", details: "Sample inconclusive result" }
    ];

    resetResults();
    resultStatus.textContent = "DEMO MODE";

    let responded = 0;
    let unknown = 0;

    demoResults.forEach(result => {
        addResult(result.port, result.status, result.details);
        if (result.status === "RESPONDED") responded++;
        else unknown++;
    });

    progressBar.style.width = "100%";
    updateStats(demoResults.length, responded, unknown);
    resultNote.textContent =
        "DEMONSTRATION ONLY: These are predefined sample results, not actual network measurements.";
});
