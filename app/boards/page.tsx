"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Map,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

interface Board {
  id: string;
  name: string;
  shortName: string;
  description: string;
  category: "central" | "state";
  slug: string;
}

interface BoardRow {
  id: string;
  name: string;
}

const BOARD_PRESENTATION: Record<
  string,
  Omit<Board, "id" | "name" | "shortName">
> = {
  cbse: {
    description:
      "National school board with a comprehensive curriculum from Class 1 to 12.",
    category: "central",
    slug: "cbse",
  },
};

function getBoardPresentation(name: string) {
  const normalized = name.trim().toLowerCase();

  if (normalized === "cbse") {
    return {
      shortName: "CBSE",
      ...BOARD_PRESENTATION.cbse,
    };
  }

  const shortName = name.trim();

  return {
    shortName,
    description: `${name} curriculum on Mika AI.`,
    category: "state" as const,
    slug: normalized
      .replace(/board of secondary education\s*/i, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
  };
}

export default function BoardsPage() {
  const router = useRouter();

  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedUnavailable, setSelectedUnavailable] = useState<string | null>(null);
  const [category, setCategory] = useState<"all" | "central" | "state">("all");

  useEffect(() => {
    let active = true;

    async function loadBoards() {
      setLoading(true);
      setLoadError(null);

      const { data, error } = await supabase
        .from("boards")
        .select("id, name")
        .order("name", { ascending: true });

      if (!active) return;

      if (error) {
        console.error("Failed to load boards:", error);
        setBoards([]);
        setLoadError("We couldn't load the available boards. Please try again.");
        setLoading(false);
        return;
      }

      const databaseBoards = ((data ?? []) as BoardRow[]).map((board) => {
        const presentation = getBoardPresentation(board.name);

        return {
          id: board.id,
          name: board.name,
          ...presentation,
        };
      });

      setBoards(databaseBoards);
      setLoading(false);
    }

    void loadBoards();

    return () => {
      active = false;
    };
  }, []);

  const filteredBoards = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return boards.filter((board) => {
      const matchesCategory =
        category === "all" || board.category === category;

      const matchesSearch =
        !searchText ||
        board.name.toLowerCase().includes(searchText) ||
        board.shortName.toLowerCase().includes(searchText);

      return matchesCategory && matchesSearch;
    });
  }, [boards, search, category]);

  function handleBoardSelect(board: Board) {
    if (board.slug === "cbse") {
      router.push("/boards/cbse");
      return;
    }

    setSelectedUnavailable(board.shortName);
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#061225] text-white">
      {/* =====================================================
          BACKGROUND GLOW
      ====================================================== */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[8%] top-[5%] h-[420px] w-[420px] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute right-[-100px] top-[20%] h-[420px] w-[420px] rounded-full bg-blue-600/10 blur-[130px]" />
        <div className="absolute bottom-[-150px] left-[35%] h-[350px] w-[350px] rounded-full bg-indigo-600/10 blur-[130px]" />
      </div>

      {/* =====================================================
          MAIN CONTAINER
      ====================================================== */}
      <div className="relative z-10 mx-auto max-w-7xl px-5 py-5 sm:px-7 lg:px-9">
        {/* =====================================================
            HEADER
        ====================================================== */}
        <div className="mb-5">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 backdrop-blur-xl transition hover:border-cyan-400/30 hover:bg-cyan-400/10 hover:text-white"
            >
              <ArrowLeft
                size={15}
                className="transition-transform group-hover:-translate-x-0.5"
              />
              <span>Back to Home</span>
            </button>

            <div className="hidden items-center gap-2 text-[10px] font-medium text-slate-500 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              Curriculum selection
            </div>
          </div>

          <div className="mt-4 text-center">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
              <Sparkles size={19} />
            </div>

            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
              Welcome to Mika AI
            </p>

            <h1 className="text-2xl font-black tracking-tight md:text-3xl">
              Choose Your Board
            </h1>

            <p className="mx-auto mt-1.5 max-w-2xl text-xs leading-5 text-slate-400">
              Select your education board to personalize your learning journey
              with Professor Mika.
            </p>
          </div>
        </div>

        {/* =====================================================
            SEARCH + FILTERS
        ====================================================== */}
        <div className="mb-5 flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex w-full items-center rounded-xl border border-white/10 bg-[#101d39]/80 px-3 backdrop-blur-xl md:max-w-md">
            <Search size={16} className="mr-2.5 shrink-0 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your board..."
              className="w-full bg-transparent py-2.5 text-xs text-white outline-none placeholder:text-slate-600"
            />
          </div>

          <div className="flex gap-1.5">
            <FilterButton
              active={category === "all"}
              onClick={() => setCategory("all")}
            >
              All Boards
            </FilterButton>
            <FilterButton
              active={category === "central"}
              onClick={() => setCategory("central")}
            >
              Central
            </FilterButton>
            <FilterButton
              active={category === "state"}
              onClick={() => setCategory("state")}
            >
              State
            </FilterButton>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-36 animate-pulse rounded-xl border border-white/10 bg-[#101d39]/80"
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-400/15 bg-[#101d39]/80 p-7 text-center">
            <p className="text-sm font-semibold text-white">Unable to load boards</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 rounded-lg border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-400/15"
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            {/* =====================================================
                CENTRAL BOARDS
            ====================================================== */}
            {(category === "all" || category === "central") &&
              filteredBoards.some((board) => board.category === "central") && (
                <section className="mb-6">
                  <div className="mb-2.5 flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
                      <Building2 size={15} />
                    </div>
                    <h2 className="text-base font-bold">Central Boards</h2>
                    <span className="text-[10px] text-slate-500">National</span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {filteredBoards
                      .filter((board) => board.category === "central")
                      .map((board) => (
                        <BoardCard
                          key={board.id}
                          board={board}
                          onClick={() => handleBoardSelect(board)}
                        />
                      ))}
                  </div>
                </section>
              )}

            {/* =====================================================
                STATE BOARDS
            ====================================================== */}
            {(category === "all" || category === "state") &&
              filteredBoards.some((board) => board.category === "state") && (
                <section>
                  <div className="mb-2.5 flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-400/10 text-blue-300">
                      <Map size={15} />
                    </div>
                    <h2 className="text-base font-bold">State Boards</h2>
                    <span className="text-[10px] text-slate-500">India</span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {filteredBoards
                      .filter((board) => board.category === "state")
                      .map((board) => (
                        <BoardCard
                          key={board.id}
                          board={board}
                          onClick={() => handleBoardSelect(board)}
                        />
                      ))}
                  </div>
                </section>
              )}

            {/* =====================================================
                NO RESULTS
            ====================================================== */}
            {filteredBoards.length === 0 && (
              <div className="rounded-xl border border-white/10 bg-[#101d39]/80 p-7 text-center">
                <p className="text-sm text-slate-400">No board found.</p>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-2 text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Clear search
                </button>
              </div>
            )}
          </>
        )}

        {/* =====================================================
            FOOTER
        ====================================================== */}
        <div className="mt-5 text-center">
          <p className="text-[10px] text-slate-600">
            More boards will be added to Mika AI soon 🚀
          </p>
        </div>

        {selectedUnavailable && (
          <div className="fixed inset-x-5 bottom-6 z-40 mx-auto max-w-lg rounded-2xl border border-amber-300/20 bg-[#111d33]/95 px-5 py-4 text-sm text-slate-200 shadow-2xl backdrop-blur-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-bold text-white">
                  {selectedUnavailable} is coming soon
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  CBSE is the first fully connected curriculum in this build.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUnavailable(null)}
                className="text-slate-500 hover:text-white"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

/* =========================================================
   BOARD CARD
========================================================= */
function BoardCard({
  board,
  onClick,
}: {
  board: Board;
  onClick: () => void;
}) {
  const isCBSE = board.slug === "cbse";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#101d39]/80 p-3.5 text-left shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/30 hover:bg-[#142442] hover:shadow-cyan-500/10"
    >
      <div className="pointer-events-none absolute right-[-45px] top-[-45px] h-28 w-28 rounded-full bg-cyan-400/5 blur-3xl transition group-hover:bg-cyan-400/10" />

      <div className="relative">
        <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
          <Building2 size={18} />
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="mb-0.5 flex items-center gap-1.5">
              <h3 className="text-base font-black">{board.shortName}</h3>
              {isCBSE && (
                <span className="rounded-full bg-cyan-400/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-cyan-300">
                  Start Here
                </span>
              )}
            </div>

            <p className="text-[10px] leading-4 text-slate-500">{board.name}</p>
          </div>

          <ArrowRight
            size={16}
            className="mt-0.5 shrink-0 text-slate-600 transition-all group-hover:translate-x-1 group-hover:text-cyan-300"
          />
        </div>

        <p className="mt-2 text-[11px] leading-4 text-slate-400">
          {board.description}
        </p>
      </div>
    </button>
  );
}

/* =========================================================
   FILTER BUTTON
========================================================= */
function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition-all ${
        active
          ? "border border-cyan-400/20 bg-cyan-400/10 text-cyan-300"
          : "border border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}