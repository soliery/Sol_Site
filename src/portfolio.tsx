import { useState, useRef, useEffect } from "react";
import VideoCard from "./components/videocard";
import { startSound, stopSound, playDive, setVideoPlaying, unlockAudio } from "./ocean";

// ==========================================
// 1. DATA
// ==========================================
const SECTIONS = [
  {
    id: "redesigns",
    side: "A",
    label: "Redesigns",
    intro: "Some are driven by pure curiosity and fun, others are conceptual solutions for specific design challenges.",
    videos: [
      { title: "Game Audio Redesign Reel 1", video: "https://www.youtube.com/embed/TQtxutZEYL4", roles: "Sound design · Recording · Synthesis · Mix", description: "Full audio replacement for gameplay from a range of games, every sound designed from scratch." },
      { title: "Game Audio Redesign Reel 2", video: "https://www.youtube.com/embed/SM2TirBNuDs", roles: "Sound design · Recording · Synthesis · Mix", description: "Full audio replacement for gameplay from a range of games, every sound designed from scratch." },
    ],
  },
  {
    id: "glowmade",
    side: "A",
    label: "Glowmade",
    headline: "Senior Sound Designer · Combat audio · Music systems · Mentoring",
    intro: "On King of Meat (Amazon Games), an online co-op action game with player-made levels, I created gameplay, weapon, combat, enemy, player and UI audio, wrote the audio design documentation and built the audio systems below in Wwise, while mentoring a junior sound designer. On the current unannounced project I own the music pipeline and built an AI-assisted tool that imports voiceover into Wwise and checks every line against the script with speech-to-text.",
    videos: [
      { title: "Music system for multiplayer with UGC", video: "https://www.youtube.com/embed/ZQqCkzDb6kI", roles: "Music system design · Implementation (Wwise)", description: "The unique challenge lay in the game's format: it's a networked multiplayer title with robust User-Generated Content (UGC) capabilities. The system couldn't rely on pre-scripted triggers. Instead, it had to analyze player actions in real-time and adapt to any user-created level, no matter how chaotic or unconventional.\n\nThe video below offers a brief overview of the implementation in Wwise." },
      { title: "Procgen music bed for shop atmosphere", video: "https://www.youtube.com/embed/FLcrB9zjiYk", roles: "Procedural music design · Implementation (Wwise)", description: "No need for long ambiance loops to create non-repetitive background music. An interesting idea for how to stitch one-shots and pauses into a procedural percussive loop in Wwise. Add a couple of drones and you've got a background bed that never repeats." },
      { title: "Dynamic crowd system. Wwise implementation.", video: "https://www.youtube.com/embed/01GdKjrN8M8", roles: "System design · Implementation (Wwise)", description: "It's about the dynamic crowd reactions system, designed to deliver an authentic, high-energy TV show atmosphere. The system is fully responsive and tightly integrated with real-time player actions." },
    ],
  },
  {
    id: "factorio",
    side: "A",
    label: "Factorio",
    headline: "Sound Designer · Enemies, factory, transport, combat · Launch trailer music",
    intro: "Wube Software. A significant part of Factorio's sound is mine, from all the enemies and combat to the factory itself, plus implementation in Lua and music for the launch trailer.",
    videos: [
      { title: "Factorio Enemies Sound Design", video: "https://www.youtube.com/embed/XDVa0ihX10Q", roles: "Sound design · Implementation (Lua)", description: "Every enemy sound in Factorio is mine: biters, spitters, worms and the spawners they crawl out of. The video shows them in the game, then takes a quick look inside the Ableton sessions." },
      { title: "Factorio Combat Robots Sound Design", video: "https://www.youtube.com/embed/JC2ppfKRRNI", roles: "Sound design · Implementation (Lua)", description: "Drone sounds for the combat robots, built in Omnisphere and Massive. First the synth patches, then how they sound in the game." },
      { title: "Factorio Logistic Robots Sound Design", video: "https://www.youtube.com/embed/AJiDw4c9RIY", roles: "Sound design · Implementation (Lua)", description: "The chatter of the logistic robots, those cute little helpers talking to each other. Synthesized in u-he Filterscape, first in the patch, then in the game." },
    ],
  },
  {
    id: "music",
    side: "B",
    label: "Music",
    intro: "Bridging the gap between cinematic media and club culture: electronic music for trailers, games, and live acts.",
    videos: [
      { title: "Spring Spirit", video: "https://www.youtube.com/embed/6023ImFR3RM", roles: "Composition · Production · Mix", description: "A piece I composed after being deeply moved by the film I Origin." },
      { title: "Forest Story", video: "https://www.youtube.com/embed/lJ6JMFQ95LA", roles: "Composition · Production · Mix", description: "Music created for an unannounced project. The video was generated by AI, inspired by the story by Sterling Lanier." },
      { title: "Factorio Launch", video: "https://www.youtube.com/embed/qObuy_yCIdg", roles: "Composition · Production · Mix", description: "Music for Factorio launch trailer." },
    ],
  },
  {
    id: "advertising",
    side: "B",
    label: "Advertising",
    intro: "Commercial and promotional sound design. Delivering clear, punchy, and broadcast-ready audio mixes.",
    videos: [
      { title: "Syngenta Commercial Spot. SFX + Mixing", video: "https://youtube.com/embed/7ltd8OzdoUM", roles: "Full sound replacement · Foley · VO processing · Mix", description: "Full audio replacement for the video, including sound design, voiceover processing, and final mix." },
      { title: "Esse Commercial Spot. SFX + Mixing", video: "https://youtube.com/embed/BbZFDiv3vcw", roles: "Sound design · Mix", description: "A short commercial spot featuring intimate, ASMR-focused sound design." },
    ],
  },
];

const NAV = SECTIONS.map((s, i) => ({ id: s.id, label: s.label, num: String(i + 1).padStart(2, "0") }));

const SIDES = { A: "Side A — Games", B: "Side B — Music & media" };

const LINKEDIN = "https://www.linkedin.com/in/valerii-kuznietsov-a682ba6/";

// Two background themes (brown is the default). Waves are identical in both.
const THEMES = {
  brown: {
    base: "#0a0705",
    grad: ["#0f0a06", "#1a120a", "#241810"],
    card: "rgba(42,28,16,0.7)",
    accent: "#7fb0ff",
    text: "#efe7dd",
    soft: "#b9ab9a",
    line: "rgba(255,255,255,0.08)",
  },
  blue: {
    base: "#0b1322",
    grad: ["#0b1322", "#0f1a2e", "#14213a"],
    card: "rgba(22,33,58,0.7)",
    accent: "#e0a458",
    text: "#e8eaf0",
    soft: "#aab2c3",
    line: "rgba(255,255,255,0.08)",
  },
};
type ThemeName = keyof typeof THEMES;

const THEME_KEY = "valsol-last-theme";
const LEAVE_MS = 700; // how long the intro line takes to slide away

const SERIF = "'IBM Plex Serif', Georgia, serif";
const SANS = "'Familjen Grotesk', system-ui, sans-serif";
const MONO = "'Martian Mono', ui-monospace, monospace";
const SOUND_KEY = "valsol-sound"; // "off" once the visitor switches the sound off

// ==========================================
// 2. COMPONENTS
// ==========================================
// Waves: same 45 phase-shifted glowing lines as before, but drawn ONCE into a canvas at 1 CSS pixel per pixel
// (no SVG filters, no per-frame work). Only the backdrop colour follows the theme.
// Desktop: two canvases (even / odd lines) that breathe in opposite directions via CSS transform.
// Phones (< 768 px): one still canvas with all lines.
const WAVE_COUNT = 45;
const wavePath = (phase: number, amp: number, y: number) => {
  const p = new Path2D();
  for (let x = -100; x <= 2200; x += 40) {
    const envelope = Math.sin(((x + 100) / 2300) * Math.PI);
    const yy = Math.sin((x + phase) / 120) * amp * envelope + y;
    if (x === -100) p.moveTo(x, yy); else p.lineTo(x, yy);
  }
  return p;
};
const drawWaves = (canvas: HTMLCanvasElement, parities: number[]) => {
  const w = Math.max(1, Math.round(canvas.clientWidth)), h = Math.max(1, Math.round(canvas.clientHeight));
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = "round";
  const OFF = 20000; // glow = shadow of a stroke drawn far off-canvas, so only the blurred shadow lands on screen
  for (let i = 0; i < WAVE_COUNT; i++) {
    if (!parities.includes(i % 2)) continue;
    const path = wavePath(i * 45, 35 + i * 2, 80 + i * 28);
    const alpha = 0.15 + i * 0.01;
    ctx.save();
    ctx.translate(-OFF, 0);
    ctx.shadowOffsetX = OFF; ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 8; // ≈ the old SVG blur (stdDeviation 4)
    ctx.shadowColor = `rgba(59,130,246,${alpha * 0.6})`;
    ctx.strokeStyle = "#000"; ctx.lineWidth = 6;
    ctx.stroke(path);
    ctx.restore();
    ctx.strokeStyle = `rgba(59,130,246,${alpha})`; ctx.lineWidth = 1.5;
    ctx.stroke(path);
  }
};
const WAVE_T0 = typeof performance !== "undefined" ? performance.now() : 0;
const WaveCanvas = ({ parities, cls }: { parities: number[]; cls: string }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  // negative delay = this layer joins the breathing where the others already are
  const [delay] = useState(() => -((typeof performance !== "undefined" ? performance.now() : 0) - WAVE_T0) / 1000);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    let lastW = 0, lastH = 0, timer = 0;
    const redraw = () => {
      const w = c.clientWidth, h = c.clientHeight;
      // phones change height when the address bar hides: small height changes just stretch the picture
      if (w === lastW && Math.abs(h - lastH) < lastH * 0.15) return;
      lastW = w; lastH = h; drawWaves(c, parities);
    };
    redraw();
    const onResize = () => { clearTimeout(timer); timer = window.setTimeout(redraw, 150); };
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); clearTimeout(timer); };
  }, [parities.join(",")]);
  return (
    <div className={`absolute inset-y-0 ${cls}`} style={{ left: "-6%", right: "-6%", animationDelay: `${delay}s` }}>
      <canvas ref={ref} className="absolute inset-0 w-full h-full" />
    </div>
  );
};
const useNarrow = () => {
  const q = "(max-width: 767px)";
  // starts "wide" everywhere (the pre-rendered page has no screen), then corrects itself in the browser
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(q), on = () => setNarrow(m.matches);
    on();
    m.addEventListener ? m.addEventListener("change", on) : m.addListener(on);
    return () => { m.removeEventListener ? m.removeEventListener("change", on) : m.removeListener(on); };
  }, []);
  return narrow;
};

const Background = ({ theme, breathe, contained = false }: { theme: ThemeName; breathe: boolean; contained?: boolean }) => {
  const t = THEMES[theme];
  const narrow = useNarrow();
  return (
    <div className={`${contained ? "absolute" : "fixed -z-10"} inset-0 overflow-hidden`} style={{ background: t.base, transition: "background 0.6s" }}>
      <div className="absolute inset-0" style={{ background: `linear-gradient(to bottom right, ${t.grad[0]}, ${t.grad[1]}, ${t.grad[2]})`, transition: "background 0.6s" }} />
      {narrow ? (
        <WaveCanvas parities={[0, 1]} cls="" />
      ) : (
        <>
          <WaveCanvas parities={[0]} cls={breathe ? "wave-a" : ""} />
          <WaveCanvas parities={[1]} cls={breathe ? "wave-b" : ""} />
        </>
      )}
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at center, transparent 0%, ${t.base} 90%)` }} />
    </div>
  );
};

// ==========================================
// 3. MAIN
// ==========================================
export default function Portfolio() {
  const [isOpen, setIsOpen] = useState(false);
  const [page, setPage] = useState<"home" | "about">("home");
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  // Background: brown on the first visit, then it alternates on every reload.
  // The last shown theme is remembered in this browser only (if storage is blocked, it's always brown).
  // The pre-rendered page is brown; in the browser the real choice is made right away (hidden by the intro).
  const [theme, setTheme] = useState<ThemeName>("brown");
  useEffect(() => {
    try { if (localStorage.getItem(THEME_KEY) === "brown") setTheme("blue"); } catch { /* storage blocked: stay brown */ }
  }, []);
  const breathe = true; // waves breathe on desktop; CSS keeps them still on narrow screens
  // Intro: one line alone until the visitor's first action; then it slides away until the next reload.
  const [intro, setIntro] = useState<"shown" | "leaving" | "gone">("shown");
  const [showBar, setShowBar] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const playerRef = useRef({});
  const replayUntil = useRef(0); // while the intro fades back in, input is ignored
  const [replay, setReplay] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);
  // Background sound: on by default, starts when the visitor dives in; the choice is remembered.
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    try { if (localStorage.getItem(SOUND_KEY) === "off") { setSoundOn(false); soundOnRef.current = false; } } catch { /* storage blocked: ignore */ }
  }, []);
  const dived = useRef(false);
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next); soundOnRef.current = next;
    try { localStorage.setItem(SOUND_KEY, next ? "on" : "off"); } catch { /* storage blocked: ignore */ }
    if (next) { unlockAudio(); startSound(); } else stopSound();
  };
  const t = THEMES[theme];

  // Slim bar appears once the hero (name + photo) has mostly scrolled away.
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const hero = heroRef.current;
        const limit = hero ? hero.offsetTop + hero.offsetHeight * 0.75 : window.innerHeight;
        setShowBar(page === "about" || window.scrollY > limit);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [page]);

  // Intro: while it is shown, and while the site slides in, the page can't scroll.
  // The first action only removes the line; as soon as the site has arrived, scrolling works.
  useEffect(() => {
    if (intro === "gone") return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    window.scrollTo(0, 0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let leaving = false;
    let timer = 0;
    const SCROLL_KEYS = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"];

    const block = (e: Event) => {
      if (performance.now() < replayUntil.current) { if (e.cancelable) e.preventDefault(); return; }
      if (e.type === "keydown" && !SCROLL_KEYS.includes((e as KeyboardEvent).key)) {
        if (!leaving) startLeaving();
        return;
      }
      if (e.cancelable) e.preventDefault();
      // on a touch screen the dive waits for the finger to lift (see tap), so a swipe alone does nothing yet
      if (e.type === "touchmove") return;
      if (!leaving) startLeaving();
    };
    const tap = (e: Event) => {
      if (performance.now() < replayUntil.current) return;
      if (!leaving) startLeaving();
    };
    const finish = () => {
      window.scrollTo(0, 0);
      root.style.overflow = "";
      setIntro("gone");
    };
    // iPhone Safari allows sound to start only when the finger is lifted (touchend), not when it touches down.
    // So on a touch screen the whole dive (picture and sound together) happens on the finger lift.
    const diveSound = () => {
      if (soundOnRef.current) { unlockAudio(); playDive(); if (!dived.current) startSound(); }
      dived.current = true;
    };
    const startLeaving = () => {
      leaving = true;
      diveSound();
      setIntro("leaving");
      timer = window.setTimeout(finish, reduce ? 0 : LEAVE_MS);
    };

    const active = { passive: false } as AddEventListenerOptions;
    window.addEventListener("wheel", block, active);
    window.addEventListener("touchmove", block, active);
    window.addEventListener("keydown", block, active);
    window.addEventListener("mouseup", tap);
    window.addEventListener("touchend", tap, { passive: true });
    return () => {
      window.removeEventListener("wheel", block, active);
      window.removeEventListener("touchmove", block, active);
      window.removeEventListener("keydown", block, active);
      window.removeEventListener("mouseup", tap);
      window.removeEventListener("touchend", tap);
      clearTimeout(timer);
    };
    // runs once per showing of the intro
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro === "gone"]);

  // Remember which background was shown, so the next load shows the other one.
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage blocked: ignore */ }
  }, [theme]);

  // Hidden switch: VAL.AUDIO swaps the background and brings the intro line back.
  const INTRO_IN_MS = 450;
  const swapTheme = () => {
    const next: ThemeName = theme === "brown" ? "blue" : "brown";
    setIsOpen(false);
    setReplay(true);
    replayUntil.current = performance.now() + INTRO_IN_MS;
    setIntro("shown");
    // the site changes colour only once the blue intro fully covers it
    window.setTimeout(() => {
      window.scrollTo(0, 0);
      setTheme(next);
    }, INTRO_IN_MS);
  };


  // Keep the page background (visible on overscroll) in step with the theme.
  useEffect(() => {
    document.documentElement.style.backgroundColor = THEMES[theme].base;
  }, [theme]);

  // Highlight the section currently on screen in the slim bar.
  useEffect(() => {
    if (page !== "home") return;
    const obs = new IntersectionObserver(
      entries => {
        entries.forEach(e => { if (e.isIntersecting) setActiveSection(e.target.id); });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    SECTIONS.forEach(s => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [page]);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setIsOpen(false);
  };

  const goHome = () => {
    setPage("home");
    setIsOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goAbout = () => {
    setPage("about");
    setIsOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goSection = (id) => {
    if (page !== "home") {
      setPage("home");
      setIsOpen(false);
      setTimeout(() => scrollTo(id), 120);
    } else {
      scrollTo(id);
    }
  };

  // Ocean background is silenced while any video plays.
  const playingVideos = useRef(new Set<string>());
  const onVideoState = (id: string, s: number) => {
    if (s === 1 || s === 3) { playingVideos.current.add(id); setVideoPlaying(true); return; }
    playingVideos.current.delete(id);
    // wait a moment: when switching videos the old one stops just before the new one starts
    window.setTimeout(() => { if (playingVideos.current.size === 0) setVideoPlaying(false); }, 500);
  };

  const playVideo = (video) => {
    setVideoPlaying(true); // fade out right away, before the player has loaded
    Object.values(playerRef.current).forEach((p: any) => {
      if (p && p.stopVideo) p.stopVideo();
    });
    setActiveVideo(video);
  };

  return (
    <div
      className="relative min-h-screen"
      style={{ color: t.text, ["--card" as any]: t.card, ["--accent" as any]: t.accent }}
    >
      <Background theme={theme} breathe={breathe} />

      {/* ===== SLIM STICKY BAR (appears after the hero) ===== */}
      <div
        className="fixed top-0 left-0 right-0 z-50"
        style={{
          transform: showBar ? "translateY(0)" : "translateY(-110%)",
          transition: "transform 0.35s ease",
          background: t.base + "f5", // solid enough on its own: no backdrop blur (iOS Safari struggles with it)
          borderBottom: `1px solid ${t.line}`,
        }}
      >
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-14 flex items-center gap-3">
          <button onClick={goHome} className="flex items-center gap-3" title="Go home">
            <img src={`${import.meta.env.BASE_URL}avatar.webp`} alt="Val Sol" width={32} height={32} className="w-8 h-8 rounded-full object-cover" />
            <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: 22, lineHeight: 1, letterSpacing: "-0.02em" }}>
              Val <i style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 25, letterSpacing: 0, color: t.accent }}>Sol</i>
            </span>
          </button>
          <div className="flex-1" />
          <nav className="hidden md:flex items-center gap-5" style={{ fontFamily: MONO, fontSize: 12.5 }}>
            {NAV.map(n => (
              <button
                key={n.id}
                onClick={() => goSection(n.id)}
                style={{ color: page === "home" && activeSection === n.id ? t.text : t.soft }}
                className="hover:opacity-100 transition-colors"
              >
                <span style={{ color: t.accent, marginRight: 6 }}>{n.num}</span>{n.label}
              </button>
            ))}
            <button onClick={goAbout} style={{ color: page === "about" ? t.text : t.soft }}>About</button>
            <button onClick={toggleSound} style={{ color: soundOn ? t.accent : t.soft }} title="Background sound">{soundOn ? "Sound on" : "Sound off"}</button>
          </nav>
          <button onClick={toggleSound} className="md:hidden mr-1" style={{ fontFamily: MONO, fontSize: 12, color: soundOn ? t.accent : t.soft }} title="Background sound">{soundOn ? "Sound on" : "Sound off"}</button>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden"
            style={{ color: t.soft }}
            aria-label="Toggle menu"
          >
            {isOpen ? (
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
        {isOpen && (
          <div className="md:hidden px-5 pb-4 flex flex-col gap-2" style={{ borderTop: `1px solid ${t.line}`, fontFamily: MONO }}>
            {NAV.map(n => (
              <button key={n.id} onClick={() => goSection(n.id)} className="text-left text-base py-1" style={{ color: t.text }}>
                <span style={{ color: t.accent, marginRight: 10, fontSize: 14 }}>{n.num}</span>{n.label}
              </button>
            ))}
            <button onClick={goAbout} className="text-left text-base py-1" style={{ color: t.text }}>About</button>
          </div>
        )}
      </div>

      {/* ===== CONTENT ===== */}
      <main className="relative z-10" style={{ opacity: intro === "shown" ? 0 : 1, transition: `opacity ${LEAVE_MS}ms ease 0.15s` }}>
        {page === "about" ? (
          <section className="min-h-screen pt-28 pb-16">
            <div className="px-6 md:px-10 max-w-3xl mx-auto">
              <div className="text-sm tracking-[0.15em]" style={{ color: t.accent }}>ABOUT</div>
              <h2 style={{ fontFamily: SANS, fontWeight: 700, fontSize: "clamp(2.6rem, 7vw, 4.2rem)", lineHeight: 1.05, letterSpacing: "-0.025em" }} className="mt-2 mb-8">
                Approach
              </h2>
              <p style={{ fontSize: "clamp(1.25rem, 2.4vw, 1.5rem)", lineHeight: 1.55, color: t.text }} className="mb-12">
                Sound is a metaphor. It doesn't depict an object; it tells you what that object feels like. Words must be read before they are felt, but sound is felt before you understand anything at all. That is why it goes straight to the heart. I shape game audio the way nature shapes its own: nothing repeats, everything has depth, and even synthesised sound carries an organic pulse.
              </p>
              <div style={{ height: 1, background: t.accent, width: 90 }} className="mb-8" />
              <p className="text-lg font-medium mb-6" style={{ color: t.soft }}>
                Senior Sound Designer and Technical Audio Engineer<br />
                Credits: Glowmade — King of Meat (Amazon Games), Wube Software — Factorio, Wargaming
              </p>
              <p className="leading-relaxed" style={{ whiteSpace: 'pre-line', color: t.soft }}>
                {`For me, audio is far more than just a job. It is a passion driven by a constant search for the most efficient technical solutions and the most expressive sonic design. I believe that sound and music are the ultimate tools for player immersion because they bypass the filters of language and symbols, striking directly at the subconscious to evoke immediate emotion and instinct.

For over 10 years, I have been bridging the gap between creative sound art and technical implementation across PC, console, and mobile games. I specialize in building robust, adaptive, and performance-aware audio frameworks using Wwise, FMOD, and Unreal Engine.

I do not just create sounds; I design how they behave. From asset optimization to writing complex event-driven logic alongside programmers, my goal is always to maximize the impact of audio communication with the player while ensuring flawless technical execution.

With a background spanning TV post-production, electronic music, and 250+ field recording trips, I bring an old-school obsession with pristine audio quality into modern, systemic game development.`}
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* ===== HERO: photo left, name right (photo is lit from the right) ===== */}
            <section ref={heroRef as any} className="relative min-h-[100svh] flex flex-col px-6 md:px-12">
              <div className="flex justify-between items-center gap-3 pt-6 text-[11px] md:text-sm tracking-[0.08em] md:tracking-[0.15em] whitespace-nowrap" style={{ color: t.soft }}>
                <button onClick={swapTheme} className="hover:opacity-80">VAL.AUDIO</button>
                <div className="flex gap-3 md:gap-7">
                  <button onClick={() => scrollTo(NAV[0].id)} className="hover:opacity-80">WORK</button>
                  <button onClick={goAbout} className="hover:opacity-80">ABOUT</button>
                  <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="hover:opacity-80">LINKEDIN</a>
                  <button onClick={toggleSound} className="hover:opacity-80" style={{ color: soundOn ? t.accent : t.soft }} title="Background sound">{soundOn ? "SOUND ON" : "SOUND OFF"}</button>
                </div>
              </div>
              <div className="flex-1 flex items-center">
              <div className="grid md:grid-cols-[auto_minmax(0,1fr)] items-center md:items-start gap-8 md:gap-14 max-w-7xl w-full mx-auto py-16">
                {/* Photo placeholder: replace avatar.jpeg with a proper photo later */}
                <div className="w-[62vw] max-w-[340px] md:w-[28vw]">
                  <div className="aspect-square rounded-lg overflow-hidden" style={{ border: `1px solid ${t.line}` }}>
                    <img src={`${import.meta.env.BASE_URL}avatar.webp`} alt="Val Sol" width={824} height={850} className="w-full h-full object-cover" />
                  </div>
                </div>
                {/* text block sits a little lower than the top of the photo (≈40 px on a 1440 px wide screen) */}
                <div className="md:mt-[0.25em]" style={{ fontSize: "clamp(4.4rem, 12vw, 10rem)" }}>
                  <h1 style={{ fontFamily: SANS, fontWeight: 700, fontSize: "clamp(4.4rem, 12vw, 10rem)", lineHeight: 0.95, letterSpacing: "-0.035em" }}>
                    Val <i style={{ fontFamily: SERIF, fontWeight: 500, letterSpacing: 0, color: t.accent }}>Sol</i>
                  </h1>
                  <p className="mt-3 md:ml-1" style={{ fontFamily: SANS, fontWeight: 500, fontSize: "clamp(1.35rem, 2.6vw, 2.1rem)", letterSpacing: "-0.01em", color: t.accent }}>
                    Sound Designer / Composer
                  </p>
                  <div style={{ height: 1, background: t.accent, width: 120 }} className="mt-6 mb-5 md:ml-1" />
                  <p className="text-sm md:text-base md:ml-1" style={{ color: t.soft }}>
                    Valerii Kuznetsov
                  </p>
                  <ul className="text-sm md:text-base mt-3 md:ml-1 space-y-1" style={{ color: t.soft }}>
                    <li>Glowmade — King of Meat (Amazon Games)</li>
                    <li>Wube Software — Factorio</li>
                    <li>Wargaming</li>
                  </ul>
                </div>
              </div>
              </div>
            </section>

            {SECTIONS.map((sec, idx) => {
              const firstOfSide = idx === 0 || SECTIONS[idx - 1].side !== sec.side;
              // Slightly broken grid: each section sits a little off the previous one.
              const shift = ["md:ml-0", "md:ml-[7%]", "md:ml-[3%]", "md:ml-[9%]", "md:ml-[1%]"][idx % 5];
              return (
                <section key={sec.id} id={sec.id} className="min-h-screen flex items-center scroll-mt-16">
                  <div className="px-6 md:px-8 py-16 max-w-7xl mx-auto w-full">
                    {firstOfSide && (
                      <div className={`text-[13px] tracking-[0.2em] mb-10 ${shift}`} style={{ color: t.soft }}>
                        {SIDES[sec.side]}
                      </div>
                    )}
                    <div className={`flex items-baseline gap-4 mb-4 ${shift}`}>
                      <span style={{ fontFamily: MONO, fontSize: 14, color: t.accent }}>{NAV[idx].num}</span>
                      <h2 style={{ fontFamily: SANS, fontWeight: 700, fontSize: "clamp(2.4rem, 6vw, 4rem)", lineHeight: 1, letterSpacing: "-0.025em" }}>{sec.label}</h2>
                    </div>
                    {sec.headline && (
                      <p className={`mb-4 max-w-3xl ${idx % 2 ? "md:ml-[12%]" : "md:ml-[4%]"}`} style={{ fontFamily: MONO, fontSize: 13, lineHeight: 1.6, color: t.accent }}>{sec.headline}</p>
                    )}
                    <p className={`text-lg leading-relaxed mb-10 max-w-3xl ${idx % 2 ? "md:ml-[12%]" : "md:ml-[4%]"}`} style={{ color: t.soft }}>{sec.intro}</p>
                    <div className="grid md:grid-cols-2 gap-8 md:gap-x-10 md:gap-y-14">
                      {sec.videos.map((v, i) => (
                        <div
                          key={i}
                          className={
                            sec.videos.length % 2 === 1 && sec.videos.length > 1 && i === sec.videos.length - 1
                              ? "md:col-span-2 md:w-[calc(50%-1.25rem)]"
                              : i % 2 ? "md:translate-y-12" : (i > 0 ? "md:-translate-x-3" : "")
                          }
                          style={
                            sec.videos.length % 2 === 1 && sec.videos.length > 1 && i === sec.videos.length - 1
                              ? { marginLeft: `var(--lone-shift-${idx})` }
                              : undefined
                          }
                        >
                          <VideoCard
                            {...v}
                            isActive={activeVideo === v.video}
                            onPlay={() => playVideo(v.video)}
                            playerRef={playerRef}
                            onState={onVideoState}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}
          </>
        )}
      </main>

      {/* ===== FOOTER ===== */}
      <footer className="relative z-10 py-10 text-center">
        <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="text-sm transition-colors" style={{ color: t.soft }}>
          LinkedIn
        </a>
      </footer>

      {/* ===== INTRO OVERLAY ===== */}
      {intro !== "gone" && (
        <div
          className={`fixed inset-0 z-[60] flex flex-col items-center justify-center px-6 ${replay ? "intro-in" : ""}`}
          style={{ color: THEMES.blue.text, pointerEvents: intro === "leaving" ? "none" : undefined }}
        >
          {/* the navy stays in place and dissolves into the site colour underneath */}
          <div className="absolute inset-0" style={{ opacity: intro === "leaving" ? 0 : 1, transition: `opacity ${LEAVE_MS}ms ease` }}>
            <Background theme="blue" breathe={breathe} contained />
          </div>
          {/* only the words fly away */}
          <div
            className="relative flex flex-col items-center"
            style={{
              transform: intro === "leaving" ? "translateY(-45vh)" : "translateY(0)",
              opacity: intro === "leaving" ? 0 : 1,
              transition: `transform ${LEAVE_MS}ms cubic-bezier(.6,0,.2,1), opacity ${LEAVE_MS}ms ease`,
            }}
          >
          <p
            className="pause-line relative text-center max-w-4xl"
            style={{ fontFamily: SANS, fontWeight: 400, fontSize: "clamp(2.1rem, 5.4vw, 4.6rem)", lineHeight: 1.12, letterSpacing: "-0.015em" }}
          >
            Sound is a metaphor that goes straight to the heart.
          </p>
          </div>
          <div className="absolute bottom-6" style={{ opacity: intro === "leaving" ? 0 : 1, transition: `opacity ${LEAVE_MS / 2}ms ease` }}>
            <div className="pause-hint text-[13px] tracking-[0.2em]" style={{ color: THEMES.blue.soft }}>CLICK TO DIVE IN</div>
          </div>
        </div>
      )}

    </div>
  );
}
