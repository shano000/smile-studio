import { useMemo } from "react";

type Light = {
  left: number;
  bottom: number;
  rotate: number;
  height: number;
  width: number;
  swayDelay: number;
  swayDuration: number;
  flickerDelay: number;
  flickerDuration: number;
  intensity: number;
};

function makeLights(count: number): Light[] {
  const lights: Light[] = [];
  // Deterministic pseudo-random so SSR matches client
  let seed = 137;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = 0; i < count; i++) {
    lights.push({
      left: (i / count) * 100 + (rand() - 0.5) * (100 / count) * 0.9,
      bottom: 6 + rand() * 34,
      rotate: (rand() - 0.5) * 24,
      height: 90 + rand() * 90,
      width: 18 + rand() * 14,
      swayDelay: rand() * 6,
      swayDuration: 5 + rand() * 4,
      flickerDelay: rand() * 4,
      flickerDuration: 3 + rand() * 3,
      intensity: 0.55 + rand() * 0.45,
    });
  }
  return lights;
}

// Silhouette of heads/shoulders as a bumpy path along the bottom.
function CrowdSilhouette() {
  const path = useMemo(() => {
    const width = 1600;
    const baseline = 200;
    const bumps = 46;
    const step = width / bumps;
    let d = `M0 ${baseline} L0 120 `;
    for (let i = 0; i <= bumps; i++) {
      const x = i * step;
      // alternate head heights + small shoulder dip
      const headH = 55 + ((i * 37) % 40);
      const shoulderH = 105 + ((i * 53) % 25);
      const cx = x - step / 2;
      d += `Q ${cx} ${120 - headH * 0.2} ${x - step * 0.35} ${120 - headH * 0.6} `;
      d += `Q ${x - step * 0.18} ${120 - headH} ${x} ${120 - headH * 0.55} `;
      d += `Q ${x + step * 0.18} ${120 - shoulderH * 0.2} ${x + step * 0.35} ${120 - shoulderH * 0.05} `;
    }
    d += `L ${width} ${baseline} Z`;
    return d;
  }, []);

  // Deterministic sparkle positions on the silhouette
  const sparkles = useMemo(() => {
    let seed = 991;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: 36 }).map(() => ({
      cx: rand() * 1600,
      cy: 30 + rand() * 160,
      r: 0.6 + rand() * 1.2,
      delay: rand() * 5,
      duration: 2 + rand() * 3,
      gold: rand() > 0.6,
    }));
  }, []);

  return (
    <svg
      viewBox="0 0 1600 200"
      preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 h-[70%] w-full"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="crowd-clip">
          <path d={path} />
        </clipPath>
      </defs>
      <path d={path} fill="#000" />
      <g clipPath="url(#crowd-clip)" style={{ mixBlendMode: "screen" }}>
        {sparkles.map((s, i) => (
          <circle
            key={i}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill={s.gold ? "#f5d97a" : "#ffffff"}
            style={{
              filter: `drop-shadow(0 0 ${s.r * 2}px ${s.gold ? "rgba(212,175,55,0.9)" : "rgba(255,255,255,0.9)"})`,
              animation: `sparkle-twinkle ${s.duration}s ease-in-out ${s.delay}s infinite`,
              transformOrigin: `${s.cx}px ${s.cy}px`,
            }}
          />
        ))}
      </g>
    </svg>
  );
}


export function CrowdFlashlights() {
  const lights = useMemo(() => makeLights(28), []);
  return (
    <div
      className="pointer-events-none relative h-56 w-full overflow-hidden"
      aria-hidden="true"
    >
      {/* horizon haze */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 45% at 50% 85%, rgba(212,175,55,0.10), transparent 70%)",
        }}
      />
      {/* soft top ambient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, rgba(255,255,255,0.02), transparent 40%)",
        }}
      />

      {/* Flashlight cones + dots */}
      {lights.map((l, i) => (
        <div
          key={i}
          className="absolute"
          style={{
            left: `${l.left}%`,
            bottom: `${l.bottom}%`,
            transform: `translateX(-50%) rotate(${l.rotate}deg)`,
            transformOrigin: "50% 100%",
            animation: `flashlight-sway ${l.swayDuration}s ease-in-out ${l.swayDelay}s infinite alternate`,
          }}
        >
          <div
            style={{
              width: `${l.width}px`,
              height: `${l.height}px`,
              background: `linear-gradient(to top, rgba(255,248,220,${0.28 * l.intensity}), rgba(255,248,220,0) 85%)`,
              clipPath: "polygon(50% 100%, 0 0, 100% 0)",
              filter: "blur(2px)",
              animation: `flashlight-flicker ${l.flickerDuration}s ease-in-out ${l.flickerDelay}s infinite`,
              opacity: l.intensity,
            }}
          />
          {/* phone/light dot */}
          <div
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              bottom: "-3px",
              width: "3px",
              height: "3px",
              borderRadius: "9999px",
              background: "rgba(255,250,230,0.95)",
              boxShadow:
                "0 0 6px 2px rgba(255,240,190,0.7), 0 0 14px 4px rgba(212,175,55,0.35)",
            }}
          />
        </div>
      ))}

      {/* Crowd silhouette on top */}
      <CrowdSilhouette />
    </div>
  );
}
