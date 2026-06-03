"use client";

import React, { useState } from "react";
import { Trash2, AlertTriangle, RefreshCw, Database, Search } from "lucide-react";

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

interface SettingsProps {
  jobs: Job[];
  onRefresh: () => void;
  apiBaseUrl: string;
}

export default function Settings({ jobs, onRefresh, apiBaseUrl }: SettingsProps) {
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const handleDeleteAll = async () => {
    if (
      !confirm(
        "Are you absolutely sure you want to clear your entire extraction history? This will delete all logged runs and extracted data. This action cannot be undone."
      )
    ) {
      return;
    }

    setIsDeletingAll(true);
    try {
      const res = await fetch(`${apiBaseUrl}/jobs`, {
        method: "DELETE"
      });
      if (res.ok) {
        alert("Extraction history successfully cleared.");
        onRefresh();
      } else {
        alert("Failed to clear history: " + (await res.text()));
      }
    } catch (err: any) {
      alert("Error clearing history: " + err.message);
    } finally {
      setIsDeletingAll(false);
    }
  };

  const handleDeleteIndividual = async (jobId: string) => {
    if (!confirm("Are you sure you want to delete this specific scrape run?")) {
      return;
    }

    setDeletingId(jobId);
    try {
      const res = await fetch(`${apiBaseUrl}/jobs/${jobId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        onRefresh();
      } else {
        alert("Failed to delete run: " + (await res.text()));
      }
    } catch (err: any) {
      alert("Error deleting run: " + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.toLowerCase();
    return (
      job.url.toLowerCase().includes(q) ||
      job.status.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 font-sans max-w-[900px] w-full mx-auto px-1">
      {/* Header */}
      <header className="border-b border-[#484848]/10 pb-4">
        <h1 className="text-xl font-bold tracking-tight text-[#e7e5e5] font-mono">
          Settings
        </h1>
      </header>

      {/* Global Actions Card */}
      <section className="bg-[#131313] p-5 border border-[#484848]/20 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#484848]/20 pb-3">
          <Database className="w-4 h-4 text-rose-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#e7e5e5] font-mono">
            Database Maintenance
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-rose-500/5 border border-rose-500/20 p-4">
          <div className="space-y-1">
            <span className="text-xs font-bold text-rose-400 uppercase font-mono flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Clear Historical History
            </span>
            <span className="text-[10px] text-[#acabaa] font-mono uppercase block">
              Deletes all records and extracted JSON outputs from the local database
            </span>
          </div>
          <button
            onClick={handleDeleteAll}
            disabled={isDeletingAll || jobs.length === 0}
            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border border-rose-500/20 hover:border-rose-500/50 py-2 px-4 text-xs font-mono font-bold uppercase shrink-0 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            Clear All History
          </button>
        </div>
      </section>

      {/* Individual Deletion Card */}
      <section className="bg-[#131313] p-5 border border-[#484848]/20 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#484848]/20 pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#e7e5e5] font-mono">
              Manage Runs
            </h2>
            <span className="text-[10px] bg-[#191a1a] text-[#acabaa] border border-[#484848]/30 px-2 py-0.5 font-mono">
              {filteredJobs.length} Matched
            </span>
          </div>

          {/* Search Input */}
          <div className="flex items-center bg-[#0a0a0a] px-3 py-1.5 border border-[#484848]/30 hover:border-[#484848]/60 focus-within:border-[#9ecaff]/40 transition-all w-full sm:w-72">
            <Search className="text-[#767575] w-3.5 h-3.5 mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none text-xs font-mono text-[#e7e5e5] focus:outline-none focus:ring-0 placeholder-[#767575] w-full"
              placeholder="Search by URL or status..."
            />
          </div>
        </div>

        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
          {filteredJobs.length === 0 ? (
            <div className="text-center py-8 text-[#767575] text-xs font-mono">
              {searchQuery ? "No matching runs found." : "No historical runs logged in the database."}
            </div>
          ) : (
            filteredJobs.map((job) => {
              const dateStr = new Date(job.created_at).toLocaleString();
              return (
                <div
                  key={job.id}
                  className="flex justify-between items-center p-3 bg-[#0a0a0a] border border-[#484848]/20 hover:border-[#484848]/45 transition-colors gap-4"
                >
                  <div className="truncate space-y-1">
                    <span className="text-xs text-[#9ecaff] font-mono underline underline-offset-4 decoration-[#9ecaff]/20 truncate block">
                      {job.url}
                    </span>
                    <span className="text-[9px] text-[#767575] font-mono block">
                      run: {dateStr} | status: {job.status.toLowerCase()}
                    </span>
                  </div>

                  <button
                    onClick={() => handleDeleteIndividual(job.id)}
                    disabled={deletingId === job.id}
                    className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 hover:border-rose-500/50 flex items-center justify-center transition-all disabled:opacity-50 cursor-pointer shrink-0"
                    title="Delete run"
                  >
                    {deletingId === job.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
