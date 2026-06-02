import { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  hue: number; // Neon Hue selection
}

export default function AudioVisualizer({ analyser, isPlaying, hue }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set high-DPI canvas resolution
    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let animationId: number;
    const bufferLength = analyser ? analyser.frequencyBinCount : 64;
    const dataArray = new Uint8Array(bufferLength);

    // Idle sine wave angle state
    let idleAngle = 0;

    const draw = () => {
      animationId = requestAnimationFrame(draw);

      const width = canvas.getBoundingClientRect().width;
      const height = canvas.getBoundingClientRect().height;
      if (width === 0 || height === 0) return;

      // Clear with slight alpha to create motion trails
      ctx.fillStyle = 'rgba(10, 10, 14, 0.25)';
      ctx.fillRect(0, 0, width, height);

      // Symmetrical neon glow settings - overridden with stark Cyan vs Magenta glitch colors for raw static feedback
      const mainNeonColor = '#00f0ff'; // Cyan
      const accentNeonColor = '#ff007f'; // Magenta
      const glowNeonColor = 'rgba(0, 240, 255, 0.45)';

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);

        ctx.shadowBlur = 10;
        ctx.shadowColor = mainNeonColor;

        // Symmetric frequency visualizer bars
        const barCount = 32;
        const barWidth = (width / barCount) * 0.75;
        const gap = (width / barCount) * 0.25;

        for (let i = 0; i < barCount; i++) {
          // Average symmetric frequencies
          // Map index to a bell curve so middle frequencies are grouped
          const index = Math.round((i < barCount / 2 ? i : barCount - 1 - i) * (bufferLength / (barCount * 1.5)));
          const rawValue = dataArray[index] || 0;
          
          // Boost higher frequencies slightly for visual balance
          const multiplier = 1 + (index / bufferLength) * 0.5;
          const value = rawValue * multiplier;
          
          // Height mapping
          const barHeight = Math.max(4, (value / 255) * (height - 12));

          const x = i * (barWidth + gap) + gap / 2;
          const y = height / 2 - barHeight / 2; // Center-aligned bars

          // Create a dual-color vertical gradient for each bar
          const gradient = ctx.createLinearGradient(x, y, x, y + barHeight);
          gradient.addColorStop(0, mainNeonColor);
          gradient.addColorStop(0.5, accentNeonColor);
          gradient.addColorStop(1, mainNeonColor);

          ctx.fillStyle = gradient;

          // Draw rounded neon capsules
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 4);
          ctx.fill();
        }

        // Add a central horizon wave
        ctx.beginPath();
        ctx.strokeStyle = `hsla(${hue}, 100%, 50%, 0.3)`;
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 0;
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

      } else {
        // --- DRAW RETRO CANDLE SINE WAVE WHEN IDLE/PAUSED ---
        ctx.shadowBlur = 12;
        ctx.shadowColor = mainNeonColor;
        ctx.beginPath();
        ctx.lineWidth = 2.5;

        // Custom cyber-frequency sine wave simulation
        for (let x = 0; x < width; x++) {
          const wave1 = Math.sin(x * 0.02 + idleAngle) * 12;
          const wave2 = Math.cos(x * 0.01 - idleAngle * 0.7) * 6;
          const y = height / 2 + wave1 + wave2;

          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        // Draw secondary cooler back waveform
        ctx.strokeStyle = mainNeonColor;
        ctx.stroke();

        ctx.shadowBlur = 8;
        ctx.shadowColor = accentNeonColor;
        ctx.beginPath();
        ctx.lineWidth = 1;
        for (let x = 0; x < width; x++) {
          const wave1 = Math.sin(x * 0.015 - idleAngle * 1.2) * 8;
          const wave2 = Math.cos(x * 0.03 + idleAngle * 0.4) * 4;
          const y = height / 2 + wave1 + wave2;

          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.strokeStyle = accentNeonColor;
        ctx.stroke();

        idleAngle += 0.04; // Sweep movement velocity
      }

      // Draw subtle grid ambient border at the bottom
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255, 255, 255, 0.02)`;
      ctx.fillRect(0, height - 3, width, 3);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [analyser, isPlaying, hue]);

  return (
    <div id="visualizer-wrapper" className="w-full h-18 relative overflow-hidden border border-cyan-400 bg-black p-0.5">
      <div className="absolute top-1 left-2 pointer-events-none flex items-center gap-1.5">
        <span className="flex h-1.5 w-1.5 relative">
          {isPlaying && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 mr-2" style={{ backgroundColor: '#ff007f' }}></span>
          )}
          <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ backgroundColor: isPlaying ? '#ff007f' : '#71717a' }}></span>
        </span>
        <span className="text-[10px] font-mono tracking-wider uppercase text-cyan-400">
          {isPlaying ? 'Live Synth Waveform' : 'Oscilloscope Mode'}
        </span>
      </div>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
