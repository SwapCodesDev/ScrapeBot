"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Overview from "@/components/Overview";
import NewExtraction from "@/components/NewExtraction";
import Explorer from "@/components/Explorer";
import Settings from "@/components/Settings";

const API_BASE_URL = "http://127.0.0.1:8000/api";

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

export default function Home() {
  const [activeTab, setActiveTab] = useState("overview");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedJobDetail, setSelectedJobDetail] = useState<any | null>(null);
  const [stats, setStats] = useState<Stats>({
    total_jobs: 0,
    success_rate: 0.0,
    average_latency_ms: 0.0,
    total_tokens_saved: 0
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  // Fetch summary stats and jobs
  const fetchSummaryData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Stats
      const statsRes = await fetch(`${API_BASE_URL}/stats`);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // 2. Fetch Jobs list
      const jobsRes = await fetch(`${API_BASE_URL}/jobs`);
      if (jobsRes.ok) {
        const jobsData = await jobsRes.json();
        setJobs(jobsData);
      }
    } catch (err) {
      console.error("Error fetching summary data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch detailed info for a single job
  const fetchJobDetail = async (jobId: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/jobs/${jobId}`);
      if (res.ok) {
        const detail = await res.json();
        if (detail && detail.extracted_data !== undefined) {
          detail.extracted_data_json = detail.extracted_data;
        }
        setSelectedJobDetail(detail);
      }
    } catch (err) {
      console.error(`Error fetching detail for job ${jobId}:`, err);
    }
  };

  // Initial load
  useEffect(() => {
    fetchSummaryData();
    const interval = setInterval(fetchSummaryData, 8000);
    return () => clearInterval(interval);
  }, []);

  // Auto select first job on initial load if none selected
  useEffect(() => {
    if (jobs.length > 0 && !selectedJobId) {
      setSelectedJobId(jobs[0].id);
    }
  }, [jobs, selectedJobId]);

  // Poll job detail if selected job is running
  useEffect(() => {
    if (!selectedJobId) {
      setSelectedJobDetail(null);
      return;
    }

    fetchJobDetail(selectedJobId);

    // Dynamic polling based on status
    const currentJob = jobs.find((j) => j.id === selectedJobId);
    const isRunning =
      currentJob &&
      ["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(currentJob.status);

    const pollInterval = isRunning ? 1500 : 5000;
    const interval = setInterval(() => fetchJobDetail(selectedJobId), pollInterval);

    return () => clearInterval(interval);
  }, [selectedJobId, jobs]);

  // Handle launch new scrape
  const handleLaunch = async (url: string, fields: any[], usePlaywright: boolean) => {
    setIsLaunching(true);
    try {
      const payload = {
        url,
        fields,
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

      // Refresh list, set selections and switch tabs
      await fetchSummaryData();
      setSelectedJobId(newJob.id);
      setActiveTab("explorer");
    } catch (err: any) {
      alert("Failed to initiate scraper extraction: " + err.message);
    } finally {
      setIsLaunching(false);
    }
  };

  const onViewJobInExplorer = (jobId: string) => {
    setSelectedJobId(jobId);
    setActiveTab("explorer");
  };

  const getSystemStatus = () => {
    if (jobs.length === 0) return "Idle";
    const activeJobs = jobs.filter((j) =>
      ["PENDING", "SCRAPING", "CLEANING", "PARSING"].includes(j.status)
    );
    if (activeJobs.length > 0) return `Processing ${activeJobs.length} Jobs`;
    return "Operational";
  };

  const renderContent = () => {
    switch (activeTab) {
      case "overview":
        return (
          <Overview
            jobs={jobs}
            stats={stats}
            onViewJob={onViewJobInExplorer}
            onRefresh={fetchSummaryData}
            isLoading={isLoading}
          />
        );
      case "new-extraction":
        return <NewExtraction onLaunch={handleLaunch} isLaunching={isLaunching} />;
      case "explorer":
        return (
          <Explorer
            jobs={jobs}
            selectedJobId={selectedJobId}
            selectedJobDetail={selectedJobDetail}
            onJobChange={setSelectedJobId}
            apiBaseUrl={API_BASE_URL}
            onRefresh={fetchSummaryData}
          />
        );
      case "settings":
        return (
          <Settings
            jobs={jobs}
            onRefresh={fetchSummaryData}
            apiBaseUrl={API_BASE_URL}
          />
        );
      default:
        return (
          <div className="flex items-center justify-center h-full text-xs font-mono text-[#767575]">
            Content workspace error
          </div>
        );
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0e0e0e] text-[#e7e5e5] overflow-x-hidden font-sans">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        systemStatus={getSystemStatus()}
      />
      <main className="flex-1 min-w-0 bg-[#0e0e0e] py-6 px-8 overflow-y-auto">
        {renderContent()}
      </main>
    </div>
  );
}
