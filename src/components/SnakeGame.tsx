import { useEffect, useRef, useState } from 'react';
import { GameStatus, Direction, Position } from '../types';
import { audioEngine } from '../audioEngine';
import { Play, Pause, RotateCcw, ShieldCheck, Zap, HelpCircle, Trophy, Volume2, Flame } from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export default function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Core Game State
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('snake_highscore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [status, setStatus] = useState<GameStatus>('IDLE');
  
  // Custom Settings Toggles
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD' | 'CYBER'>('MEDIUM');
  const [wrapAround, setWrapAround] = useState(false);
  const [muteSfx, setMuteSfx] = useState(false);

  // Hidden references to avoid state lag within the game loop
  const stateRef = useRef<{
    snake: Position[];
    direction: Direction;
    nextDirection: Direction;
    food: Position;
    bonusFood: Position | null;
    bonusTimer: number; // 0 to 100 representing life of bonus
    obstacles: Position[];
    particles: Particle[];
    gridWidth: number;
    gridHeight: number;
    score: number;
  }>({
    snake: [
      { x: 10, y: 10 },
      { x: 10, y: 11 },
      { x: 10, y: 12 },
    ],
    direction: 'UP',
    nextDirection: 'UP',
    food: { x: 5, y: 5 },
    bonusFood: null,
    bonusTimer: 0,
    obstacles: [],
    particles: [],
    gridWidth: 20,
    gridHeight: 20,
    score: 0,
  });

  // Calculate speed based on difficulty and score
  const getSpeedMs = () => {
    let base = 120;
    if (difficulty === 'EASY') base = 150;
    if (difficulty === 'MEDIUM') base = 100;
    if (difficulty === 'HARD') base = 75;
    if (difficulty === 'CYBER') base = 50;

    // Speed up slightly based on current score
    const speedUpPct = Math.min(0.4, score * 0.015); // max 40% speed-up
    return Math.floor(base * (1 - speedUpPct));
  };

  // Sync SFX state directly with audioEngine
  useEffect(() => {
    audioEngine.setSfxVolume(muteSfx ? 0 : 0.4);
  }, [muteSfx]);

  // Adjust background music tempo dynamically according to game difficulty + speed!
  useEffect(() => {
    if (status === 'PLAYING') {
      let speedFactor = 1.0;
      if (difficulty === 'MEDIUM') speedFactor = 1.08;
      if (difficulty === 'HARD') speedFactor = 1.2;
      if (difficulty === 'CYBER') speedFactor = 1.35;
      
      const scoreBonus = Math.min(0.2, score * 0.008);
      audioEngine.setSpeedMultiplier(speedFactor + scoreBonus);
    } else {
      audioEngine.setSpeedMultiplier(1.0);
    }
  }, [status, difficulty, score]);

  // Initialize Game Loops
  useEffect(() => {
    let lastTime = 0;
    let accumulatedTime = 0;
    let animationFrameId: number;

    const generateFoodPosition = (): Position => {
      const { snake, gridWidth, gridHeight } = stateRef.current;
      let newFood: Position;
      let isOnSnake = true;

      while (isOnSnake) {
        newFood = {
          x: Math.floor(Math.random() * gridWidth),
          y: Math.floor(Math.random() * gridHeight),
        };
        isOnSnake = snake.some((seg) => seg.x === newFood.x && seg.y === newFood.y);
      }
      return newFood!;
    };

    const generateBonusFoodPosition = (): Position | null => {
      const { snake, food, gridWidth, gridHeight } = stateRef.current;
      // 20% chance of spawning bonus food if not already exists
      if (Math.random() > 0.25) return null;

      let newBonus: Position;
      let isOnSnake = true;

      while (isOnSnake) {
        newBonus = {
          x: Math.floor(Math.random() * gridWidth),
          y: Math.floor(Math.random() * gridHeight),
        };
        isOnSnake = 
          snake.some((seg) => seg.x === newBonus.x && seg.y === newBonus.y) ||
          (food.x === newBonus.x && food.y === newBonus.y);
      }
      return newBonus!;
    };

    // Keyboard controls handler
    const handleKeyDown = (e: KeyboardEvent) => {
      const currentDir = stateRef.current.direction;
      let nextDir = stateRef.current.nextDirection;

      if (['ArrowUp', 'KeyW'].includes(e.code) && currentDir !== 'DOWN') {
        nextDir = 'UP';
        e.preventDefault();
      } else if (['ArrowDown', 'KeyS'].includes(e.code) && currentDir !== 'UP') {
        nextDir = 'DOWN';
        e.preventDefault();
      } else if (['ArrowLeft', 'KeyA'].includes(e.code) && currentDir !== 'RIGHT') {
        nextDir = 'LEFT';
        e.preventDefault();
      } else if (['ArrowRight', 'KeyD'].includes(e.code) && currentDir !== 'LEFT') {
        nextDir = 'RIGHT';
        e.preventDefault();
      } else if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      }
      
      stateRef.current.nextDirection = nextDir;
    };

    window.addEventListener('keydown', handleKeyDown);

    // Render & Physics Loop
    const gameTick = (timestamp: number) => {
      if (!lastTime) lastTime = timestamp;
      const deltaTime = timestamp - lastTime;
      lastTime = timestamp;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const scale = canvas.width / stateRef.current.gridWidth;

      if (status === 'PLAYING') {
        accumulatedTime += deltaTime;
        const currentSpeed = getSpeedMs();

        // Standard fixed game step updates
        if (accumulatedTime >= currentSpeed) {
          accumulatedTime = 0;
          updatePhysics(generateFoodPosition, generateBonusFoodPosition);
        }
      }

      // Update and prune visual particles independently for smooth 60fps animations
      updateParticles();

      // Render Canvas
      drawCanvas(ctx, scale);

      animationFrameId = requestAnimationFrame(gameTick);
    };

    animationFrameId = requestAnimationFrame(gameTick);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [status, difficulty, wrapAround, score]);

  const updatePhysics = (generateFood: () => Position, generateBonus: () => Position | null) => {
    const state = stateRef.current;
    
    // Lock in direction change
    state.direction = state.nextDirection;

    // Trigger visual ticks on every move
    audioEngine.triggerSFX('move');

    // Calc head movement
    const head = { ...state.snake[0] };
    switch (state.direction) {
      case 'UP': head.y -= 1; break;
      case 'DOWN': head.y += 1; break;
      case 'LEFT': head.x -= 1; break;
      case 'RIGHT': head.x += 1; break;
    }

    // Border Collision Checks
    if (wrapAround) {
      if (head.x < 0) head.x = state.gridWidth - 1;
      if (head.x >= state.gridWidth) head.x = 0;
      if (head.y < 0) head.y = state.gridHeight - 1;
      if (head.y >= state.gridHeight) head.y = 0;
    } else {
      if (head.x < 0 || head.x >= state.gridWidth || head.y < 0 || head.y >= state.gridHeight) {
        triggerGameOver();
        return;
      }
    }

    // Self Collision Checks
    if (state.snake.some((seg) => seg.x === head.x && seg.y === head.y)) {
      triggerGameOver();
      return;
    }

    // Insert new head at front
    state.snake.unshift(head);

    // Eating Regular Food check
    let ateFood = false;
    if (head.x === state.food.x && head.y === state.food.y) {
      ateFood = true;
      audioEngine.triggerSFX('eat');
      
      const nextScore = state.score + 10;
      state.score = nextScore;
      setScore(nextScore);

      // Save highscore immediately
      if (nextScore > highScore) {
        setHighScore(nextScore);
        localStorage.setItem('snake_highscore', nextScore.toString());
      }

      // Create burst particle effect at food coordinate
      createParticleExplosion(state.food.x, state.food.y, '#ff007f'); // Magenta glitches
      state.food = generateFood();

      // Ambiently try to check spawning bonus food
      if (!state.bonusFood) {
        const bonusInfo = generateBonus();
        if (bonusInfo) {
          state.bonusFood = bonusInfo;
          state.bonusTimer = 100; // full charge
        }
      }
    }

    // Eating Bonus food check
    if (state.bonusFood && head.x === state.bonusFood.x && head.y === state.bonusFood.y) {
      ateFood = true;
      audioEngine.triggerSFX('levelUp');
      
      const bonusWorth = Math.round(state.bonusTimer * 0.5) + 15; // Speed multiplier scoring
      const nextScore = state.score + bonusWorth;
      state.score = nextScore;
      setScore(nextScore);

      if (nextScore > highScore) {
        setHighScore(nextScore);
        localStorage.setItem('snake_highscore', nextScore.toString());
      }

      createParticleExplosion(state.bonusFood.x, state.bonusFood.y, '#00f0ff', 25); // Cyan electric feedback
      state.bonusFood = null;
      state.bonusTimer = 0;
    }

    // Decay bonus timer
    if (state.bonusFood) {
      state.bonusTimer -= 2.2; // roughly decays in 4.5 seconds
      if (state.bonusTimer <= 0) {
        state.bonusFood = null;
        state.bonusTimer = 0;
      }
    }

    // If we didn't eat any food during this step, prune tail to move snake forward
    if (!ateFood) {
      state.snake.pop();
    }
  };

  const updateParticles = () => {
    const state = stateRef.current;
    state.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.life += 1;
      p.alpha = 1 - p.life / p.maxLife;
    });

    state.particles = state.particles.filter((p) => p.life < p.maxLife);
  };

  const createParticleExplosion = (gridX: number, gridY: number, color: string, count = 12) => {
    const particles = stateRef.current.particles;
    
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.05 + Math.random() * 0.12;
      particles.push({
        x: gridX + 0.5, // Center offset
        y: gridY + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 1.5 + Math.random() * 2.5,
        alpha: 1,
        life: 0,
        maxLife: 20 + Math.floor(Math.random() * 25),
      });
    }
  };

  const triggerGameOver = () => {
    audioEngine.triggerSFX('crash');
    setStatus('GAME_OVER');
  };

  const resetGame = () => {
    audioEngine.setSpeedMultiplier(1.0);
    stateRef.current = {
      snake: [
        { x: 10, y: 5 },
        { x: 10, y: 6 },
        { x: 10, y: 7 },
      ],
      direction: 'UP',
      nextDirection: 'UP',
      food: { x: 5, y: 15 },
      bonusFood: null,
      bonusTimer: 0,
      obstacles: [],
      particles: [],
      gridWidth: 20,
      gridHeight: 20,
      score: 0,
    };
    setScore(0);
    setStatus('PLAYING');
  };

  const togglePlayPause = () => {
    if (status === 'PLAYING') {
      setStatus('PAUSED');
    } else if (status === 'PAUSED' || status === 'IDLE') {
      setStatus('PLAYING');
    } else if (status === 'GAME_OVER') {
      resetGame();
    }
  };

  const triggerVirtualInput = (dir: Direction) => {
    if (status !== 'PLAYING') return;
    const currentDir = stateRef.current.direction;
    if (dir === 'UP' && currentDir !== 'DOWN') stateRef.current.nextDirection = 'UP';
    if (dir === 'DOWN' && currentDir !== 'UP') stateRef.current.nextDirection = 'DOWN';
    if (dir === 'LEFT' && currentDir !== 'RIGHT') stateRef.current.nextDirection = 'LEFT';
    if (dir === 'RIGHT' && currentDir !== 'LEFT') stateRef.current.nextDirection = 'RIGHT';
  };

  const drawCanvas = (ctx: CanvasRenderingContext2D, scale: number) => {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    
    // Clear background
    ctx.clearRect(0, 0, width, height);

    // Draw grid subtle line mesh for full retro virtual arcade environment (Cyan)
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.045)';
    ctx.lineWidth = 1;
    
    for (let i = 0; i < stateRef.current.gridWidth; i++) {
      ctx.beginPath();
      ctx.moveTo(i * scale, 0);
      ctx.lineTo(i * scale, height);
      ctx.stroke();
    }
    for (let j = 0; j < stateRef.current.gridHeight; j++) {
      ctx.beginPath();
      ctx.moveTo(0, j * scale);
      ctx.lineTo(width, j * scale);
      ctx.stroke();
    }

    // DRAW WALL OR BORDER GLOW IF ACTIVE (Jarring contrasts: Cyan / Magenta boundary warnings)
    if (!wrapAround) {
      ctx.strokeStyle = 'rgba(255, 0, 127, 0.4)';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, width, height);
    } else {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, width, height);
    }

    // --- DRAW REGULAR FOOD (Neon Magenta Core with glowing trail) ---
    const { food, bonusFood, bonusTimer, snake, particles } = stateRef.current;
    
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#ff007f';
    ctx.fillStyle = '#ff007f';
    
    ctx.beginPath();
    // Square pixel chunk shape instead of round sphere for raw chiptunes look
    const foodMargin = scale * 0.15;
    ctx.rect(food.x * scale + foodMargin, food.y * scale + foodMargin, scale - foodMargin * 2, scale - foodMargin * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // --- DRAW BONUS ATOM FOOD (Glowing Electric Cyan-White Rings) ---
    if (bonusFood) {
      const pulseRadius = scale * 0.45 + Math.sin(Date.now() * 0.012) * scale * 0.08;
      
      // Outer neon Cyan shield ring
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#00f0ff';
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc((bonusFood.x + 0.5) * scale, (bonusFood.y + 0.5) * scale, pulseRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner glowing core (White-Cyan clash)
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#00f0ff';
      ctx.beginPath();
      ctx.arc((bonusFood.x + 0.5) * scale, (bonusFood.y + 0.5) * scale, scale * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // --- DRAW PARTICLES ---
    particles.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.shadowBlur = p.alpha * 12;
      ctx.shadowColor = p.color;
      
      ctx.beginPath();
      // Draw pixelated particle squares
      ctx.fillRect(p.x * scale - p.size / 2, p.y * scale - p.size / 2, p.size, p.size);
    });
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;

    // --- DRAW GLITCHED CHROMATIC SNAKE (Magenta Head with Cyan body segment trails!) ---
    snake.forEach((segment, index) => {
      const isHead = index === 0;
      
      if (isHead) {
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#ff007f'; // Jarring Magenta Glow Head
        ctx.fillStyle = '#ff007f';
      } else {
        ctx.shadowBlur = 10;
        // Fade Cyan gradient down the segment snake tail
        const alpha = Math.max(0.35, 1 - index / snake.length);
        ctx.shadowColor = 'rgba(0, 240, 255, 0.6)';
        ctx.fillStyle = `rgba(0, 240, 255, ${alpha})`;
      }

      // Stark square pixelated blocks
      const sizeMargin = scale * 0.1;
      const x = segment.x * scale + sizeMargin;
      const y = segment.y * scale + sizeMargin;
      const itemW = scale - sizeMargin * 2;
      const itemH = scale - sizeMargin * 2;
      
      ctx.beginPath();
      ctx.rect(x, y, itemW, itemH);
      ctx.fill();

      // Draw piercing terminal light blue eyes on the magenta head
      if (isHead) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff'; // stark white eyes
        
        const eyeSize = scale * 0.16;
        const offset = scale * 0.2;

        const dir = stateRef.current.direction;
        if (dir === 'UP' || dir === 'DOWN') {
          ctx.fillRect(x + offset, y + scale / 2 - eyeSize / 2, eyeSize, eyeSize);
          ctx.fillRect(x + itemW - offset - eyeSize, y + scale / 2 - eyeSize / 2, eyeSize, eyeSize);
        } else {
          ctx.fillRect(x + scale / 2 - eyeSize / 2, y + offset, eyeSize, eyeSize);
          ctx.fillRect(x + scale / 2 - eyeSize / 2, y + itemH - offset - eyeSize, eyeSize, eyeSize);
        }
      }
    });

    ctx.shadowBlur = 0;
  };

  return (
    <div id="snake-game-view" className="flex flex-col items-center w-full max-w-lg bg-black border-2 border-cyan-400 p-5 relative overflow-hidden shadow-[0_0_20px_rgba(0,240,255,0.2)]">
      
      {/* Glitched scanning backdrop glows (Magenta/Cyan) */}
      <div className="absolute -top-12 -left-12 w-32 h-32 bg-[#ff007f]/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-[#00f0ff]/15 rounded-full blur-3xl pointer-events-none animate-pulse" style={{ animationDelay: '0.5s' }} />

      {/* Cybernetic Game Stats Header */}
      <div className="w-full flex items-center justify-between mb-4 border-b-2 border-cyan-400/30 pb-3 z-10 font-mono">
        <div className="flex flex-col">
          <div className="flex items-center gap-1">
            <span className="text-[11px] tracking-widest text-[#ff007f] uppercase font-bold animate-pulse">[MATRIX ENGINE RUNNING]</span>
          </div>
          <div className="font-bold text-xl text-white flex items-baseline gap-1.5 uppercase">
            SCORE: <span className="text-cyan-400 text-2xl font-mono glitch-text">{score}</span>
          </div>
        </div>

        {/* Bonus Progress Bar indicator (Magenta/Cyan themed) */}
        {stateRef.current.bonusFood && (
          <div className="flex-1 max-w-[110px] mx-4 flex flex-col items-center">
            <span className="text-[9px] font-mono text-cyan-400 uppercase tracking-tight animate-pulse mb-1">⚡ STACK BOOST</span>
            <div className="w-full bg-zinc-950 h-2 border border-cyan-400/40 p-[1px]">
              <div 
                className="bg-magenta-500 h-full transition-all duration-75" 
                style={{ width: `${stateRef.current.bonusTimer}%` }} 
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] uppercase font-mono tracking-wider">
              <Trophy className="w-3.5 h-3.5 text-magenta-500" />
              <span>TERMINAL RECORD</span>
            </div>
            <span className="font-mono text-white font-bold text-base">{highScore}</span>
          </div>
        </div>
      </div>

      {/* Snake Canvas Play Area with Raw Frame Grid borders */}
      <div className="w-full relative aspect-square bg-[#030305] overflow-hidden border-2 border-magenta-500/80 shadow-inner flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={400}
          height={400}
          onClick={togglePlayPause}
          className={`w-full h-full block cursor-pointer transition-all duration-300 ${status !== 'PLAYING' ? 'brightness-40 filter blur-[1.5px]' : ''}`}
        />

        {/* Overlays / Glitched Menus */}
        {status === 'IDLE' && (
          <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20">
            <div className="p-4 border-2 border-cyan-400 bg-black mb-3 animate-ping" style={{ animationDuration: '3s' }}>
              <Play className="w-8 h-8 text-cyan-400 fill-current" />
            </div>
            <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-magenta-500 tracking-wider font-mono glitch-text uppercase">
              INITIALIZE SNAKE PROTOCOL
            </h3>
            <p className="text-[11px] font-mono text-zinc-500 max-w-[280px] mt-2.5 leading-relaxed">
              OPERANT DIRECTIVE: DIRECT COORD BLOCK THROUGH SCATTERED CYBER CHIPSETS. DO NOT COLLIDE WITH BOUNDARY SEGMENTS.
            </p>
            <button
              id="start-game-btn"
              onClick={resetGame}
              className="mt-6 px-6 py-2 border-2 border-cyan-400 hover:border-magenta-500 bg-cyan-400 text-black hover:text-white hover:bg-black font-semibold text-xs tracking-widest uppercase transition-all duration-300 font-mono shadow-[0_0_15px_rgba(0,240,255,0.3)]"
            >
              RUN_INTERFACE.EXE
            </button>
          </div>
        )}

        {status === 'PAUSED' && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6 z-20">
            <h3 className="text-2xl font-bold text-[#ff007f] tracking-widest uppercase glitch-text">INTERRUPT_SIGNAL</h3>
            <p className="text-[10px] text-cyan-400/80 tracking-widest uppercase mt-1">OPERATOR SUSPEND STATE INITIATED</p>
            <button
              id="resume-game-btn"
              onClick={() => setStatus('PLAYING')}
              className="mt-5 px-5 py-2 border-2 border-cyan-400 bg-zinc-950 text-cyan-400 text-xs font-mono tracking-widest uppercase hover:bg-cyan-400 hover:text-black transition-all"
            >
              RESUME_LINE
            </button>
          </div>
        )}

        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20 animate-fade-in">
            <span className="text-[11px] font-mono text-magenta-500 tracking-widest uppercase mb-1 font-bold animate-pulse">! CORE OVERFLOW WARNING !</span>
            <h3 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-magenta-500 to-red-600 tracking-tighter uppercase glitch-text">VECTOR OVERRIDE</h3>
            
            <div className="my-5 w-full max-w-[260px] bg-zinc-950 border-2 border-magenta-500 p-3 flex flex-col gap-1.5 font-mono text-xs">
              <div className="flex justify-between border-b border-[#ff007f]/20 pb-1">
                <span className="text-zinc-500">CYBER_SCORE:</span>
                <span className="text-cyan-400 font-bold">{score}</span>
              </div>
              <div className="flex justify-between font-bold text-white">
                <span className="text-zinc-500">MAX_RECORD:</span>
                <span className="text-yellow-400">{highScore}</span>
              </div>
            </div>

            <button
              id="retry-game-btn"
              onClick={resetGame}
              className="px-6 py-2.5 bg-[#ff007f] hover:bg-black text-white hover:text-cyan-400 border-2 border-magenta-500 hover:border-cyan-400 font-bold text-xs tracking-widest uppercase transition-all flex items-center gap-2 font-mono shadow-[0_0_15px_rgba(255,0,127,0.4)]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> BOOT_GRID.CMD
            </button>
          </div>
        )}
      </div>

      {/* Controller Controls: Difficulty Setting and D-Pad */}
      <div id="virtual-dpad" className="w-full flex justify-between items-center mt-5 gap-4">
        
        {/* Difficulties */}
        <div className="flex flex-col gap-2.5 text-xs">
          <div className="flex flex-col gap-1 text-[11px]">
            <span className="text-cyan-400 font-mono text-[10px] uppercase tracking-wider font-bold">&gt;_ FREQUENCY DIFFICULTY</span>
            <div className="flex border-2 border-cyan-400/40 bg-zinc-950/60 p-0.5 rounded font-mono">
              {(['EASY', 'MEDIUM', 'HARD', 'CYBER'] as const).map((diff) => (
                <button
                  key={diff}
                  onClick={() => setDifficulty(diff)}
                  className={`px-2 py-1 text-[9px] font-bold tracking-wider transition-all rounded ${difficulty === diff ? 'bg-magenta-500 text-white shadow-inner' : 'text-zinc-500 hover:text-[#00f0ff]'}`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Wall wrap setting */}
          <div className="flex items-center justify-between border-2 border-cyan-400/20 bg-zinc-950/50 px-3 py-1.5 rounded text-[11px]">
            <span className="text-zinc-400 font-mono uppercase tracking-tight">[GRID TYPE]</span>
            <button
              onClick={() => setWrapAround(!wrapAround)}
              className={`ml-3 px-2 py-0.5 rounded text-[9px] font-mono font-bold transition-all ${wrapAround ? 'bg-cyan-400/20 text-cyan-400 border border-cyan-400' : 'bg-magenta-500/20 text-magenta-500 border border-magenta-500'}`}
            >
              {wrapAround ? 'WRAP_ON' : 'DEATH_LIMIT'}
            </button>
          </div>
        </div>

        {/* Cyber terminal D-PAD (Cyan Border contrasts Magenta accents) */}
        <div className="relative w-28 h-28 flex items-center justify-center font-mono">
          <button
            onClick={() => triggerVirtualInput('UP')}
            className="absolute top-0 w-8 h-8 bg-zinc-950 hover:bg-[#ff007f] text-cyan-400 hover:text-white border-2 border-cyan-400 flex items-center justify-center font-bold active:bg-[#00f0ff] transition-all"
            aria-label="Dir Up"
          >
            W
          </button>
          <button
            onClick={() => triggerVirtualInput('LEFT')}
            className="absolute left-0 w-8 h-8 bg-zinc-950 hover:bg-[#ff007f] text-cyan-400 hover:text-white border-2 border-cyan-400 flex items-center justify-center font-bold active:bg-[#00f0ff] transition-all"
            aria-label="Dir Left"
          >
            A
          </button>
          {/* Pause button */}
          <button
            onClick={togglePlayPause}
            className="w-8 h-8 rounded-full bg-zinc-950 border-2 border-[#ff007f] hover:border-[#00f0ff] flex items-center justify-center transition-all cursor-pointer animate-pulse"
            aria-label="Pause Unpause Game"
          >
            {status === 'PLAYING' ? <Pause className="w-3.5 h-3.5 text-[#ff007f]" /> : <Play className="w-3.5 h-3.5 text-cyan-400 ml-0.5" />}
          </button>
          <button
            onClick={() => triggerVirtualInput('RIGHT')}
            className="absolute right-0 w-8 h-8 bg-zinc-950 hover:bg-[#ff007f] text-cyan-400 hover:text-white border-2 border-cyan-400 flex items-center justify-center font-bold active:bg-[#00f0ff] transition-all"
            aria-label="Dir Right"
          >
            D
          </button>
          <button
            onClick={() => triggerVirtualInput('DOWN')}
            className="absolute bottom-0 w-8 h-8 bg-zinc-950 hover:bg-[#ff007f] text-cyan-400 hover:text-white border-2 border-cyan-400 flex items-center justify-center font-bold active:bg-[#00f0ff] transition-all"
            aria-label="Dir Down"
          >
            S
          </button>
        </div>
      </div>

      {/* Info Footnote log lines */}
      <div className="w-full flex items-center justify-between mt-4 border-t-2 border-cyan-400/25 pt-3 text-[10px] text-zinc-500 font-mono uppercase">
        <span className="flex items-center gap-1">
          &gt;_ DRIVERS LOADED: [WASD_KEYS]
        </span>
        <button 
          onClick={() => setMuteSfx(!muteSfx)} 
          className="flex items-center gap-1 text-cyan-400 hover:text-magenta-500 font-bold transition-colors"
        >
          <Volume2 className="w-3.5 h-3.5" /> {muteSfx ? 'SFX: SILENCED' : 'SFX: BROADCAST'}
        </button>
      </div>

    </div>
  );
}

