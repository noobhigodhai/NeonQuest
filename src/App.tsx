/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import MusicPlayer from './components/MusicPlayer';
import SnakeGame from './components/SnakeGame';
import { Track } from './types';
import { TRACKS } from './audioEngine';
import { Radio, AlertTriangle, Terminal, ShieldX, Binary } from 'lucide-react';

export default function App() {
  const [activeTrack, setActiveTrack] = useState<Track>(TRACKS[0]);
  const [systime, setSystime] = useState<string>('');

  // Suffix live clock tracking
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setSystime(now.toISOString().substring(11, 19) + ' [SYS_TICK]');
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleTrackChange = (track: Track) => {
    setActiveTrack(track);
  };

  return (
    <div className="min-h-screen bg-[#030305] text-zinc-100 flex flex-col relative overflow-x-hidden selection:bg-magenta-500 selection:text-white font-mono crt-overlay flicker-anim">
      
      {/* Heavy CRT Terminal scanline effect overlay patterns */}
      <div className="pointer-events-none absolute inset-0 bg-zinc-950/10 z-50 mix-blend-overlay" />
      
      {/* Glitched noise grid background */}
      <div 
        className="absolute inset-0 bg-[linear-gradient(rgba(255,0,127,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,240,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" 
      />

      {/* Jarring static hot-spot glows (Magenta vs Cyan) */}
      <div 
        className="absolute top-1/4 left-1/3 w-[35vw] h-[35vw] rounded-full blur-[140px] opacity-15 mix-blend-difference pointer-events-none transition-all duration-[600ms]"
        style={{ backgroundColor: '#ff007f' }}
      />
      <div 
        className="absolute bottom-1/4 right-1/3 w-[35vw] h-[35vw] rounded-full blur-[140px] opacity-15 mix-blend-difference pointer-events-none transition-all duration-[600ms]"
        style={{ backgroundColor: '#00f0ff' }}
      />

      {/* Cryptic Cybernetic Operator Header */}
      <header className="border-b-2 border-magenta-500 bg-black/90 p-4 z-40 relative">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          <div className="flex items-center gap-3">
            <div className="p-2 border-2 border-cyan-400 bg-zinc-950 text-cyan-400 flex items-center justify-center animate-pulse">
              <Radio className="w-5 h-5" />
            </div>
            
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-2xl tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-white to-magenta-500 glitch-text uppercase">
                  SNAKE PROTOCOL: v0.84
                </h1>
                <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-[#ff007f] bg-[#ff007f]/10 border border-[#ff007f]/40 uppercase animate-pulse">
                  UNSTABLE_SYNTH
                </span>
              </div>
              <p className="text-[10px] text-cyan-400/80 uppercase tracking-widest">
                CRITICAL WARNING: live loop output may trigger screen tearing.
              </p>
            </div>
          </div>

          {/* Machine Telemetry Feed */}
          <div className="flex items-center gap-4 text-[11px] text-zinc-400 font-mono">
            <div className="hidden md:flex flex-col items-end text-right border-r border-[#ff007f]/25 pr-4 text-[10px]">
              <span className="text-zinc-500 uppercase tracking-widest">[GRID STATUS]</span>
              <span className="text-magenta-500 font-bold uppercase tracking-tight flex items-center gap-1 mt-0.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#ff007f]" /> SECTOR_CORRUPTED_A9
              </span>
            </div>
            <div className="flex flex-col sm:items-end">
              <span className="text-zinc-650 uppercase tracking-widest">[EPOCH SECS]</span>
              <span className="text-cyan-400 font-bold tracking-wider">{systime || '00:00:00 [SYS_ERR]'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Glitch Workspace Matrix */}
      <main className="flex-1 max-w-7xl mx-auto px-4 py-8 flex flex-col items-center justify-center gap-8 w-full z-10">
        
        <div className="w-full flex flex-col lg:flex-row items-center lg:items-start justify-center gap-8 xl:gap-12">
          
          {/* Module 1: Synthesizer Deck */}
          <div className="w-full lg:w-auto shrink-0 flex justify-center">
            <MusicPlayer onTrackChange={handleTrackChange} />
          </div>

          {/* Module 2: The Grid Arena */}
          <div className="w-full lg:flex-1 max-w-lg flex justify-center">
            <SnakeGame />
          </div>

        </div>

        {/* Cryptic system logs dashboard at bottom */}
        <div className="w-full max-w-4xl bg-black border-2 border-cyan-400/30 p-5 mt-4 text-xs text-zinc-400 leading-relaxed grid md:grid-cols-3 gap-6 relative">
          
          <div className="absolute top-0 right-4 -translate-y-1/2 bg-black px-2 text-[#ff007f] font-bold text-[9px] border border-magenta-500">
            SYSTEM_DEGRADATION // LOG
          </div>

          <div className="flex flex-col gap-1.5">
            <h4 className="font-semibold text-cyan-400 flex items-center gap-1.5 uppercase">
              <span className="text-magenta-500">&gt;</span> COUPLING ACTIVE
            </h4>
            <p className="text-zinc-500 text-[11px]">
              Physical segment density scales hardware clocking frequencies. Play velocity increases dynamic output rate sequentially.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h4 className="font-semibold text-cyan-400 flex items-center gap-1.5 uppercase">
              <span className="text-magenta-500">&gt;</span> SIGNAL GENERATION
            </h4>
            <p className="text-zinc-500 text-[11px]">
              Oscillating square waves generated in high-impedance memory banks. Avoid continuous full-scale audio gain exposure.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h4 className="font-semibold text-cyan-400 flex items-center gap-1.5 uppercase">
              <span className="text-magenta-500">&gt;</span> ERROR HANDLING
            </h4>
            <p className="text-zinc-500 text-[11px]">
              In case of screen flickering or audio corruption, initialize direct hardware bypass using REBOOT SECTOR commands.
            </p>
          </div>
        </div>

      </main>

      {/* Retro-Futurist Static Footer */}
      <footer className="border-t-2 border-cyan-400/20 bg-black/95 py-4 text-center text-[10px] text-zinc-600 font-mono flex items-center justify-center gap-1">
        <span>[OPERATOR_ADMIN_SPECKER] // SECURITY CLEARANCE A // ALLOCATED ADDR 0xF84B9A</span>
      </footer>

    </div>
  );
}

