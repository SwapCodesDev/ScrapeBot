"use client";

import React, { useState, useEffect, useRef } from "react";
import { Download, Copy, Terminal, FileCode, Code, FileText } from "lucide-react";

interface Job {
  id: string;
  url: string;
  use_playwright: boolean;
  status: string;
  raw_html_size: number;
  cleaned_markdown_size: number;
  tokens_saved: number;
  created_at: string;
  completed_at?: string;
  logs?: string;
}

interface JobDetail extends Job {
  extracted_data_json?: any;
  error_message?: string;
  schema_json?: string;
  cleaned_markdown?: string;
}

interface ExplorerProps {
  jobs: Job[];
  selectedJobId: string | null;
  selectedJobDetail: JobDetail | null;
  onJobChange: (jobId: string) => void;
  apiBaseUrl: string;
  onRefresh?: () => void;
}

export default function Explorer({
  jobs,
  selectedJobId,
  selectedJobDetail,
  onJobChange,
  apiBaseUrl
}: ExplorerProps) {
  const [activeSubTab, setActiveSubTab] = useState<"data" | "logs" | "snippets" | "raw">("data");
  const [activeSnippetTab, setActiveSnippetTab] = useState<"curl" | "python">("curl");
  const logsConsoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logsConsoleRef.current) {
      logsConsoleRef.current.scrollTop = logsConsoleRef.current.scrollHeight;
    }
  }, [selectedJobDetail?.logs, activeSubTab]);

  const handleDownload = () => {
    if (!selectedJobDetail?.extracted_data_json) {
      alert("No extracted JSON data available to download.");
      return;
    }
    const text = JSON.stringify(selectedJobDetail.extracted_data_json, null, 2);
    const blob = new Blob([text], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `scrapebot_extract_${selectedJobDetail.id.substring(0, 8)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopy = (text: string, msg: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => alert(`${msg} copied to clipboard successfully!`))
      .catch((err) => console.error("Clipboard copy failed: ", err));
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "Completed";
      case "FAILED":
        return "Failed";
      case "PENDING":
        return "Pending";
      case "SCRAPING":
        return "Scraping";
      case "CLEANING":
        return "Cleaning";
      case "PARSING":
        return "Parsing";
      default:
        return status;
    }
  };

  const getStatusColorClass = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "FAILED":
        return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      default:
        return "text-[#9ecaff] bg-[#9ecaff]/10 border-[#9ecaff]/20 animate-pulse";
    }
  };

  const getSnippets = () => {
    if (!selectedJobDetail) return { curl: "", python: "" };
    const schemaFields = selectedJobDetail.schema_json
      ? JSON.parse(selectedJobDetail.schema_json)
      : [];

    const requestPayload = {
      url: selectedJobDetail.url,
      fields: schemaFields.map((f: any) => ({
        name: f.name,
        type: f.type,
        description: f.description
      })),
      use_playwright: selectedJobDetail.use_playwright
    };

    const jsonBody = JSON.stringify(requestPayload, null, 2);

    const curl = `curl -X POST "${apiBaseUrl}/jobs" \\\n` +
                 `  -H "Content-Type: application/json" \\\n` +
                 `  -d '${jsonBody.replace(/'/g, "'\\''")}'`;

    const python = `import requests\n\n` +
                   `url = "${apiBaseUrl}/jobs"\n` +
                   `payload = ${JSON.stringify(requestPayload, null, 4)
                     .replace(/true/g, "True")
                     .replace(/false/g, "False")}\n\n` +
                   `response = requests.post(url, json=payload)\n` +
                   `if response.status_code == 200:\n` +
                   `    job = response.json()\n` +
                   `    print(f"Scraper launched! Job ID: {job['id']}")\n` +
                   `    # Poll detailed results using: GET ${apiBaseUrl}/jobs/{job['id']}\n` +
                   `else:\n` +
                   `    print(f"Error: {response.text}")`;

    return { curl, python };
  };

  const snippets = getSnippets();

  const renderLogs = () => {
    if (!selectedJobDetail?.logs) {
      return (
        <div className="text-[#767575] font-mono text-xs">
          [00:00:00.000] Allocating background extraction thread...
        </div>
      );
    }

    const lines = selectedJobDetail.logs.trim().split("\n");
    const isRunning = ["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(
      selectedJobDetail.status
    );

    return (
      <div className="space-y-1 font-mono text-xs select-text">
        {lines.map((line, idx) => {
          let lineClass = "text-[#e7e5e5]";
          if (line.includes("ERROR") || line.includes("FAILED") || line.includes("CRITICAL")) {
            lineClass = "text-rose-400 font-bold bg-rose-500/10 px-1.5 py-0.5";
          } else if (line.includes("SUCCESS") || line.includes("COMPLETED")) {
            lineClass = "text-[#9ecaff] font-bold";
          } else if (line.includes("Token compression") || line.includes("Saved approximately")) {
            lineClass = "text-[#9ecaff] opacity-90";
          }

          const matches = line.match(/^\[(.*?)\] (.*)$/);
          if (matches) {
            return (
              <div key={idx} className="flex items-start gap-4">
                <span className="text-[#767575] whitespace-nowrap select-none font-mono">
                  [{matches[1]}]
                </span>
                <span className={`${lineClass} font-mono flex-1`}>{matches[2]}</span>
              </div>
            );
          }

          return (
            <div key={idx} className="text-[#e7e5e5]">
              {line}
            </div>
          );
        })}
        {isRunning && (
          <div className="flex gap-4 items-center">
            <span className="text-[#767575] font-mono">
              [{new Date().toTimeString().split(" ")[0]}]
            </span>
            <div className="terminal-cursor"></div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col font-sans overflow-hidden px-1">
      {/* Top Header Control Area */}
      <div className="h-16 flex items-center justify-between px-6 bg-[#131313] border-b border-[#484848]/20 shrink-0">
        <div className="flex items-center gap-4 truncate">
          <div className="flex items-center gap-2 text-xs font-mono truncate">
            <span className="font-semibold text-[#767575] uppercase shrink-0">Target URL:</span>
            <select
              value={selectedJobId || ""}
              onChange={(e) => onJobChange(e.target.value)}
              className="bg-[#0a0a0a] border border-[#484848]/35 text-xs font-mono text-[#9ecaff] py-1 pl-2 pr-8 focus:outline-none focus:ring-1 focus:ring-[#9ecaff] rounded-none uppercase cursor-pointer max-w-sm sm:max-w-md md:max-w-lg lg:max-w-xl truncate"
            >
              {jobs.length === 0 ? (
                <option value="">No Active Scrapes</option>
              ) : (
                jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.url}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {selectedJobDetail && (
          <div className="flex items-center gap-4 shrink-0">
            <span
              className={`px-2 py-0.5 text-[9px] font-bold border uppercase font-mono tracking-wider ${getStatusColorClass(
                selectedJobDetail.status
              )}`}
            >
              {getStatusLabel(selectedJobDetail.status)}
            </span>
          </div>
        )}
      </div>

      {/* Main Content Workspace Split */}
      {selectedJobDetail ? (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#0a0a0a]">
          {/* Sub Navigation Tabs */}
          <div className="flex border-b border-[#484848]/20 bg-[#131313] px-6 text-xs uppercase font-mono tracking-wide shrink-0">
            <button
              onClick={() => setActiveSubTab("data")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-semibold transition-all ${
                activeSubTab === "data"
                  ? "border-[#9ecaff] text-[#9ecaff]"
                  : "border-transparent text-[#acabaa] hover:text-[#e7e5e5]"
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              Extracted JSON
            </button>
            <button
              onClick={() => setActiveSubTab("raw")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-semibold transition-all ${
                activeSubTab === "raw"
                  ? "border-[#9ecaff] text-[#9ecaff]"
                  : "border-transparent text-[#acabaa] hover:text-[#e7e5e5]"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Raw Data
            </button>
            <button
              onClick={() => setActiveSubTab("logs")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-semibold transition-all ${
                activeSubTab === "logs"
                  ? "border-[#9ecaff] text-[#9ecaff]"
                  : "border-transparent text-[#acabaa] hover:text-[#e7e5e5]"
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Console Logs
            </button>
            <button
              onClick={() => setActiveSubTab("snippets")}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-semibold transition-all ${
                activeSubTab === "snippets"
                  ? "border-[#9ecaff] text-[#9ecaff]"
                  : "border-transparent text-[#acabaa] hover:text-[#e7e5e5]"
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              API Script
            </button>
          </div>

          {/* Sub Tab Panes Area */}
          <div className="flex-1 overflow-auto p-6">
            {/* 1. DATA TAB */}
            {activeSubTab === "data" && (
              <div className="h-full flex flex-col border border-[#484848]/25 bg-[#000]">
                <header className="flex justify-between items-center px-4 py-3 bg-[#131313] border-b border-[#484848]/20 text-[10px] uppercase font-mono tracking-wider font-bold text-[#acabaa] shrink-0">
                  <div className="flex items-center gap-4">
                    <span>Extraction Output</span>
                    {/* Inline Compression Metrics Block */}
                    {selectedJobDetail.status === "COMPLETED" && (
                      <span className="text-[#767575] font-normal border-l border-[#484848]/30 pl-4 lowercase">
                        html: {(selectedJobDetail.raw_html_size / 1024).toFixed(1)}kb → 
                        markdown: {(selectedJobDetail.cleaned_markdown_size / 1024).toFixed(1)}kb 
                        ({((1 - selectedJobDetail.cleaned_markdown_size / Math.max(1, selectedJobDetail.raw_html_size)) * 100).toFixed(0)}% reduction | saved ~{selectedJobDetail.tokens_saved.toLocaleString()} tokens)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleDownload}
                      className="flex items-center gap-1.5 hover:text-[#9ecaff] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                    <div className="w-px h-3 bg-[#484848]/30"></div>
                    <button
                      onClick={() =>
                        handleCopy(
                          JSON.stringify(selectedJobDetail.extracted_data_json, null, 4),
                          "Structured JSON"
                        )
                      }
                      className="flex items-center gap-1.5 hover:text-[#9ecaff] transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                  </div>
                </header>
                <div className="flex-1 p-4 overflow-auto font-mono text-xs leading-relaxed select-text">
                  {selectedJobDetail.status === "FAILED" ? (
                    <div className="text-rose-400 font-bold bg-rose-500/10 p-4 border border-rose-500/20">
                      Failure details:
                      <br />
                      Reason: {selectedJobDetail.error_message || "API Connection Exception"}
                    </div>
                  ) : selectedJobDetail.extracted_data_json ? (
                    <pre className="text-emerald-400">
                      <code>{JSON.stringify(selectedJobDetail.extracted_data_json, null, 4)}</code>
                    </pre>
                  ) : ["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(
                      selectedJobDetail.status
                    ) ? (
                    <div className="text-[#d8d3f4] animate-pulse space-y-2 p-2">
                      <div>Scraper thread running background browser crawler...</div>
                      <div>Awaiting DOM compression telemetry outputs...</div>
                      <div>Invoking Gemini 2.5 Flash strict structural schema validation...</div>
                    </div>
                  ) : (
                    <div className="text-[#767575] italic p-2">
                      No structured data payload returned for this extraction run.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. RAW DATA TAB */}
            {activeSubTab === "raw" && (
              <div className="h-full flex flex-col border border-[#484848]/25 bg-[#000]">
                <header className="flex justify-between items-center px-4 py-3 bg-[#131313] border-b border-[#484848]/20 text-[10px] uppercase font-mono tracking-wider font-bold text-[#acabaa] shrink-0">
                  <span>Processed Page Content (Markdown)</span>
                  <button
                    onClick={() => handleCopy(selectedJobDetail.cleaned_markdown || "", "Raw Markdown")}
                    className="flex items-center gap-1.5 hover:text-[#9ecaff] transition-colors cursor-pointer text-[10px]"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Raw
                  </button>
                </header>
                <div className="flex-1 p-4 overflow-auto font-mono text-xs leading-relaxed select-text text-[#acabaa] whitespace-pre-wrap">
                  {selectedJobDetail.cleaned_markdown ? (
                    selectedJobDetail.cleaned_markdown
                  ) : ["PENDING", "SCRAPING", "CLEANING"].includes(selectedJobDetail.status) ? (
                    <div className="text-[#d8d3f4] animate-pulse">
                      Parsing HTML content and compressing DOM tree into semantic Markdown...
                    </div>
                  ) : (
                    <div className="text-[#767575] italic">
                      No processed Markdown content available for this run.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. LOGS TAB */}
            {activeSubTab === "logs" && (
              <div className="h-full flex flex-col border border-[#484848]/25 bg-[#000]">
                <header className="flex justify-between items-center px-4 py-3 bg-[#131313] border-b border-[#484848]/20 text-[10px] uppercase font-mono tracking-wider font-bold text-[#acabaa] shrink-0">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-[#9ecaff]" />
                    <span>Realtime Logs</span>
                  </div>
                  <button
                    onClick={() => handleCopy(selectedJobDetail.logs || "", "Logs")}
                    className="flex items-center gap-1.5 hover:text-[#9ecaff] transition-colors cursor-pointer text-[10px]"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Logs
                  </button>
                </header>
                <div
                  ref={logsConsoleRef}
                  className="flex-grow p-4 overflow-auto bg-[#000] scroll-smooth"
                >
                  {renderLogs()}
                </div>
              </div>
            )}

            {/* 4. SNIPPETS TAB */}
            {activeSubTab === "snippets" && (
              <div className="h-full flex flex-col space-y-4">
                <div className="flex-1 flex flex-col border border-[#484848]/25 bg-[#000]">
                  <header className="flex justify-between items-center bg-[#131313] border-b border-[#484848]/20 shrink-0">
                    <div className="flex text-[10px] uppercase tracking-wider font-mono font-bold">
                      <button
                        onClick={() => setActiveSnippetTab("curl")}
                        className={`py-3 px-6 border-r border-[#484848]/20 transition-all ${
                          activeSnippetTab === "curl"
                            ? "bg-[#000] text-[#9ecaff] border-t-2 border-t-[#9ecaff]"
                            : "text-[#acabaa] hover:text-[#e7e5e5]"
                        }`}
                      >
                        cURL Request
                      </button>
                      <button
                        onClick={() => setActiveSnippetTab("python")}
                        className={`py-3 px-6 border-r border-[#484848]/20 transition-all ${
                          activeSnippetTab === "python"
                            ? "bg-[#000] text-[#9ecaff] border-t-2 border-t-[#9ecaff]"
                            : "text-[#acabaa] hover:text-[#e7e5e5]"
                        }`}
                      >
                        Python Script
                      </button>
                    </div>
                    <button
                      onClick={() =>
                        handleCopy(
                          activeSnippetTab === "curl" ? snippets.curl : snippets.python,
                          activeSnippetTab === "curl" ? "cURL payload" : "Python script"
                        )
                      }
                      className="flex items-center gap-1 text-[10px] text-[#acabaa] hover:text-[#9ecaff] transition-all px-4 font-mono uppercase tracking-wider cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Code
                    </button>
                  </header>
                  <div className="flex-grow p-5 overflow-auto font-mono text-[11px] text-[#9ecaff] select-all leading-relaxed whitespace-pre">
                    {activeSnippetTab === "curl" ? snippets.curl : snippets.python}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-grow flex items-center justify-center bg-[#0a0a0a] text-[#767575] text-xs font-mono">
          No extraction job selected. Navigate to Overview and select a run to view details.
        </div>
      )}
    </div>
  );
}
