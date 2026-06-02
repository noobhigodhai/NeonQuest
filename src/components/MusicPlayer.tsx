import { useEffect, useState } from 'react';
import { Track } from '../types';
import { TRACKS, audioEngine } from '../audioEngine';
import AudioVisualizer from './AudioVisualizer';
import { Play, Pause, SkipForward, SkipBack, Disc, Sliders, VolumeX, Volume2, AudioLines, Sparkles } from 'lucide-react';

interface MusicPlayerProps {
  onTrackChange?: (track: Track) => void;
}

export default function MusicPlayer({ onTrackChange }: MusicPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [curTrackIdx, setCurTrackIdx] = useState(0);
  const [volume, setVolume] = useState(0.4);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  // Custom live synthesizer adjustments
  const [synthType, setSynthType] = useState<'sawtooth' | 'square' | 'triangle'>('sawtooth');
  const [mutedDrums, setMutedDrums] = useState(false);

  const activeTrack = TRACKS[curTrackIdx];

  // Subscribe to audio engine changes
  useEffect(() => {
    audioEngine.registerStateCallback((playing, trackIdx) => {
      setIsPlaying(playing);
      setCurTrackIdx(trackIdx);
      if (onTrackChange) {
        onTrackChange(TRACKS[trackIdx]);
      }
    });

    // Extract analyzer
    setAnalyser(audioEngine.getAnalyser());
    
    // Initial volume sync
    audioEngine.setMusicVolume(volume);
  }, [onTrackChange, volume]);

  const handlePlayPause = () => {
    audioEngine.togglePlayPause();
  };

  const handleNext = () => {
    audioEngine.nextTrack();
  };

  const handlePrev = () => {
    audioEngine.prevTrack();
  };

  const handleTrackSelect = (idx: number) => {
    audioEngine.playTrack(idx);
  };

  const handleVolumeChange = (v: number) => {
    setVolume(v);
    audioEngine.setMusicVolume(v);
  };

  return (
    <div id="neon-music-player" className="w-full max-w-sm bg-black border-2 border-magenta-500 p-5 relative overflow-hidden shadow-[0_0_20px_rgba(255,0,127,0.2)] flex flex-col justify-between">
      
      {/* Glitched scanning backdrop glows (Magenta/Cyan) */}
      <div className="absolute -top-10 -right-10 w-28 h-28 bg-[#ff007f]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-[#00f0ff]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Album Art Cover Card (Pixelated Terminal Screen) */}
      <div className="relative w-full aspect-square overflow-hidden border-2 border-cyan-400 shadow-lg group">
        <img
          src="/src/assets/images/neon_album_cover_1780382018340.png"
          alt="AI Gen Beats Album Cover"
          className={`w-full h-full object-cover transition-transform duration-[4000ms] ease-out select-none brightness-75 ${isPlaying ? 'scale-105 saturate-150' : 'scale-100'}`}
          referrerPolicy="no-referrer"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-90" />

        {/* Floating live badge with active neon color theme */}
        <div className="absolute top-3 left-3 px-2 py-0.5 border border-magenta-500 bg-black backdrop-blur-sm flex items-center gap-1.5 z-10 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ff007f] animate-ping" />
          <span className="text-[9px] tracking-widest font-bold text-magenta-500 uppercase">OSCILLATOR_BANK</span>
        </div>

        {/* Audio lines symbol overlay */}
        <div className="absolute bottom-3 right-3 p-1 border-2 border-cyan-400 bg-black">
          <AudioLines className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
        </div>

        {/* Overlay showing track summary */}
        <div className="absolute bottom-3 left-3 right-12 flex flex-col justify-end font-mono">
          <span className="text-[10px] uppercase tracking-widest text-[#ff007f] font-bold mb-0.5">
            // STATUS: {activeTrack.genre}
          </span>
          <h2 className="text-sm font-bold text-white tracking-widest truncate uppercase text-shadow">
            {activeTrack.title}
          </h2>
          <p className="text-[11px] text-cyan-400 truncate mt-0.5">
            LOADED AT ADDR // {activeTrack.artist}
          </p>
        </div>
      </div>

      {/* Real-time Oscilloscope View */}
      <div className="mt-4">
        <AudioVisualizer analyser={analyser} isPlaying={isPlaying} hue={activeTrack.hue} />
      </div>

      {/* Playback Progress Indicator */}
      <div className="mt-3.5 flex flex-col gap-1 font-mono">
        <div className="w-full bg-zinc-950 h-2 border border-cyan-400/40 p-[1px]">
          <div 
            className="h-full bg-magenta-500 transition-all duration-300" 
            style={{ 
              width: isPlaying ? '100%' : '0%',
              animation: isPlaying ? 'pulse 1.5s infinite' : 'none'
            }} 
          />
        </div>
        <div className="flex items-center justify-between text-[9px] text-[#ff007f] tracking-wider uppercase">
          <span>{isPlaying ? '[TRANSMITTING]' : '[SIGNAL_PENDING]'}</span>
          <span>{activeTrack.duration}</span>
        </div>
      </div>

      {/* Main Controls Console (Magenta / Cyan clashing borders) */}
      <div className="flex items-center justify-between mt-4">
        {/* Skip Back */}
        <button
          onClick={handlePrev}
          className="p-2 border-2 border-cyan-400 bg-zinc-950 hover:bg-cyan-400 text-cyan-400 hover:text-black transition-all cursor-pointer font-bold"
          title="Previous Track"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        {/* Play/Pause Neon Pulse button */}
        <button
          onClick={handlePlayPause}
          className="relative group px-6 py-2 border-2 border-magenta-550 hover:border-cyan-400 bg-[#ff007f] hover:bg-[#00f0ff] text-black font-bold tracking-widest hover:shadow-[0_0_15px_rgba(255,0,127,0.4)] active:scale-95 transition-all outline-none font-mono text-xs uppercase"
          title={isPlaying ? 'Pause Music' : 'Play Music'}
        >
          {isPlaying ? 'PAUSE_DECK' : 'PLAY_DECK'}
        </button>

        {/* Skip Forward */}
        <button
          onClick={handleNext}
          className="p-2 border-2 border-cyan-400 bg-zinc-950 hover:bg-cyan-400 text-cyan-400 hover:text-black transition-all cursor-pointer font-bold"
          title="Next Track"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Mini Volume slider controls */}
      <div id="volume-slider-bar" className="flex items-center gap-2 mt-4 px-1 font-mono text-[10px]">
        <button 
          onClick={() => handleVolumeChange(volume === 0 ? 0.4 : 0)}
          className="text-cyan-400 hover:text-magenta-500 transition-colors"
        >
          {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
          className="w-full accent-[#ff007f] h-1.5 bg-[#030305] border border-cyan-400/40 cursor-pointer appearance-none outline-none"
          title="Adjust Volume"
        />
        <span className="text-[10px] text-cyan-400 font-mono min-w-8 text-right font-bold">
          {Math.round(volume * 100)}%
        </span>
      </div>

      {/* Interactive Cyber Track Catalogs */}
      <div id="track-list" className="mt-4 border-t-2 border-cyan-400/25 pt-3 flex flex-col gap-1.5 font-mono">
        <span className="text-[9px] text-[#ff007f] uppercase tracking-widest px-1 font-bold">[CHIP_MODULES_COUPLED]</span>
        <div className="flex flex-col gap-1 max-h-[140px] overflow-y-auto pr-0.5 scrollbar-thin select-none">
          {TRACKS.map((t, index) => {
            const isCurrent = curTrackIdx === index;
            return (
              <button
                key={t.id}
                onClick={() => handleTrackSelect(index)}
                className={`flex items-center justify-between p-2 text-left transition-all border ${isCurrent ? 'bg-zinc-950 border-magenta-500 text-[#ff007f] shadow-inner' : 'border-transparent hover:bg-cyan-400/10 text-zinc-500 hover:text-cyan-400'}`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div 
                    className="w-5 h-5 border flex items-center justify-center text-[10px] font-bold"
                    style={{ 
                      borderColor: isCurrent ? '#ff007f' : '#27272a',
                      backgroundColor: isCurrent ? 'rgba(255, 0, 127, 0.15)' : 'transparent',
                      color: isCurrent ? '#ff007f' : '#71717a'
                    }}
                  >
                    0{index + 1}
                  </div>
                  <div className="flex flex-col truncate">
                    <span className={`text-[12px] font-semibold truncate uppercase ${isCurrent ? 'text-white' : 'text-zinc-400'}`}>
                      {t.title}
                    </span>
                    <span className="text-[9px] text-zinc-500">{t.bpm} BPM</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 ml-2 shrink-0">
                  {isCurrent && isPlaying ? (
                    <div className="flex gap-0.5 items-end h-2.5 w-3.5 pr-0.5">
                      <span className="w-[2px] bg-magenta-500 h-full animate-pulse" />
                      <span className="w-[2px] bg-magenta-500 h-1/2 animate-pulse" style={{ animationDelay: '0.2s' }} />
                      <span className="w-[2px] bg-magenta-500 h-4/5 animate-pulse" style={{ animationDelay: '0.4s' }} />
                    </div>
                  ) : (
                    <Disc className="w-3 h-3 text-zinc-700" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

    </div>
  );
}
