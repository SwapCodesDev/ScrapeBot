"use client";

import React, { useState, useEffect } from "react";
import { Plus, Trash2, Play, RotateCcw, Save, Edit, Check } from "lucide-react";

interface FieldDefinition {
  name: string;
  type: string;
  description: string;
}

interface Preset {
  id: string;
  label: string;
  url: string;
  fields: FieldDefinition[];
  isCustom?: boolean;
}

interface NewExtractionProps {
  onLaunch: (url: string, fields: FieldDefinition[], usePlaywright: boolean) => Promise<void>;
  isLaunching: boolean;
}

const DEFAULT_PRESETS: Preset[] = [];

export default function NewExtraction({ onLaunch, isLaunching }: NewExtractionProps) {
  // 1. Core Form States (start completely empty by default)
  const [url, setUrl] = useState("");
  const [usePlaywright, setUsePlaywright] = useState(true);
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [presetSelection, setPresetSelection] = useState("custom");

  // 2. Custom Presets States
  const [customPresets, setCustomPresets] = useState<Preset[]>([]);
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");

  // Load custom presets on mount
  useEffect(() => {
    const saved = localStorage.getItem("scrapebot_custom_presets");
    if (saved) {
      try {
        setCustomPresets(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse custom presets from localStorage: ", e);
      }
    }
  }, []);

  const savePresetsToStorage = (presetsList: Preset[]) => {
    localStorage.setItem("scrapebot_custom_presets", JSON.stringify(presetsList));
    setCustomPresets(presetsList);
  };

  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    setPresetSelection(selectedId);

    if (selectedId === "custom") {
      setUrl("");
      setFields([]);
      return;
    }

    // Search default and custom lists
    const preset =
      DEFAULT_PRESETS.find((p) => p.id === selectedId) ||
      customPresets.find((p) => p.id === selectedId);

    if (preset) {
      setUrl(preset.url);
      setFields([...preset.fields]);
    }
  };

  const handleAddField = () => {
    setFields([...fields, { name: "", type: "string", description: "" }]);
  };

  const handleRemoveField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const handleFieldChange = (index: number, key: keyof FieldDefinition, value: string) => {
    const newFields = [...fields];
    newFields[index][key] = value;
    setFields(newFields);
  };

  const handleReset = () => {
    setPresetSelection("custom");
    setUrl("");
    setFields([]);
    setUsePlaywright(true);
  };

  // Custom presets CRUD operations
  const handleSavePreset = () => {
    if (!newPresetName.trim()) {
      alert("Please enter a name for your custom preset.");
      return;
    }

    const newPreset: Preset = {
      id: "preset_" + Math.random().toString(36).substr(2, 9),
      label: newPresetName.trim(),
      url: url,
      fields: [...fields],
      isCustom: true
    };

    const updated = [...customPresets, newPreset];
    savePresetsToStorage(updated);
    setPresetSelection(newPreset.id);
    setIsSavingPreset(false);
    setNewPresetName("");
  };

  const handleUpdatePreset = () => {
    if (presetSelection === "custom" || presetSelection === "ecommerce_books") return;

    const updated = customPresets.map((p) => {
      if (p.id === presetSelection) {
        return {
          ...p,
          url: url,
          fields: [...fields]
        };
      }
      return p;
    });

    savePresetsToStorage(updated);
    alert("Custom preset updated successfully!");
  };

  const handleDeletePreset = () => {
    if (presetSelection === "custom" || presetSelection === "ecommerce_books") return;

    if (!confirm("Are you sure you want to delete this custom preset?")) {
      return;
    }

    const updated = customPresets.filter((p) => p.id !== presetSelection);
    savePresetsToStorage(updated);
    setPresetSelection("custom");
    setUrl("");
    setFields([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      alert("Please enter a target URL.");
      return;
    }
    if (fields.length === 0) {
      alert("Please add at least one field to the schema.");
      return;
    }

    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      if (!field.name.trim()) {
        alert(`Field Name in row ${i + 1} cannot be empty.`);
        return;
      }
      if (!/^[a-zA-Z0-9_]+$/.test(field.name)) {
        alert(
          `Field Name '${field.name}' is invalid. Use alphanumeric characters and underscores only.`
        );
        return;
      }
    }

    onLaunch(url, fields, usePlaywright);
  };

  const isCurrentPresetCustom = customPresets.some((p) => p.id === presetSelection);

  return (
    <div className="space-y-6 font-sans max-w-[900px] w-full mx-auto px-1">
      {/* Header */}
      <header className="border-b border-[#484848]/10 pb-4">
        <h1 className="text-xl font-bold tracking-tight text-[#e7e5e5] font-mono">
          New Extraction
        </h1>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Top Parameters Box */}
        <div className="bg-[#131313] p-5 border border-[#484848]/20 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono font-bold text-[#acabaa] uppercase tracking-wider">
                Preset Schema
              </label>
              <div className="flex gap-2">
                <select
                  value={presetSelection}
                  onChange={handlePresetChange}
                  className="flex-1 bg-[#0a0a0a] border border-[#484848]/30 hover:border-[#484848]/60 text-xs font-mono text-[#9ecaff] py-2 px-3 focus:outline-none focus:ring-1 focus:ring-[#9ecaff] rounded-none uppercase cursor-pointer"
                >
                  <option value="custom">Choose Preset</option>
                  {customPresets.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>

                {/* Preset Edit/Delete Controls */}
                {isCurrentPresetCustom && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleUpdatePreset}
                      className="bg-[#191a1a] hover:bg-[#252626] border border-[#484848]/30 hover:border-[#484848]/60 text-[#acabaa] hover:text-[#9ecaff] px-2.5 flex items-center justify-center transition-all rounded-none cursor-pointer"
                      title="Update selected preset with current values"
                    >
                      <Save className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleDeletePreset}
                      className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 px-2.5 flex items-center justify-center transition-all rounded-none cursor-pointer"
                      title="Delete selected preset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between md:justify-end md:gap-8 pt-4 md:pt-0">
              <div className="space-y-1">
                <span className="text-xs font-bold text-[#e7e5e5] uppercase font-mono block">
                  Dynamic Render (Playwright)
                </span>
                <span className="text-[9px] text-[#767575] font-mono uppercase block">
                  Required for Javascript sites
                </span>
              </div>
              <label className="inline-flex relative items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={usePlaywright}
                  onChange={(e) => setUsePlaywright(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-[#484848]/40 peer-focus:outline-none rounded-none peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#000] after:h-4 after:w-4 after:transition-all peer-checked:bg-[#9ecaff]"></div>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] font-mono font-bold text-[#acabaa] uppercase tracking-wider">
              Target URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              className="w-full bg-[#0a0a0a] border border-[#484848]/30 focus:border-[#9ecaff]/50 focus:ring-1 focus:ring-[#9ecaff]/25 text-[#9ecaff] font-mono text-xs py-2.5 px-4 placeholder-[#767575]/40 transition-all rounded-none"
              placeholder="https://example.com/items/details"
            />
          </div>
        </div>

        {/* Schema Fields Box */}
        <div className="bg-[#131313] p-5 border border-[#484848]/20 space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#e7e5e5] font-mono">
                Schema Fields
              </h2>
              {/* Preset creation trigger */}
              {!isSavingPreset ? (
                <button
                  type="button"
                  onClick={() => setIsSavingPreset(true)}
                  disabled={fields.length === 0}
                  className="text-[#acabaa] hover:text-[#9ecaff] disabled:text-[#767575] disabled:cursor-not-allowed text-[10px] font-mono uppercase font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  Save Draft as Preset
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-[#0a0a0a] border border-[#484848]/30 px-2 py-0.5 max-w-[250px]">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="Preset Name"
                    className="bg-transparent border-none text-[10px] font-mono text-[#9ecaff] focus:outline-none focus:ring-0 placeholder-[#767575] w-28 py-0.5"
                  />
                  <button
                    type="button"
                    onClick={handleSavePreset}
                    className="text-[#9ecaff] hover:text-white"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSavingPreset(false);
                      setNewPresetName("");
                    }}
                    className="text-rose-400 hover:text-white text-[9px] font-mono uppercase font-bold pl-1"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleAddField}
              className="text-[#9ecaff] hover:text-white text-xs font-mono font-bold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Field
            </button>
          </div>

          {fields.length > 0 && (
            <div className="hidden md:grid grid-cols-12 gap-3 px-4 text-[10px] font-mono font-semibold uppercase tracking-wider text-[#767575] border-b border-[#484848]/10 pb-1.5">
              <div className="col-span-4">Field Name</div>
              <div className="col-span-3">Type</div>
              <div className="col-span-4">Instructions (For Gemini Model)</div>
              <div className="col-span-1"></div>
            </div>
          )}

          <div className="space-y-3">
            {fields.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-[#484848]/20 text-[#767575] text-xs font-mono">
                No fields defined. Add a field or select a preset schema.
              </div>
            ) : (
              fields.map((field, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 md:p-1.5 bg-[#191a1a]/50 md:bg-transparent border border-[#484848]/20 md:border-none relative"
                >
                  {/* Field Name */}
                  <div className="col-span-12 md:col-span-4 space-y-1 md:space-y-0">
                    <span className="block md:hidden text-[9px] font-mono text-[#acabaa] uppercase">Field Name</span>
                    <input
                      type="text"
                      value={field.name}
                      onChange={(e) => handleFieldChange(index, "name", e.target.value)}
                      required
                      placeholder="e.g. product_title"
                      className="w-full bg-[#0a0a0a] border border-[#484848]/35 text-[#9ecaff] focus:border-[#9ecaff]/40 focus:ring-1 focus:ring-[#9ecaff]/10 text-xs font-mono py-1.5 px-3 rounded-none"
                    />
                  </div>

                  {/* Field Type */}
                  <div className="col-span-12 md:col-span-3 space-y-1 md:space-y-0">
                    <span className="block md:hidden text-[9px] font-mono text-[#acabaa] uppercase">Data Type</span>
                    <select
                      value={field.type}
                      onChange={(e) => handleFieldChange(index, "type", e.target.value)}
                      className="w-full bg-[#0a0a0a] border border-[#484848]/35 text-[#e7e5e5] focus:border-[#9ecaff]/40 focus:ring-1 focus:ring-[#9ecaff]/10 text-xs font-mono py-1.5 px-2 rounded-none uppercase cursor-pointer"
                    >
                      <option value="string">String</option>
                      <option value="number">Number</option>
                      <option value="boolean">Boolean</option>
                      <option value="array">Array (Strings)</option>
                    </select>
                  </div>

                  {/* Description */}
                  <div className="col-span-12 md:col-span-4 space-y-1 md:space-y-0">
                    <span className="block md:hidden text-[9px] font-mono text-[#acabaa] uppercase">Description</span>
                    <input
                      type="text"
                      value={field.description}
                      onChange={(e) => handleFieldChange(index, "description", e.target.value)}
                      required
                      placeholder="e.g. Price as a float number"
                      className="w-full bg-[#0a0a0a] border border-[#484848]/35 text-[#acabaa] focus:border-[#9ecaff]/40 focus:ring-1 focus:ring-[#9ecaff]/10 text-xs py-1.5 px-3 rounded-none"
                    />
                  </div>

                  {/* Delete Action */}
                  <div className="col-span-12 md:col-span-1 flex items-end justify-end md:justify-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveField(index)}
                      className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 hover:border-rose-500/50 flex items-center justify-center transition-all rounded-none w-full md:w-auto cursor-pointer"
                      title="Remove field"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="inline md:hidden ml-2 text-[10px] font-mono uppercase font-bold text-rose-400">Delete Field</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Actions Button Row */}
        <div className="flex gap-4">
          <button
            type="submit"
            disabled={isLaunching}
            className="flex-1 bg-[#9ecaff] hover:bg-[#82bdff] disabled:bg-[#9ecaff]/50 text-[#004272] disabled:text-[#004272]/50 font-bold text-xs py-3.5 tracking-wider uppercase transition-all flex items-center justify-center gap-2 rounded-none cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {isLaunching ? "Launching..." : "Launch Extraction"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="bg-[#191a1a] hover:bg-[#252626] text-[#acabaa] hover:text-[#e7e5e5] border border-[#484848]/30 hover:border-[#484848]/60 transition-all font-bold text-xs py-3.5 px-6 uppercase flex items-center justify-center gap-2 rounded-none cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </form>
    </div>
  );
}
