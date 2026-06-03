"use client";

import React, { useState } from "react";
import { CheckCircle2, Zap, Database, ArrowRight, Search, RefreshCw } from "lucide-react";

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

interface Stats {
  total_jobs: number;
  success_rate: number;
  average_latency_ms: number;
  total_tokens_saved: number;
}

interface OverviewProps {
  jobs: Job[];
  stats: Stats;
  onViewJob: (jobId: string) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export default function Overview({ jobs, stats, onViewJob, onRefresh, isLoading }: OverviewProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredJobs = jobs.filter((job) => {
    const q = searchQuery.toLowerCase();
    return (
      job.url.toLowerCase().includes(q) ||
      job.status.toLowerCase().includes(q)
    );
  });

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
      case "FAILED":
        return "bg-rose-500/10 text-rose-400 border border-rose-500/20";
      default:
        return "bg-[#9ecaff]/10 text-[#9ecaff] border border-[#9ecaff]/20 animate-pulse";
    }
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

  return (
    <div className="space-y-8 font-sans max-w-[1200px] w-full mx-auto px-1">
      {/* Title Header */}
      <header className="flex justify-between items-center border-b border-[#484848]/10 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#e7e5e5] font-mono">
            Dashboard
          </h1>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 bg-[#191a1a] hover:bg-[#252626] text-[#acabaa] hover:text-[#e7e5e5] border border-[#484848]/20 hover:border-[#484848]/50 px-3 py-1.5 text-xs font-mono transition-all disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {/* Grid: Telemetry Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Success Rate */}
        <div className="bg-[#131313] p-5 border border-[#484848]/20 flex flex-col justify-between relative overflow-hidden group hover:border-[#9ecaff]/40 transition-colors">
          <div className="absolute top-0 left-0 w-1 h-full bg-[#9ecaff]"></div>
          <div className="flex justify-between items-start mb-3">
            <span className="text-[10px] font-bold text-[#acabaa] tracking-wider uppercase font-mono">
              Success Rate
            </span>
            <CheckCircle2 className="text-[#9ecaff] w-4.5 h-4.5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-[#e7e5e5] font-mono leading-none mb-1">
              {stats.success_rate.toFixed(1)} <span className="text-xs font-normal text-[#acabaa]">%</span>
            </div>
            <div className="text-[9px] text-[#767575] uppercase font-mono">
              Validated Schema Extractions
            </div>
          </div>
        </div>

        {/* Avg Latency */}
        <div className="bg-[#131313] p-5 border border-[#484848]/20 flex flex-col justify-between relative overflow-hidden group hover:border-[#d8d3f4]/40 transition-colors">
          <div className="absolute top-0 left-0 w-1 h-full bg-[#d8d3f4]"></div>
          <div className="flex justify-between items-start mb-3">
            <span className="text-[10px] font-bold text-[#acabaa] tracking-wider uppercase font-mono">
              Average Latency
            </span>
            <Zap className="text-[#d8d3f4] w-4.5 h-4.5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-[#e7e5e5] font-mono leading-none mb-1">
              {(stats.average_latency_ms / 1000).toFixed(1)}{" "}
              <span className="text-xs font-normal text-[#acabaa]">s</span>
            </div>
            <div className="text-[9px] text-[#767575] uppercase font-mono">
              Average time per extraction
            </div>
          </div>
        </div>

        {/* Total Runs */}
        <div className="bg-[#131313] p-5 border border-[#484848]/20 flex flex-col justify-between relative overflow-hidden group hover:border-[#8ba1ac]/40 transition-colors">
          <div className="absolute top-0 left-0 w-1 h-full bg-[#8ba1ac]"></div>
          <div className="flex justify-between items-start mb-3">
            <span className="text-[10px] font-bold text-[#acabaa] tracking-wider uppercase font-mono">
              Scrape Runs
            </span>
            <Database className="text-[#8ba1ac] w-4.5 h-4.5" />
          </div>
          <div>
            <div className="text-2xl font-bold text-[#e7e5e5] font-mono leading-none mb-1">
              {stats.total_jobs}{" "}
              <span className="text-xs font-normal text-[#acabaa]">Runs</span>
            </div>
            <div className="text-[9px] text-[#767575] uppercase font-mono">
              Total historical jobs
            </div>
          </div>
        </div>
      </div>

      {/* Main Jobs Database Card */}
      <div className="bg-[#131313] border border-[#484848]/20 p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-2">
            <span className="w-1 h-3.5 bg-[#9ecaff]"></span>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#e7e5e5] font-mono">
              Extraction History
            </h2>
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

        {/* Database Table */}
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="text-[10px] text-[#767575] border-b border-[#484848]/20 font-mono uppercase tracking-wider">
                <th className="px-4 py-2.5 font-semibold">Target URL</th>
                <th className="px-4 py-2.5 font-semibold w-28">Render</th>
                <th className="px-4 py-2.5 font-semibold w-36">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold w-24 text-center">Status</th>
                <th className="px-4 py-2.5 font-semibold w-20 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#484848]/10 text-xs font-mono text-[#e7e5e5]">
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-[#767575] font-mono">
                    {searchQuery ? "No runs found matching query." : "No runs logged yet."}
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job) => {
                  const dateStr = new Date(job.created_at).toLocaleString();
                  return (
                    <tr
                      key={job.id}
                      onClick={() => onViewJob(job.id)}
                      className="hover:bg-[#191a1a]/50 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3 text-[#9ecaff] underline underline-offset-4 decoration-[#9ecaff]/20 truncate max-w-md">
                        {job.url}
                      </td>
                      <td className="px-4 py-3 text-[#acabaa] text-[10px]">
                        {job.use_playwright ? "Playwright" : "Static HTTP"}
                      </td>
                      <td className="px-4 py-3 text-[#767575] text-[11px] whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider font-sans whitespace-nowrap ${getStatusStyle(
                            job.status
                          )}`}
                        >
                          {getStatusLabel(job.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewJob(job.id);
                          }}
                          className="text-[#9ecaff] hover:text-white font-bold inline-flex items-center gap-1 text-[10px] tracking-wide ml-auto group-hover:translate-x-0.5 transition-transform"
                        >
                          View <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
