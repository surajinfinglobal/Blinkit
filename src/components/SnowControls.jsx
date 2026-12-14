import React, { useEffect, useRef, useState } from "react";

/* ================= REAL-TIME SNOWFALL CANVAS ================= */
const SnowfallCanvas = ({ intensity = "magical", windEnabled = false }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const countMap = {
      off: 0,
      light: 45,
      magical: 120,
      blizzard: 260,
    };

    const targetCount = countMap[intensity] ?? 120;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    if (targetCount === 0) {
      ctx.clearRect(0, 0, width, height);
      return undefined;
    }

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const flakes = Array.from({ length: targetCount }, () => {
      const layer = Math.random();
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: layer > 0.85 ? Math.random() * 3.5 + 2.5 : Math.random() * 2.2 + 1,
        speedY: (layer * 1.4 + 0.5) * (intensity === "blizzard" ? 2.2 : 1),
        speedX: (Math.random() - 0.5) * 0.6,
        swingOffset: Math.random() * Math.PI * 2,
        swingSpeed: Math.random() * 0.02 + 0.008,
        opacity: layer > 0.85 ? 0.72 : Math.random() * 0.5 + 0.4,
        isFestiveRed: Math.random() > 0.88,
      };
    });

    let animationFrameId;
    let resumeTimer;
    let isScrolling = false;
    let time = 0;

    const render = () => {
      if (isScrolling || document.hidden) {
        animationFrameId = undefined;
        return;
      }

      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      const windGust = windEnabled
        ? Math.sin(time * 0.7) * 1.8 + 2.4
        : intensity === "blizzard"
        ? 1.5
        : 0.15;

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.swingOffset += f.swingSpeed;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.swingOffset) * 0.5 + windGust * (f.radius * 0.35);

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;

        ctx.beginPath();
        if (f.isFestiveRed) {
          ctx.fillStyle = `rgba(220, 38, 38, ${f.opacity})`;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
          ctx.shadowBlur = 5;
          ctx.shadowColor = "rgba(2, 74, 240, 0.25)";
        }
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      animationFrameId = requestAnimationFrame(render);
    };

    const pauseWhileScrolling = () => {
      isScrolling = true;
      cancelAnimationFrame(animationFrameId);
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        isScrolling = false;
        if (!document.hidden) animationFrameId = requestAnimationFrame(render);
      }, 160);
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(animationFrameId);
      } else if (!isScrolling) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    document.addEventListener("scroll", pauseWhileScrolling, { capture: true, passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);
    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      clearTimeout(resumeTimer);
      document.removeEventListener("scroll", pauseWhileScrolling, true);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", handleResize);
    };
  }, [intensity, windEnabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[60]"
    />
  );
};

/* ================= SNOW CONTROL BUTTONS ================= */
const SnowControls = () => {
  const [snowIntensity, setSnowIntensity] = useState("magical");
  const [windEnabled, setWindEnabled] = useState(false);

  const snowLabels = {
    light: "Light Snow",
    magical: "Magical Snow",
    blizzard: "Blizzard",
    off: "Snow Off",
  };

  const handleCycleSnow = () => {
    const order = ["magical", "blizzard", "light", "off"];
    const next = order[(order.indexOf(snowIntensity) + 1) % order.length];
    setSnowIntensity(next);
  };

  return (
    <>
      {/* Snow Canvas — full screen background */}
      <SnowfallCanvas intensity={snowIntensity} windEnabled={windEnabled} />

      {/* Snow Toggle Button */}
      <button
        type="button"
        onClick={handleCycleSnow}
        title="Change Snowfall Intensity"
        aria-label={`Snowfall intensity: ${snowLabels[snowIntensity]}. Click to change.`}
        className="header-in flex items-center gap-1 px-2.5 h-9 rounded-full text-[11px] font-bold bg-white/90 hover:bg-black text-dark shadow-md transition-all active:scale-95"
      >
        <span
          className={`material-symbols-outlined text-[16px] leading-none ${
            snowIntensity !== "off" ? "animate-spin" : ""
          }`}
          style={{ animationDuration: "8s" }}
        >
          ac_unit
        </span>
        <span className="hidden sm:inline">{snowLabels[snowIntensity]}</span>
      </button>

      {/* Wind Toggle Button */}
      <button
        type="button"
        onClick={() => setWindEnabled((prev) => !prev)}
        title="Toggle Winter Breeze"
        aria-label={windEnabled ? "Disable winter breeze" : "Enable winter breeze"}
        aria-pressed={windEnabled}
        className={`header-in w-9 h-9 rounded-full flex items-center justify-center shadow-md transition-all active:scale-90 ${
          windEnabled
            ? "bg-[#0C831F] text-white ring-2 ring-black/20"
            : "bg-white text-black hover:bg-gray-50"
        }`}
      >
        <span className="material-symbols-outlined text-[18px] leading-none">air</span>
      </button>
    </>
  );
};

export default SnowControls;