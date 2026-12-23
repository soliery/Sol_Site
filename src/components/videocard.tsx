import { useEffect, useRef, useState } from "react";

const loadYT = () =>
  new Promise((res) => {
    if (window.YT?.Player) return res();
    if (!document.getElementById("yt-api")) {
      const s = document.createElement("script");
      s.id = "yt-api";
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
    const t = setInterval(() => window.YT?.Player && (clearInterval(t), res()), 100);
  });

// Fetch the YouTube player code a few seconds after the page has loaded, so the first click is quick
// but opening the site never waits for YouTube.
if (typeof window !== "undefined") {
  const later = () => window.setTimeout(() => { loadYT(); }, 3000);
  if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
}

const VideoCard = ({ title, video, description, roles = "", isActive, onPlay, playerRef, onState = (_id, _s) => {} }) => {
  const iframeRef = useRef(null);
  // Sepia until the video actually plays; back to sepia on pause or end.
  const [playing, setPlaying] = useState(false);
  useEffect(() => { if (!isActive) setPlaying(false); }, [isActive]);
  const id = video.split("embed/")[1];
  const thumb = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;

  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    (async () => {
      await loadYT();
      if (cancelled || !iframeRef.current) return;
      if (!playerRef.current[id]) {
        new YT.Player(iframeRef.current, {
          width: "100%", height: "100%", videoId: id,
          events: {
            onReady: (e) => {
              playerRef.current[id] = e.target;
              e.target.playVideo();
            },
            onStateChange: (e) => { // 1 playing, 2 paused, 0 ended, 3 buffering
              setPlaying(e.data === 1 || e.data === 3);
              onState(id, e.data);
            },
          }
        });
      } else {
        playerRef.current[id].playVideo();
      }
    })();
    return () => { cancelled = true; };
  }, [isActive]);

  return (
    <div className="bg-[var(--card)] rounded-xl p-4 border border-white/5 hover:border-blue-400/40 transition shadow-lg">
      <h3 className="text-white mb-1 text-xl font-medium">{title}</h3>
      {roles && <p className="mb-3" style={{ color: "var(--accent)", fontFamily: "'Martian Mono', ui-monospace, monospace", fontSize: 13 }}>{roles}</p>}
      {!roles && <div className="mb-2" />}
      <div className="aspect-video mb-2 bg-black rounded-lg overflow-hidden relative" style={{ filter: playing ? "sepia(0)" : "sepia(1)", transition: "filter 0.6s ease" }}>
        <div ref={iframeRef} className="w-full h-full" />
        {!isActive && (
          <button onClick={() => { setPlaying(true); onPlay(); }} className="absolute inset-0 w-full h-full cursor-pointer">
            <img src={thumb} alt={title} className="w-full h-full object-cover" loading="lazy" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-black/60 flex items-center justify-center">
                <svg className="w-8 h-8 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            </div>
          </button>
        )}
      </div>
      <p className="text-gray-300 text-base whitespace-pre-line">{description}</p>
    </div>
  );
};

export default VideoCard;   
