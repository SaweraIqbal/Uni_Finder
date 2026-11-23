import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import heroVideo from "../assets/video1-web.mp4";
import SearchBar from "../components/shared/SearchBar";
import PublicHostelsSection from "../components/hostel/PublicHostelsSection";
import { API } from "../api/client";
import { getProgramHierarchy } from "../api/university";

const RIPHAH_CAMPUS_IMAGES = [
  {
    match: /\bi\s*14\b|hajj complex/,
    image: "https://riphah.edu.pk/islamabad/i14/images/visual-01.jpg",
  },
  {
    match: /al mizan|almizan|rawalpindi|peshawar road/,
    image: "https://riphah.edu.pk/islamabad/al-mizan/images/visual-01.jpg",
  },
  {
    match: /\bg\s*7\b|7th avenue/,
    image: "https://riphah.edu.pk/islamabad/g7/images/visual-01.jpg",
  },
  {
    match: /gulberg green/,
    image: "https://riphah.edu.pk/islamabad/gulberg-green/images/visual-01.jpg",
  },
  {
    match: /raiwind/,
    image: "https://riphah.edu.pk/lahore/raiwind/images/visual-01.jpg",
  },
  {
    match: /gulberg/,
    image: "https://riphah.edu.pk/lahore/gulberg/images/visual-01.jpg",
  },
  {
    match: /\bqie\b|quaid e azam industrial/,
    image: "https://riphah.edu.pk/lahore/qie/images/visual-01.jpg",
  },
  {
    match: /malakand|kanju|swat/,
    image: "https://riphah.edu.pk/malakand/images/visual-01.jpg",
  },
  {
    match: /faisalabad|satiana/,
    image:
      "https://riphahfsd.edu.pk/wp-content/uploads/2025/08/RIUF-Hero-Section-Image-V1.1.png",
  },
  {
    match: /sahiwal|multan bypass/,
    image:
      "https://riphahsahiwal.edu.pk/wp-content/uploads/2026/10/Neoclassical-Red-Brick-Building-and-Gardens-1.png",
  },
  {
    match: /peshawar|warsak/,
    image: "https://riphahpsh.edu.pk/assets/images/slider/hero-slide-1.webp",
  },
  {
    match: /gujranwala|gondalwala/,
    image: "https://riphahgrw.edu.pk/assets/img/about/about-thumb2-1.jpg",
  },
  {
    match: /\bislamabad\b/,
    image: "https://riphah.edu.pk/islamabad/i14/images/visual-01.jpg",
  },
  {
    match: /\blahore\b/,
    image: "https://riphah.edu.pk/lahore/raiwind/images/visual-01.jpg",
  },
];

function getRiphahCampusImage(campus) {
  const campusName = `${campus.name || campus.campusName || ""} ${campus.city || ""}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  return RIPHAH_CAMPUS_IMAGES.find(({ match }) => match.test(campusName))?.image || null;
}

// normalizeLiveCampus
// Maps a raw API campus row -> the shape CampusCard and all filters expect.
// The listing endpoint now returns a `programs` array of objects:
//   { name, level, degree_type, fee_numeric, shift_label }
function normalizeLiveCampus(c) {
  const rawType = (c.campus_type || "").trim();
  const isMain =
    c.is_main === 1 || c.is_main === true ||
    rawType.toLowerCase() === "main" ||
    rawType.toLowerCase() === "main campus";

  const normaliseCampusType = (t) => {
    const lower = t.toLowerCase();
    if (lower.includes("main"))     return "Main Campus";
    if (lower.includes("sub"))      return "Sub Campus";
    if (lower.includes("regional")) return "Regional Campus";
    if (lower.includes("city"))     return "City Campus";
    return t || "City Campus";
  };

  const universityName = c.university_name || c.universityName || "";
  const riphahImage = universityName.toLowerCase().includes("riphah")
    ? getRiphahCampusImage(c)
    : null;
  let coverImg = c.cover_image || riphahImage || c.university_banner || null;
  if (coverImg && !/^https?:\/\//i.test(coverImg)) {
    coverImg = `${API}${coverImg}`;
  }

  let admissionStatus = "unknown";
  if (c.admission_status_override) {
    admissionStatus = c.admission_status_override;
  } else if (c.admission_open && c.admission_close) {
    const now   = new Date();
    const open  = new Date(c.admission_open);
    const close = new Date(c.admission_close);
    if (now >= open && now <= close) {
      const daysLeft = (close - now) / (1000 * 60 * 60 * 24);
      admissionStatus = daysLeft <= 14 ? "closing_soon" : "open";
    } else if (now > close) {
      admissionStatus = "closed";
    } else {
      admissionStatus = "open";
    }
  }

  // API returns [{name, level, degree_type, fee_numeric}] or plain strings.
  const rawPrograms = Array.isArray(c.programs) ? c.programs : [];
  const programObjects = rawPrograms.map((p) =>
    typeof p === "string"
      ? { name: p, level: "", degree_type: "", fee_numeric: 0 }
      : { name: p.name || "", level: p.level || "", degree_type: p.degree_type || "", fee_numeric: p.fee_numeric || 0 }
  );
  // Plain name array for hero search text matching
  const programNames = programObjects.map((p) => p.name).filter(Boolean);

  const feeMin = Number(c.fee_min) || 0;
  const feeMax = Number(c.fee_max) || feeMin;

  let shifts = [];
  if (Array.isArray(c.shifts) && c.shifts.length) {
    shifts = c.shifts;
  } else {
    if (c.shift_morning) shifts.push("Morning");
    if (c.shift_evening) shifts.push("Evening");
    if (c.shift_weekend) shifts.push("Weekend");
  }

  const universityType = c.sector || c.university_type || c.universityType || "";

  return {
    ...c,
    id:               c.id,
    campusName:       c.name           || c.campusName    || "Campus",
    universityName:   c.university_name || c.universityName || "",
    universityId:     c.university_id   || c.universityId   || "",
    city:             c.city            || "",
    province:         c.province        || "",
    area:             c.area            || "",
    coverImage:       coverImg,
    cover_image:      coverImg,
    universityType,
    campusCategory:   isMain ? "Main Campus" : normaliseCampusType(rawType),
    admissionStatus,
    genderType:       c.gender_policy   || c.genderType   || "",
    programObjects,   // [{name, level, degree_type, fee_numeric}] -- used by level/program filters
    programs:         programNames,    // plain strings -- used by hero search text match
    feePerSemester:   feeMin,
    fee_min:          feeMin,
    fee_max:          feeMax,
    hostelAvailable:  !!c.hostel_available,
    scholarshipAvailable: !!(c.scholarship_available || c.scholarships_available),
    shifts,
    entryTests:       Array.isArray(c.entry_tests) ? c.entry_tests : [],
    minMarksRequired: c.min_marks || c.minMarksRequired || 40,
    students:         c.students  || null,
    is_main:          isMain,
  };
}

// programMatchesLevel
// Maps a sidebar Level button label to a DB programs.level / degree_type value.
function programMatchesLevel(prog, lvl) {
  const dbLevel    = (prog.level        || "").toLowerCase().trim();
  const degreeType = (prog.degree_type  || "").toLowerCase().trim();
  const name       = (prog.name         || "").toLowerCase().trim();

  if (lvl === "Undergraduate") {
    if (["undergraduate", "ug"].includes(dbLevel)) return true;
    const ugDegrees = ["bs", "bba", "be", "b.sc", "bsc", "llb", "pharm-d", "pharmd", "dpt", "mbbs", "bds", "dvm", "b.arch", "bscn", "bsn"];
    if (ugDegrees.includes(degreeType)) return true;
    if (ugDegrees.some(d => name.startsWith(d + " "))) return true;
    if (name.includes("bachelor")) return true;
    return false;
  }
  if (lvl === "MS / MPhil") {
    if (["ms", "mphil", "ms_mphil"].includes(dbLevel)) return true;
    const msDegrees = ["ms", "mphil", "mba", "m.sc", "msc", "llm", "mph", "m.ed", "m.arch"];
    if (msDegrees.includes(degreeType)) return true;
    if (msDegrees.some(d => name.startsWith(d + " "))) return true;
    if (name.includes("master") || name === "mba") return true;
    return false;
  }
  if (lvl === "PhD") {
    if (dbLevel === "phd") return true;
    if (degreeType === "phd") return true;
    if (name.startsWith("phd ") || name === "phd" || name.includes("doctor of philosophy")) return true;
    return false;
  }
  if (lvl === "Associate Degree") {
    if (dbLevel.includes("associate")) return true;
    if (name.includes("associate degree")) return true;
    return false;
  }
  if (lvl === "Diploma") {
    if (dbLevel.includes("diploma")) return true;
    if (name.includes("diploma")) return true;
    return false;
  }
  return false;
}

// programMatchesToolbarLabel
// Fuzzy-matches a DB program object against a canonical backend program label.
// DB stores: { name:"Computer Science", degree_type:"BS", level:"Undergraduate" }
// Label:     "BS Computer Science (BSCS)"
function programSelectionKey(selection) {
  if (typeof selection === "string") return selection.toLowerCase();
  return [
    selection.category || selection.level || "",
    selection.degree_type || "",
    selection.label || "",
  ].join("|").toLowerCase();
}

function programCategory(program) {
  const degreeType = (program.degree_type || "").trim().toLowerCase();
  const name = (program.name || "").trim().toLowerCase();
  if (["adp", "ad", "associate degree"].includes(degreeType) || /^adp(?:\s|$)/.test(name)) {
    return "adp";
  }
  return (program.level || "Other").trim().toLowerCase();
}

function programMatchesToolbarLabel(prog, selection) {
  const dbName     = (prog.name        || "").toLowerCase();
  const degType    = (prog.degree_type || "").toLowerCase();
  const dbLevel    = (prog.level       || "").toLowerCase();
  const selectedProgram = typeof selection === "string"
    ? { label: selection }
    : selection;
  const selectedDegreeType = (selectedProgram.degree_type || "").toLowerCase();
  const selectedCategory = (selectedProgram.category || selectedProgram.level || "").toLowerCase();
  if (selectedDegreeType && degType !== selectedDegreeType) return false;
  if (selectedCategory && programCategory(prog) !== selectedCategory) return false;

  const label = selectedProgram.label;
  const labelLower = label.toLowerCase();

  // 1. Label contains the db name (e.g. "bs computer science" contains "computer science")
  if (dbName.length > 3 && labelLower.includes(dbName)) return true;

  // 2. Strip degree-type prefix + abbreviation from label, then compare
  const stripped = labelLower
    .replace(/^\s*(bs|ms|phd|bba|be|mba|b\.sc|m\.sc|llm|llb|dpt|adp|pharmd|pharm-d|mphil|m\.phil|m\.ed)\s+/i, "")
    .replace(/\s*\([^)]*\)\s*/g, "")
    .trim();
  if (stripped.length > 3 && dbName.includes(stripped)) return true;
  if (stripped.length > 3 && stripped.includes(dbName)) return true;

  // 3. Degree-type prefix match
  const firstWord = labelLower.split(/\s+/)[0];
  if (firstWord === degType && labelLower.includes(dbName)) return true;

  // 4. Level-aware PhD / MS fallback
  if (dbLevel === "phd" && labelLower.startsWith("phd") && labelLower.includes(dbName)) return true;
  if (["ms", "mphil"].includes(dbLevel) && (labelLower.startsWith("ms ") || labelLower.startsWith("ms\t")) && labelLower.includes(dbName)) return true;

  return false;
}
const ADMISSION_STYLE = {
  open: "bg-green-100 text-green-800",
  closed: "bg-slate-100 text-slate-600",
  unknown: "bg-blue-100 text-blue-700",
};
const ADMISSION_LABEL = { open: "Open", closed: "Closed", unknown: "Unknown" };
const UNI_TYPE_STYLE = {
  "Pvt.": "bg-purple-100 text-purple-700",
  "Govt.": "bg-teal-100 text-teal-700",
  "Semi-Govt.": "bg-amber-100 text-amber-700",
};
const SORT_OPTIONS = [
  { id: "alpha", label: "Alphabetical (A\u2013Z)" },
  { id: "fee-low", label: "Fee: Low to High" },
  { id: "fee-high", label: "Fee: High to Low" },
];

const FEE_MIN_BOUND = 15000;
const FEE_MAX_BOUND = 500000;
const FEE_PRESETS = [
  15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000, 150000, 200000,
  250000, 300000, 400000, 500000,
];
const FEE_GAP = 5000;

function formatFee(n) {
  if (!n && n !== 0) return "";
  if (n >= 100000) {
    const lakh = n / 100000;
    return `${lakh % 1 === 0 ? lakh : Number(lakh.toFixed(1))} lakh`;
  }
  return `${Math.round(n / 1000)}k`;
}

function matchesQuery(node, query) {
  const q = query.toLowerCase();
  if (typeof node === "string") return node.toLowerCase().includes(q);
  if (node.label.toLowerCase().includes(q)) return true;
  if (node.children) return node.children.some((c) => matchesQuery(c, q));
  return false;
}

function TreeNode({ node, depth, selected, onSelect, query }) {
  const isLeaf = typeof node === "string";
  const label = isLeaf ? node : node.label;
  const hasChildren = !isLeaf && node.children && node.children.length > 0;
  // Treat string leaves AND childless object nodes as selectable items
  const isSelectableLeaf = isLeaf || !hasChildren;
  const [open, setOpen] = useState(depth === 0);

  if (query && !matchesQuery(node, query)) return null;

  if (isSelectableLeaf) {
    const selection = isLeaf ? { label } : node;
    const isSelected = selected.some(
      (item) => programSelectionKey(item) === programSelectionKey(selection),
    );
    return (
      <button
        onClick={() => onSelect(selection)}
        className={`w-full text-left py-1.5 rounded-lg text-sm transition flex items-center justify-between ${
          isSelected
            ? "bg-orange-50 text-orange-600 font-medium"
            : "text-gray-600 hover:bg-gray-100"
        }`}
        style={{ paddingLeft: `${depth * 14 + 12}px`, paddingRight: "12px" }}
      >
        <span>{label}</span>
        {isSelected && (
          <span className="text-orange-400 text-xs shrink-0 ml-2">
            &#10003;
          </span>
        )}
      </button>
    );
  }

  const autoOpen = Boolean(query && matchesQuery(node, query));

  return (
    <div>
      <button
        onClick={() => hasChildren && setOpen((o) => !o)}
        className="w-full flex items-center gap-1.5 py-1.5 rounded-lg text-sm font-semibold text-gray-800 hover:bg-gray-100 transition"
        style={{ paddingLeft: `${depth * 14 + 12}px`, paddingRight: "12px" }}
      >
        {hasChildren ? (
          <svg
            className={`w-3 h-3 shrink-0 text-gray-400 transition-transform ${
              open || autoOpen ? "rotate-90" : ""
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 5l7 7-7 7"
            />
          </svg>
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <span>{label}</span>
      </button>
      {(open || autoOpen) && hasChildren && (
        <div>
          {node.children.map((child, i) => (
            <TreeNode
              key={i}
              node={child}
              depth={depth + 1}
              selected={selected}
              onSelect={onSelect}
              query={query}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProgramPicker({ selected, onToggle }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [programTree, setProgramTree] = useState([]);
  const [hasLoadedPrograms, setHasLoadedPrograms] = useState(false);
  const [loadingPrograms, setLoadingPrograms] = useState(false);
  const [programLoadError, setProgramLoadError] = useState("");
  const programRequestInFlight = useRef(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const loadPrograms = () => {
    if (hasLoadedPrograms || programRequestInFlight.current) return;
    programRequestInFlight.current = true;
    setLoadingPrograms(true);
    setProgramLoadError("");

    getProgramHierarchy()
      .then((groups) => {
        if (!Array.isArray(groups)) {
          throw new Error("The program hierarchy response was invalid.");
        }
        setProgramTree(groups);
        setHasLoadedPrograms(true);
      })
      .catch((error) => {
        setProgramLoadError(error.message || "Could not load programs.");
      })
      .finally(() => {
        programRequestInFlight.current = false;
        setLoadingPrograms(false);
      });
  };

  const triggerLabel =
    selected.length === 0
      ? "Degree & Program"
      : selected.length === 1
        ? "1 Program Selected"
        : `${selected.length} Programs Selected`;

  return (
    <div className="relative" ref={ref}>
      {/* Trigger Ã¢â‚¬â€ same height/border/radius as other toolbar buttons */}
      <button
        type="button"
        onClick={() => {
          const willOpen = !open;
          setOpen(willOpen);
          if (willOpen) loadPrograms();
        }}
        className={`flex items-center gap-1.5 px-32 py-2 text-sm font-medium rounded-lg border transition-all whitespace-nowrap flex-1 ${
          selected.length > 0
            ? "bg-orange-50 text-orange-600 border-orange-200 shadow-sm"
            : "bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-500"
        }`}
      >
        {/* Graduation-cap icon */}
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 14l9-5-9-5-9 5 9 5z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 14l6.16-3.422A12.083 12.083 0 0118 15.5c0 1.5-3 4.5-6 4.5s-6-3-6-4.5c0-1.06.354-2.06.984-2.922L12 14z"
          />
        </svg>
        {triggerLabel}
        <svg
          className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Popover panel Ã¢â‚¬â€ styled like Sort dropdown */}
      {open && (
        <div className="absolute left-0 top-full mt-2 w-[360px] sm:w-[420px] bg-white rounded-xl shadow-lg border border-gray-100 z-30 overflow-hidden">
          {/* Search */}
          <div className="p-3 border-b border-gray-100">
            <div className="relative">
              <svg
                className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"
                />
              </svg>
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search programs, e.g. BSCS"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
              />
            </div>
          </div>
          {/* Tree Ã¢â‚¬â€ scrollable */}
          <div className="max-h-72 overflow-y-auto p-2">
            {loadingPrograms && (
              <p className="px-3 py-4 text-sm text-gray-500">Loading programs...</p>
            )}
            {programLoadError && (
              <div className="px-3 py-4 text-sm text-red-600">
                <p>{programLoadError}</p>
                <button
                  type="button"
                  onClick={loadPrograms}
                  className="mt-2 font-semibold text-orange-600"
                >
                  Try again
                </button>
              </div>
            )}
            {!loadingPrograms && !programLoadError && programTree.length === 0 && (
              <p className="px-3 py-4 text-sm text-gray-500">No programs are currently available.</p>
            )}
            {programTree.map((node, i) => (
              <TreeNode
                key={node.label || i}
                node={node}
                depth={0}
                selected={selected}
                onSelect={onToggle}
                query={query}
              />
            ))}
          </div>
          {/* Footer */}
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-100 bg-gray-50">
            <span className="text-xs text-gray-500">
              {selected.length} selected
            </span>
            <button
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-orange-500 hover:text-orange-600"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProgramChip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1.5 bg-orange-50 text-orange-700 text-xs font-medium pl-3 pr-2 py-1.5 rounded-full border border-orange-100">
      {label}
      <button
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-orange-200 transition"
      >
        <svg
          className="w-2.5 h-2.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={3}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </span>
  );
}

const ALL_CITIES_LIST = [
  { name: "Lahore", count: 8, province: "Punjab" },
  { name: "Karachi", count: 4, province: "Sindh" },
  { name: "Islamabad", count: 3, province: "Islamabad Capital Territory" },
  { name: "Faisalabad", count: 2, province: "Punjab" },
  { name: "Multan", count: 1, province: "Punjab" },
  { name: "Gujranwala", count: 1, province: "Punjab" },
];

function AdvancedFilters({ filters, setFilters, onResetAll, matchCount = 19 }) {
  const toggleFilterArray = (key, val) =>
    setFilters((prev) => ({
      ...prev,
      [key]: prev[key]?.includes(val)
        ? prev[key].filter((x) => x !== val)
        : [...(prev[key] || []), val],
    }));

  const visibleCities =
    filters.provinces && filters.provinces.length > 0
      ? ALL_CITIES_LIST.filter((c) => filters.provinces.includes(c.province))
      : ALL_CITIES_LIST;

  const minMarksValue = filters.minMarks !== undefined ? filters.minMarks : 40;
  const sliderPercentage = ((minMarksValue - 40) / (100 - 40)) * 100;

  return (
    <div className="w-[300px] bg-white rounded-2xl border border-gray-200 p-5 shadow-sm font-sans select-none text-slate-700">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between pb-3.5 mb-5 border-b border-gray-100">
        <h3 className="text-base font-semibold text-slate-800">Filters</h3>
        <button
          type="button"
          onClick={onResetAll}
          className="text-xs font-semibold text-[#f97316] hover:text-orange-600 transition-colors cursor-pointer"
        >
          Reset All
        </button>
      </div>

      {/* Filter Groups - 20px spacing */}
      <div className="space-y-5 text-sm">
        {/* 1. LOCATION */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Location
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              "Punjab",
              "Sindh",
              "Khyber Pakhtunkhwa",
              "Balochistan",
              "Islamabad Capital Territory",
              "Azad Jammu & Kashmir",
            ].map((prov) => {
              const isSelected = filters.provinces?.includes(prov);
              return (
                <button
                  key={prov}
                  type="button"
                  onClick={() => toggleFilterArray("provinces", prov)}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-all text-left leading-tight ${
                    isSelected
                      ? "bg-[#f97316] border-[#f97316] text-white font-medium shadow-xs"
                      : "bg-slate-50 border-gray-200 text-slate-600 hover:bg-slate-100 hover:border-gray-300 font-normal"
                  }`}
                >
                  {prov}
                </button>
              );
            })}
          </div>
        </div>

        {/* LEVEL */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Level
          </span>
          <div
            role="radiogroup"
            aria-label="Level"
            className="flex flex-wrap gap-1.5"
          >
            {[
              "Undergraduate",
              "MS / MPhil",
              "PhD",
              "Associate Degree",
              "Diploma",
            ].map((lvl) => {
              const isSelected = filters.level === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      level: prev.level === lvl ? "" : lvl,
                    }))
                  }
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-all text-left leading-tight ${
                    isSelected
                      ? "bg-[#f97316] border-[#f97316] text-white font-medium shadow-xs"
                      : "bg-slate-50 border-gray-200 text-slate-600 hover:bg-slate-100 hover:border-gray-300 font-normal"
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. UNIVERSITY TYPE */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            University Type
          </span>
          <div className="flex gap-2">
            {["Public", "Private"].map((type) => {
              const isSelected = filters.universityType?.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleFilterArray("universityType", type)}
                  className={`px-3.5 py-1 text-xs rounded-lg border transition-all ${
                    isSelected
                      ? "bg-[#f97316] border-[#f97316] text-white font-medium shadow-xs"
                      : "bg-slate-50 border-gray-200 text-slate-600 hover:bg-slate-100 hover:border-gray-300 font-normal"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. CAMPUS CATEGORY */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Campus Category
          </span>
          <div className="flex flex-wrap gap-1.5">
            {["Main Campus", "Sub Campus", "Regional Campus", "City Campus"].map((cat) => {
              const isSelected = filters.campusType?.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleFilterArray("campusType", cat)}
                  className={`px-2.5 py-1 text-xs rounded-lg border transition-all ${
                    isSelected
                      ? "bg-[#f97316] border-[#f97316] text-white font-medium shadow-xs"
                      : "bg-slate-50 border-gray-200 text-slate-600 hover:bg-slate-100 hover:border-gray-300 font-normal"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. ADMISSION STATUS */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Admission Status
          </span>
          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="admissionStatus"
                value="any"
                checked={filters.admissionStatus === "any" || !filters.admissionStatus}
                onChange={() => setFilters((p) => ({ ...p, admissionStatus: "any" }))}
                className="w-4 h-4 text-orange-500 accent-orange-500 focus:ring-orange-400 cursor-pointer"
              />
              <span>Any</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="admissionStatus"
                value="open"
                checked={filters.admissionStatus === "open"}
                onChange={() => setFilters((p) => ({ ...p, admissionStatus: "open" }))}
                className="w-4 h-4 text-orange-500 accent-[#f97316] focus:ring-orange-400 cursor-pointer"
              />
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>Open</span>
              </span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="admissionStatus"
                value="closing_soon"
                checked={filters.admissionStatus === "closing_soon"}
                onChange={() => setFilters((p) => ({ ...p, admissionStatus: "closing_soon" }))}
                className="w-4 h-4 text-orange-500 accent-[#f97316] focus:ring-orange-400 cursor-pointer"
              />
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                <span>Closing Soon</span>
              </span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="radio"
                name="admissionStatus"
                value="closed"
                checked={filters.admissionStatus === "closed"}
                onChange={() => setFilters((p) => ({ ...p, admissionStatus: "closed" }))}
                className="w-4 h-4 text-orange-500 accent-[#f97316] focus:ring-orange-400 cursor-pointer"
              />
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                <span>Closed</span>
              </span>
            </label>

            <div>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="radio"
                  name="admissionStatus"
                  value="unknown"
                  checked={filters.admissionStatus === "unknown"}
                  onChange={() => setFilters((p) => ({ ...p, admissionStatus: "unknown" }))}
                  className="w-4 h-4 text-orange-500 accent-[#f97316] focus:ring-orange-400 cursor-pointer"
                />
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full border border-slate-300 bg-transparent shrink-0" />
                  <span className="text-slate-400">Unknown</span>
                </span>
              </label>
              <span className="text-[10px] text-slate-400 pl-[26px] block mt-0.5">
                status not yet published
              </span>
            </div>
          </div>
        </div>

        {/* 5. GENDER POLICY */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Gender Policy
          </span>
          <div className="space-y-2">
            {["Any", "Co-Education", "Women Only", "Men Only"].map((g) => {
              const isChecked =
                g === "Any"
                  ? filters.genderPolicy === "any" || !filters.genderPolicy
                  : filters.genderPolicy === g;
              return (
                <label key={g} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="genderPolicy"
                    value={g}
                    checked={isChecked}
                    onChange={() =>
                      setFilters((p) => ({
                        ...p,
                        genderPolicy: g === "Any" ? "any" : g,
                      }))
                    }
                    className="w-4 h-4 text-orange-500 accent-[#f97316] focus:ring-orange-400 cursor-pointer"
                  />
                  <span>{g}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 6. SHIFT */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Shift
          </span>
          <div className="flex gap-1.5 flex-wrap">
            {["Morning", "Evening", "Weekend"].map((s) => {
              const isSelected = filters.shifts?.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleFilterArray("shifts", s)}
                  className={`px-3 py-1 text-xs rounded-lg border transition-all ${
                    isSelected
                      ? "bg-[#f97316] border-[#f97316] text-white font-medium shadow-xs"
                      : "bg-slate-50 border-gray-200 text-slate-600 hover:bg-slate-100 hover:border-gray-300 font-normal"
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        {/* 7. MY MARKS */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            My Marks
          </span>
          <div className="flex justify-between items-center text-xs font-medium text-slate-700 mb-1.5">
            <span>My Intermediate %</span>
            <span className="text-[#f97316] font-semibold">{minMarksValue}%</span>
          </div>
          <input
            type="range"
            min="40"
            max="100"
            value={minMarksValue}
            onChange={(e) =>
              setFilters((p) => ({ ...p, minMarks: Number(e.target.value) }))
            }
            style={{
              background: `linear-gradient(to right, #f97316 0%, #f97316 ${sliderPercentage}%, #e2e8f0 ${sliderPercentage}%, #e2e8f0 100%)`,
              accentColor: "#f97316",
            }}
            className="w-full h-1.5 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-400 mt-1">
            <span>40%</span>
            <span>100%</span>
          </div>
          <p className="text-xs text-green-700 font-medium mt-1.5 flex items-center gap-1">
            <span>{minMarksValue === 40 ? "All 19 campuses match" : `${matchCount} campuses match`}</span>
          </p>
        </div>

        {/* 8. TUITION FEE / SEMESTER (PKR) */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Tuition Fee / Semester (PKR)
          </span>
          <p className={`text-xs mb-2 ${(!filters.minFee && !filters.maxFee) ? "text-slate-400" : "text-orange-500 font-medium"}`}>
            {(!filters.minFee && !filters.maxFee)
              ? "Any fee"
              : `${filters.minFee ? "From PKR " + Number(filters.minFee).toLocaleString() : "Up to"} \u2013 ${filters.maxFee ? "PKR " + Number(filters.maxFee).toLocaleString() : "any"}`}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {/* Min Fee */}
            <div className="relative">
              <select
                value={filters.minFee || ""}
                onChange={(e) => setFilters((p) => ({ ...p, minFee: e.target.value }))}
                className={`w-full appearance-none bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 pr-6 text-xs transition cursor-pointer focus:outline-none focus:border-orange-500 ${
                  !filters.minFee ? "text-slate-400" : "text-slate-700 font-medium"
                }`}
              >
                <option value="">Min fee</option>
                <option value="20000">20k</option>
                <option value="30000">30k</option>
                <option value="50000">50k</option>
                <option value="75000">75k</option>
                <option value="100000">1 Lakh</option>
                <option value="150000">1.5 Lakh</option>
                <option value="200000">2 Lakh</option>
                <option value="300000">3 Lakh</option>
              </select>
              <svg className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>

            {/* Max Fee */}
            <div className="relative">
              <select
                value={filters.maxFee || ""}
                onChange={(e) => setFilters((p) => ({ ...p, maxFee: e.target.value }))}
                className={`w-full appearance-none bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 pr-6 text-xs transition cursor-pointer focus:outline-none focus:border-orange-500 ${
                  !filters.maxFee ? "text-slate-400" : "text-slate-700 font-medium"
                }`}
              >
                <option value="">Max fee</option>
                <option value="30000">30k</option>
                <option value="50000">50k</option>
                <option value="75000">75k</option>
                <option value="100000">1 Lakh</option>
                <option value="150000">1.5 Lakh</option>
                <option value="200000">2 Lakh</option>
                <option value="300000">3 Lakh</option>
                <option value="500000">5 Lakh</option>
              </select>
              <svg className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* 9. ENTRY TEST */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Entry Test
          </span>
          <div className="grid grid-cols-2 gap-y-2 gap-x-2">
            {[
              "No Test Required",
              "ECAT",
              "MDCAT",
              "ETEA",
              "NTS/NAT",
              "LAT",
              "University's Own",
              "SAT Accepted",
            ].map((test) => (
              <label key={test} className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.entryTests?.includes(test) || false}
                  onChange={() => toggleFilterArray("entryTests", test)}
                  className="w-3.5 h-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-400 accent-[#f97316] cursor-pointer shrink-0"
                />
                <span className="truncate">{test}</span>
              </label>
            ))}
          </div>
        </div>

        {/* 10. HOSTEL */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Hostel
          </span>
          <div className="space-y-2">
            {["Any", "Boys Hostel", "Girls Hostel"].map((h) => {
              const isChecked =
                h === "Any"
                  ? filters.hostel === "any" || !filters.hostel
                  : filters.hostel === h;
              return (
                <label key={h} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="hostel"
                    value={h}
                    checked={isChecked}
                    onChange={() =>
                      setFilters((p) => ({
                        ...p,
                        hostel: h === "Any" ? "any" : h,
                      }))
                    }
                    className="w-4 h-4 text-orange-500 accent-[#f97316] focus:ring-orange-400 cursor-pointer"
                  />
                  <span>{h}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 11. SCHOLARSHIP */}
        <div>
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-2.5">
            Scholarship
          </span>
          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={!!filters.scholarshipAvailable}
              onChange={(e) =>
                setFilters((p) => ({
                  ...p,
                  scholarshipAvailable: e.target.checked,
                }))
              }
              className="w-3.5 h-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-400 accent-[#f97316] cursor-pointer"
            />
            <span>Scholarship Available</span>
          </label>
        </div>
      </div>
    </div>
  );
}

const MobileFilters = AdvancedFilters;

const INITIAL_FILTERS = {
  provinces: [],
  cities: [],
  level: "",
  universityType: [],
  campusType: [],
  admissionStatus: "any",
  genderPolicy: "any",
  shifts: [],
  minMarks: 40,
  minFee: "",
  maxFee: "",
  entryTests: [],
  hostel: "any",
  scholarshipAvailable: false,
};

function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state || {};

  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const [selectedPrograms, setSelectedPrograms] = useState([]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [searchValues, setSearchValues] = useState({
    program: locationState.program || "",
    city: locationState.city || "",
    university: locationState.university || "",
  });

  const handleProgramToggle = (selection) =>
    setSelectedPrograms((prev) =>
      prev.some((item) => programSelectionKey(item) === programSelectionKey(selection))
        ? prev.filter((item) => programSelectionKey(item) !== programSelectionKey(selection))
        : [...prev, selection],
    );

  const handleProgramRemove = (selection) =>
    setSelectedPrograms((prev) =>
      prev.filter((item) => programSelectionKey(item) !== programSelectionKey(selection)),
    );

  const handleResetAll = () => {
    setFilters(INITIAL_FILTERS);
    setSelectedPrograms([]);
    setSearchValues({ program: "", city: "", university: "" });
  };

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* ---- Hero ---- */}
      <section className="relative min-h-[420px] sm:min-h-[520px] md:min-h-[600px] flex items-center justify-center">
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="absolute w-full h-full object-cover"
        >
          <source src={heroVideo} type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-black bg-opacity-45" />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="text-center text-white mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-bold mb-3 sm:mb-4">
              Find Your Future at the Perfect University
            </h2>
            <p className="text-sm sm:text-lg md:text-xl text-gray-100 max-w-3xl mx-auto">
              Discover universities, compare programs, explore admissions, and
              make informed decisions for your academic future.
            </p>
          </div>
          <SearchBar
            onShowAdvancedFilters={() => setShowAdvancedFilters(true)}
            searchValues={searchValues}
            onSearchChange={setSearchValues}
          />
        </div>
      </section>

      {/* ---- Content section ---- */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Mobile: floating Filters button */}
        <div className="lg:hidden mb-4">
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-500 transition-all"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2a1 1 0 01-.293.707L13 13.414V19a1 1 0 01-.553.894l-4 2A1 1 0 017 21v-7.586L3.293 6.707A1 1 0 013 6V4z"
              />
            </svg>
            Filters
          </button>
        </div>

        {/* Mobile drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div className="absolute right-0 top-0 bottom-0 w-80 max-w-full bg-white overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between p-4 border-b border-gray-100 sticky top-0 bg-white z-10">
                <h3 className="text-lg font-bold text-gray-800">Filters</h3>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 transition"
                >
                  <svg
                    className="w-5 h-5 text-gray-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
              <div className="p-4">
                <MobileFilters
                  filters={filters}
                  setFilters={setFilters}
                  onResetAll={handleResetAll}
                />
              </div>
            </div>
          </div>
        )}

        {/* CampusGrid handles toolbar (full width) + sidebar + cards internally */}
        <CampusGrid
          filters={filters}
          setFilters={setFilters}
          selectedPrograms={selectedPrograms}
          onProgramToggle={handleProgramToggle}
          onProgramRemove={handleProgramRemove}
          searchProgram={searchValues.program}
          searchCity={searchValues.city}
          searchUniversity={searchValues.university}
          onResetAll={handleResetAll}
          showFilters={showAdvancedFilters}
          initialSelection={{
            preselectedIds: locationState.preselectedIds,
            openCompare: locationState.openCompare,
          }}
        />
      </section>
      <PublicHostelsSection />
    </div>
  );
}

function CampusCardSkeleton() {
  return (
    <div className="bg-white border border-gray-100 rounded-xl overflow-hidden animate-pulse flex flex-col h-full">
      <div className="h-48 bg-gray-200 flex-shrink-0" />
      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="h-4 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/2" />
        <div className="h-3 bg-gray-100 rounded w-2/5 mt-1" />
        <div className="mt-auto h-8 bg-gray-100 rounded-lg" />
      </div>
    </div>
  );
}

function CampusGrid({
  filters,
  setFilters,
  showFilters,
  selectedPrograms,
  onProgramToggle,
  onProgramRemove,
  searchProgram,
  searchCity,
  searchUniversity,
  onResetAll,
  initialSelection,
}) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState("grid");
  const [sortBy, setSortBy] = useState("");
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);
  const [selectMode, setSelectMode] = useState(Boolean(initialSelection?.openCompare));
  const [selectedIds, setSelectedIds] = useState(() =>
    Array.isArray(initialSelection?.preselectedIds)
      ? initialSelection.preselectedIds.slice(0, 3)
      : []
  );
  const MAX_SELECT = 3;

  const [liveCampuses, setLiveCampuses] = useState([]);
  const [apiLoading, setApiLoading] = useState(true);
  const [apiError, setApiError] = useState(false);

  const fetchCampuses = useCallback(() => {
    setApiLoading(true);
    setApiError(false);
    const qs = new URLSearchParams();
    if (searchCity)       qs.set("city",       searchCity);
    if (searchUniversity) qs.set("university",  searchUniversity);
    if (searchProgram)    qs.set("program",     searchProgram);

    fetch(`${API}/api/campuses?${qs.toString()}`)
      .then((r) => {
        if (!r.ok) throw new Error("Campus list request failed");
        return r.json();
      })
      .then((data) => {
        setLiveCampuses(Array.isArray(data) ? data.map(normalizeLiveCampus) : []);
      })
      .catch(() => {
        setLiveCampuses([]);
        setApiError(true);
      })
      .finally(() => setApiLoading(false));
  }, [searchCity, searchUniversity, searchProgram]);

  useEffect(() => {
    fetchCampuses();
  }, [fetchCampuses]);

  const campuses = liveCampuses;

  useEffect(() => {
    const close = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target))
        setSortOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // All comparisons run against the normalised campus objects produced by
  // normalizeLiveCampus().  Program-level checks use `c.programObjects`
  // (array of {name, level, degree_type, fee_numeric}) rather than the plain
  // `c.programs` string array so level, degree type and fees are reliable.
  const filtered = useMemo(() => {
    return campuses.filter((c) => {
      if (!c) return false;

      // ── Hero search re-filters (server already pre-filtered, but we verify
      //    client-side to handle any edge cases with partial matches) ──────────

      if (searchCity && c.city?.toLowerCase() !== searchCity.toLowerCase())
        return false;

      if (
        searchUniversity &&
        !c.universityName.toLowerCase().includes(searchUniversity.toLowerCase()) &&
        !c.campusName.toLowerCase().includes(searchUniversity.toLowerCase())
      )
        return false;

      // Hero program search: match against plain program names
      if (
        searchProgram &&
        !(c.programs || []).some((p) =>
          p.toLowerCase().includes(searchProgram.toLowerCase())
        )
      )
        return false;

      if (filters.provinces && filters.provinces.length > 0) {
        const prov =
          c.province ||
          (["Lahore", "Faisalabad", "Multan", "Gujranwala", "Kala Shah Kaku"].includes(c.city)
            ? "Punjab"
            : c.city === "Karachi"
            ? "Sindh"
            : c.city === "Islamabad"
            ? "Islamabad Capital Territory"
            : "");
        if (!filters.provinces.includes(prov)) return false;
      }

      if (filters.cities && filters.cities.length > 0) {
        if (!filters.cities.includes(c.city)) return false;
      }

      // Uses programObjects so we match against the DB level / degree_type,
      // not a fragile substring on the program name string.
      if (filters.level) {
        const hasLevel = (c.programObjects || []).some((p) =>
          programMatchesLevel(p, filters.level)
        );
        if (!hasLevel) return false;
      }

      if (filters.universityType && filters.universityType.length > 0) {
        const t = c.universityType;
        const matchesType = filters.universityType.some((selected) => {
          if (selected === "Public")  return t === "Govt."  || t === "Public"  || t === "Semi-Govt.";
          if (selected === "Private") return t === "Pvt."   || t === "Private";
          return t === selected;
        });
        if (!matchesType) return false;
      }

      if (filters.campusType && filters.campusType.length > 0) {
        if (!filters.campusType.includes(c.campusCategory)) return false;
      }

      if (filters.admissionStatus && filters.admissionStatus !== "any") {
        if (c.admissionStatus !== filters.admissionStatus) return false;
      }

      if (filters.genderPolicy && filters.genderPolicy !== "any") {
        if (c.genderType !== filters.genderPolicy) return false;
      }

      if (filters.shifts && filters.shifts.length > 0) {
        if (!c.shifts || !c.shifts.some((s) => filters.shifts.includes(s)))
          return false;
      }

      // Show campuses whose minimum required marks <= student's marks.
      if (filters.minMarks && filters.minMarks > 40) {
        if ((c.minMarksRequired || 0) > filters.minMarks) return false;
      }

      // fee_min is the cheapest program fee at this campus.
      // fee_max is the most expensive program fee at this campus.
      // A campus is included if ANY of its programs falls within the range.
      if (filters.minFee && Number(filters.minFee) > 0) {
        // exclude campuses whose most expensive program is still below the minimum
        if (c.fee_max < Number(filters.minFee)) return false;
      }
      if (filters.maxFee && Number(filters.maxFee) > 0) {
        // exclude campuses whose cheapest program already exceeds the maximum
        if (c.fee_min > Number(filters.maxFee)) return false;
      }

      if (filters.entryTests && filters.entryTests.length > 0) {
        if (c.entryTests && c.entryTests.length > 0) {
          const matchesTest = c.entryTests.some((test) => {
            if (filters.entryTests.includes(test)) return true;
            if (test === "University Own Test" && filters.entryTests.includes("University's Own")) return true;
            if ((test === "NTS" || test === "NAT") && filters.entryTests.includes("NTS/NAT")) return true;
            return false;
          });
          if (!matchesTest) return false;
        }
        // If campus has no entry_tests data yet, don't exclude it
      }

      if (filters.hostel && filters.hostel !== "any") {
        if (!c.hostelAvailable) return false;
      }

      if (filters.scholarshipAvailable) {
        if (!c.scholarshipAvailable) return false;
      }

      // Uses fuzzy label matching via programMatchesToolbarLabel() instead of
      // exact equality so "BS Computer Science (BSCS)" matches DB name "Computer Science".
      if (selectedPrograms.length > 0) {
        const hasProgram = (c.programObjects || []).some((prog) =>
          selectedPrograms.some((selection) => programMatchesToolbarLabel(prog, selection))
        );
        if (!hasProgram) return false;
      }

      return true;
    });
  }, [campuses, filters, selectedPrograms, searchCity, searchUniversity, searchProgram]);

  const displayed = useMemo(() => {
    const list = [...filtered];
    if (sortBy === "alpha")
      list.sort((a, b) => a.campusName.localeCompare(b.campusName));
    if (sortBy === "fee-low")
      list.sort((a, b) => (a.fee_min || 0) - (b.fee_min || 0));
    if (sortBy === "fee-high")
      list.sort((a, b) => (b.fee_min || 0) - (a.fee_min || 0));
    return list;
  }, [filtered, sortBy]);

  const activeSortLabel =
    SORT_OPTIONS.find((o) => o.id === sortBy)?.label || "Sort";

  const handleToggleSelectMode = () => {
    if (selectMode) {
      setSelectMode(false);
      setSelectedIds([]);
    } else {
      setSelectMode(true);
      setSelectedIds([]);
    }
  };

  const handleCardSelect = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_SELECT) return prev;
      return [...prev, id];
    });
  };

  const handleCompare = () => {
    navigate("/compare-campuses", { state: { selectedIds, filters } });
  };

  return (
    <div className="relative">
      {/* ---- Toolbar row Ã¢â‚¬â€ FULL WIDTH ---- */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <ProgramPicker selected={selectedPrograms} onToggle={onProgramToggle} />
        <div className="flex-1 min-w-[8px]" />
        <p className="text-sm text-gray-500 whitespace-nowrap">
          {apiLoading ? (
            <span className="text-gray-400">Loading campusesâ€¦</span>
          ) : apiError ? (
            <span className="text-red-600">Campus list unavailable</span>
          ) : (
            <>
              Showing{" "}
              <span className="font-semibold text-gray-700">
                {displayed.length}
              </span>{" "}
              {displayed.length === 1 ? "campus" : "campuses"}
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          {/* Select Campuses button */}
          <button
            type="button"
            onClick={handleToggleSelectMode}
            className={
              "flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-all " +
              (selectMode
                ? "bg-orange-500 text-white border-orange-500 shadow-sm"
                : "bg-white text-gray-600 border-gray-200 hover:border-orange-300 hover:text-orange-500")
            }
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="9 11 12 14 22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            {selectMode ? "Cancel" : "Select Campuses"}
          </button>

          {/* Sort dropdown */}
          <div className="relative" ref={sortRef}>
            <button
              type="button"
              onClick={() => setSortOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={sortOpen}
              className={
                "flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-all " +
                (sortBy
                  ? "bg-white text-orange-500 border-orange-200 shadow-sm"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-300")
              }
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m3 16 4 4 4-4" />
                <path d="M7 20V4" />
                <path d="m21 8-4-4-4 4" />
                <path d="M17 4v16" />
              </svg>
              {activeSortLabel}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={
                  "transition-transform " + (sortOpen ? "rotate-180" : "")
                }
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {sortOpen && (
              <div
                role="listbox"
                className="absolute right-0 mt-2 w-52 bg-white border border-gray-100 rounded-xl shadow-lg py-1 z-20"
              >
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={sortBy === opt.id}
                    onClick={() => {
                      setSortBy(opt.id);
                      setSortOpen(false);
                    }}
                    className={
                      "w-full text-left px-4 py-2.5 text-sm transition " +
                      (sortBy === opt.id
                        ? "bg-orange-50 text-orange-600 font-medium"
                        : "text-gray-700 hover:bg-gray-50")
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Grid / List toggle */}
          <div className="flex items-center bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setViewMode("grid")}
              title="Grid View"
              className={
                "p-2 rounded transition-all " +
                (viewMode === "grid"
                  ? "bg-white text-orange-500 shadow-sm"
                  : "text-gray-500 hover:text-gray-700")
              }
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode("list")}
              title="List View"
              className={
                "p-2 rounded transition-all " +
                (viewMode === "list"
                  ? "bg-white text-orange-500 shadow-sm"
                  : "text-gray-500 hover:text-gray-700")
              }
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" />
                <line x1="3" y1="12" x2="3.01" y2="12" />
                <line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Program chips strip */}
      {selectedPrograms.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {selectedPrograms.map((p) => (
            <ProgramChip
              key={programSelectionKey(p)}
              label={p.label || p}
              onRemove={() => onProgramRemove(p)}
            />
          ))}
        </div>
      )}

      {/* Select-mode banner */}
      {selectMode && (
        <div className="flex items-center gap-2 mb-5 px-4 py-3 bg-orange-50 border border-orange-200 rounded-xl text-sm text-orange-700 font-medium">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="flex-shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          Select 2&ndash;3 campuses to compare &nbsp;&middot;&nbsp;
          <span className="font-semibold">
            {selectedIds.length} / {MAX_SELECT} selected
          </span>
        </div>
      )}

      {/* ---- Layout: Sidebar + Cards ---- */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Left filter sidebar 300px */}
        {showFilters && (
          <aside className="hidden lg:block w-[300px] shrink-0 sticky top-24">
            <AdvancedFilters
              filters={filters}
              setFilters={setFilters}
              onResetAll={onResetAll}
              matchCount={filtered.length}
            />
          </aside>
        )}

        {/* Cards */}
        <main className="flex-1 min-w-0">
          {apiLoading ? (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
                  : "space-y-4"
              }
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <CampusCardSkeleton key={i} />
              ))}
            </div>
          ) : apiError ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <h3 className="text-lg font-semibold text-gray-700 mb-1">Could not load registered campuses.</h3>
              <p className="text-sm text-gray-400 mb-5">Check your connection and try again.</p>
              <button
                type="button"
                onClick={fetchCampuses}
                className="px-5 py-2 text-sm font-semibold text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition-all"
              >
                Retry
              </button>
            </div>
          ) : displayed.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <h3 className="text-lg font-semibold text-gray-700 mb-1">
                No campuses match your filters.
              </h3>
              <p className="text-sm text-gray-400 mb-5">
                Try widening your search criteria.
              </p>
              <button
                onClick={onResetAll}
                className="px-5 py-2 text-sm font-semibold text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
                  : "space-y-4"
              }
            >
              {displayed.map((campus) => {
                const isSelected = selectedIds.includes(campus.id);
                const isDisabled =
                  selectMode && !isSelected && selectedIds.length >= MAX_SELECT;
                return (
                  <CampusCard
                    key={campus.id}
                    campus={campus}
                    selectMode={selectMode}
                    isSelected={isSelected}
                    isDisabled={isDisabled}
                    onSelect={handleCardSelect}
                  />
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Sticky compare bar */}
      {selectMode && selectedIds.length >= 2 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-2xl">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-orange-500 text-white text-sm font-bold">
                {selectedIds.length}
              </span>
              <p className="text-sm font-medium text-gray-700">
                {selectedIds.length} campuses selected
                <span className="ml-2 text-gray-400 text-xs font-normal">
                  (max {MAX_SELECT})
                </span>
              </p>
            </div>
            <button
              onClick={handleCompare}
              className="flex items-center gap-2 px-6 py-2.5 bg-orange-500 text-white text-sm font-semibold rounded-xl hover:bg-orange-600 active:scale-95 transition-all shadow-md"
            >
              Compare
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CampusCard({ campus, selectMode, isSelected, isDisabled, onSelect }) {
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [imgError, setImgError] = useState(false);
  const FALLBACK =
    "https://images.unsplash.com/photo-1562774053-701939374585?w=800&auto=format&fit=crop";

  const handleCardClick = () => {
    if (selectMode) {
      if (!isDisabled) onSelect(campus.id);
    } else {
      navigate(`/campus-detail?id=${campus.id}`);
    }
  };

  const handleSave = (e) => {
    e.stopPropagation();
    setSaved((v) => !v);
  };

  return (
    <div
      onClick={handleCardClick}
      className={[
        "bg-white border rounded-xl overflow-hidden transition-all duration-200 group flex flex-col h-full",
        selectMode ? "cursor-pointer" : "cursor-pointer hover:-translate-y-0.5",
        isSelected
          ? "border-orange-500 ring-2 ring-orange-400 shadow-lg"
          : "border-gray-100 hover:border-gray-200",
        isDisabled ? "opacity-40 pointer-events-none" : "",
      ].join(" ")}
    >
      {/* Cover image */}
      <div className="relative h-48 overflow-hidden flex-shrink-0">
        <img
          src={imgError ? FALLBACK : campus.coverImage}
          alt={campus.campusName}
          onError={() => setImgError(true)}
          className={`w-full h-full object-cover transition-transform duration-300 ${
            !selectMode ? "group-hover:scale-105" : ""
          }`}
        />

        {/* Selected overlay */}
        {selectMode && isSelected && (
          <div className="absolute inset-0 bg-orange-500 bg-opacity-20 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center shadow-lg">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
        )}

        {/* Top-left badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              ADMISSION_STYLE[campus.admissionStatus] ||
              "bg-gray-100 text-gray-600"
            }`}
          >
            {ADMISSION_LABEL[campus.admissionStatus] || campus.admissionStatus}
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              UNI_TYPE_STYLE[campus.universityType] ||
              "bg-gray-100 text-gray-600"
            }`}
          >
            {campus.universityType}
          </span>
        </div>

        {/* Top-right save button */}
        <button
          onClick={handleSave}
          className="absolute top-2.5 right-2.5 w-8 h-8 flex items-center justify-center rounded-full bg-white/80 backdrop-blur-sm hover:bg-white transition-all shadow-sm"
          title={saved ? "Unsave" : "Save campus"}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill={saved ? "#f97316" : "none"}
            stroke={saved ? "#f97316" : "#6b7280"}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      </div>

      {/* Card body */}
      <div className="p-4 flex flex-col flex-1">
        <h3
          className="font-bold text-[15px] text-gray-900 leading-tight mb-0.5 line-clamp-1"
          title={campus.campusName}
        >
          {campus.campusName}
        </h3>
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/universities/${campus.universityId}`);
          }}
          className="text-xs text-orange-500 hover:text-orange-600 hover:underline font-medium mb-3 block text-left truncate"
          title={campus.universityName}
        >
          {campus.universityName}
        </button>

        <div className="space-y-1.5 mb-4">
          {/* City / Area */}
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="flex-shrink-0 text-gray-400"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span className="truncate">
              {campus.city}
              {campus.area ? ` \u00b7 ${campus.area}` : ""}
            </span>
          </div>
        </div>

        {/* CTA Ã¢â‚¬â€ normal mode only */}
        {!selectMode && (
          <div className="mt-auto pt-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/campus-detail?id=${campus.id}`);
              }}
              className="w-full py-2 text-sm font-medium border border-orange-500 text-orange-500 rounded-lg hover:bg-orange-500 hover:text-white transition-all duration-150 active:scale-95"
            >
              View Details
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default HomePage;
