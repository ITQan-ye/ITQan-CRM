import React, { useState, useEffect, useRef } from "react";

export default function SearchableSelect({ options, value, onChange, placeholder, required = false, clearAfterSelect = false }) {
  const [search, setSearch] = useState(value || "");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef(null);
  const optionsRef = useRef([]);

  useEffect(() => {
    setSearch(value || "");
  }, [value]);

  const filtered = options.filter(opt => 
    opt && opt.toLowerCase().includes(search.toLowerCase())
  );

  // Reset highlightedIndex when search terms change
  useEffect(() => {
    setHighlightedIndex(0);
  }, [search]);

  const selectOption = (opt) => {
    if (clearAfterSelect) {
      setSearch("");
    } else {
      setSearch(opt);
    }
    onChange(opt);
    setIsOpen(false);
  };

  // Handle keyboard events (ArrowDown, ArrowUp, Enter, Escape)
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        setIsOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex(prev => {
        const next = prev + 1 >= filtered.length ? 0 : prev + 1;
        optionsRef.current[next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex(prev => {
        const next = prev - 1 < 0 ? filtered.length - 1 : prev - 1;
        optionsRef.current[next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[highlightedIndex]) {
        selectOption(filtered[highlightedIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <input
        type="text"
        required={required}
        placeholder={placeholder}
        value={search}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          setSearch(e.target.value);
          if (!clearAfterSelect) {
            onChange(e.target.value);
          }
        }}
        className="w-full bg-slate-50 border-[1px] border-slate-300 rounded-none py-1.5 px-3 focus:outline-none focus:bg-white text-slate-800 text-xs"
      />
      {isOpen && filtered.length > 0 && (
        <div className="absolute z-50 w-full bg-white border-[1px] border-slate-200 mt-1 max-h-48 overflow-y-auto shadow-lg text-right">
          {filtered.map((opt, i) => (
            <div
              key={i}
              ref={el => optionsRef.current[i] = el}
              onMouseDown={() => selectOption(opt)}
              onMouseEnter={() => setHighlightedIndex(i)}
              className={`p-2 cursor-pointer text-slate-800 text-xs font-bold border-b-[1px] border-slate-100 last:border-0 transition-colors ${
                highlightedIndex === i ? "bg-slate-100 text-corporate-blue" : ""
              }`}
            >
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
