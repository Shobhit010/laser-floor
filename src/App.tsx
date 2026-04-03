import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, RotateCcw, Trophy, Timer, Zap, Shield, MousePointer2 } from 'lucide-react';

// --- Types & Constants ---

type GameState = 'MENU' | 'PLAYING' | 'GAMEOVER';

interface Point {
  x: number;
  y: number;
}

interface Laser {
  type: 'SWEEP' | 'ROTATE' | 'PULSE' | 'GRID';
  color: string;
  update: (time: number, difficulty: number) => void;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  checkCollision: (player: Point, radius: number, width: number, height: number) => boolean;
}

const COLORS = {
  PLAYER: '#00f2ff',
  LASER_DANGER: '#ff0055',
  LASER_WARNING: '#ffaa00',
  FLOOR: '#0a0a0f',
  GRID: '#1a1a2e',
};

// --- Helper Functions ---

const distanceToLine = (p: Point, a: Point, b: Point) => {
  const l2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  if (l2 === 0) return Math.sqrt((p.x - a.x) ** 2 + (p.y - a.y) ** 2);
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.sqrt((p.x - (a.x + t * (b.x - a.x))) ** 2 + (p.y - (a.y + t * (b.y - a.y))) ** 2);
};

// --- Laser Implementations ---

class SweepingLaser implements Laser {
  type: 'SWEEP' = 'SWEEP';
  color = COLORS.LASER_DANGER;
  phase = Math.random() * Math.PI * 2;
  speed = 0.5 + Math.random() * 0.5;
  vertical = Math.random() > 0.5;
  pos = 0;

  update(time: number, difficulty: number) {
    const dSpeed = 1 + (difficulty - 1) * 0.2;
    this.pos = (Math.sin(time * 0.001 * this.speed * dSpeed + this.phase) + 1) / 2;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    if (this.vertical) {
      const x = this.pos * width;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    } else {
      const y = this.pos * height;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  checkCollision(player: Point, radius: number, width: number, height: number) {
    if (this.vertical) {
      return Math.abs(player.x - this.pos * width) < radius + 2;
    } else {
      return Math.abs(player.y - this.pos * height) < radius + 2;
    }
  }
}

class RotatingLaser implements Laser {
  type: 'ROTATE' = 'ROTATE';
  color = COLORS.LASER_DANGER;
  center: Point;
  angle = Math.random() * Math.PI * 2;
  rotationSpeed = (Math.random() > 0.5 ? 1 : -1) * (0.3 + Math.random() * 0.4);

  constructor(width: number, height: number) {
    this.center = { x: width / 2, y: height / 2 };
  }

  update(time: number, difficulty: number) {
    const dSpeed = 1 + (difficulty - 1) * 0.3;
    this.angle += this.rotationSpeed * 0.02 * dSpeed;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    const length = Math.max(width, height) * 1.5;
    const x2 = this.center.x + Math.cos(this.angle) * length;
    const y2 = this.center.y + Math.sin(this.angle) * length;
    const x1 = this.center.x - Math.cos(this.angle) * length;
    const y1 = this.center.y - Math.sin(this.angle) * length;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  checkCollision(player: Point, radius: number, width: number, height: number) {
    const length = Math.max(width, height) * 1.5;
    const a = {
      x: this.center.x - Math.cos(this.angle) * length,
      y: this.center.y - Math.sin(this.angle) * length
    };
    const b = {
      x: this.center.x + Math.cos(this.angle) * length,
      y: this.center.y + Math.sin(this.angle) * length
    };
    return distanceToLine(player, a, b) < radius + 2;
  }
}

class PulsingLaser implements Laser {
  type: 'PULSE' = 'PULSE';
  color = COLORS.LASER_DANGER;
  vertical: boolean;
  pos: number;
  timer = 0;
  active = false;
  warning = false;

  constructor(width: number, height: number) {
    this.vertical = Math.random() > 0.5;
    this.pos = Math.random();
  }

  update(time: number, difficulty: number) {
    const cycle = 3000 / (1 + (difficulty - 1) * 0.2);
    const t = time % cycle;
    this.warning = t > cycle * 0.6 && t < cycle * 0.8;
    this.active = t >= cycle * 0.8;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number) {
    if (!this.active && !this.warning) return;

    ctx.strokeStyle = this.active ? this.color : COLORS.LASER_WARNING;
    ctx.lineWidth = this.active ? 4 : 1;
    ctx.setLineDash(this.active ? [] : [10, 10]);
    ctx.shadowBlur = this.active ? 20 : 5;
    ctx.shadowColor = ctx.strokeStyle as string;

    ctx.beginPath();
    if (this.vertical) {
      const x = this.pos * width;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    } else {
      const y = this.pos * height;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
  }

  checkCollision(player: Point, radius: number, width: number, height: number) {
    if (!this.active) return false;
    if (this.vertical) {
      return Math.abs(player.x - this.pos * width) < radius + 2;
    } else {
      return Math.abs(player.y - this.pos * height) < radius + 2;
    }
  }
}

class GridLaser implements Laser {
  type: 'GRID' = 'GRID';
  color = COLORS.LASER_DANGER;
  offset = 0;
  spacing = 150;

  update(time: number, difficulty: number) {
    const speed = 1 + (difficulty - 1) * 0.3;
    this.offset = (time * 0.05 * speed) % this.spacing;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.globalAlpha = 0.4;

    ctx.beginPath();
    for (let x = this.offset; x < width; x += this.spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = this.offset; y < height; y += this.spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
  }

  checkCollision(player: Point, radius: number, width: number, height: number) {
    const xMod = (player.x - this.offset) % this.spacing;
    const yMod = (player.y - this.offset) % this.spacing;
    return xMod < radius + 1 || xMod > this.spacing - radius - 1 || 
           yMod < radius + 1 || yMod > this.spacing - radius - 1;
  }
}

// --- Main Component ---

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [difficulty, setDifficulty] = useState(1);
  const [survivalTime, setSurvivalTime] = useState(0);
  const [nearMiss, setNearMiss] = useState(false);
  
  const gameRef = useRef({
    player: { x: 0, y: 0, targetX: 0, targetY: 0, radius: 8 },
    lasers: [] as Laser[],
    lastTime: 0,
    startTime: 0,
    frameId: 0,
    dimensions: { width: 0, height: 0 },
    particles: [] as { x: number, y: number, vx: number, vy: number, life: number, color: string }[]
  });

  const initGame = useCallback(() => {
    const { width, height } = gameRef.current.dimensions;
    gameRef.current.player = {
      x: width / 2,
      y: height / 2,
      targetX: width / 2,
      targetY: height / 2,
      radius: 8
    };
    gameRef.current.lasers = [new SweepingLaser()];
    gameRef.current.particles = [];
    gameRef.current.startTime = performance.now();
    setSurvivalTime(0);
    setDifficulty(1);
    setNearMiss(false);
  }, []);

  const createParticles = (x: number, y: number, color: string, count = 20) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      gameRef.current.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        color
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameState !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    gameRef.current.player.targetX = clientX - rect.left;
    gameRef.current.player.targetY = clientY - rect.top;
  };

  const update = (time: number) => {
    if (gameState !== 'PLAYING') return;

    const dt = time - gameRef.current.lastTime;
    gameRef.current.lastTime = time;

    // Slow motion effect on near miss
    const timeScale = nearMiss ? 0.4 : 1.0;
    const scaledTime = gameRef.current.startTime + (time - gameRef.current.startTime) * timeScale;

    const elapsed = (time - gameRef.current.startTime) / 1000;
    setSurvivalTime(elapsed);
    
    const newDifficulty = 1 + Math.floor(elapsed / 10) * 0.5;
    if (newDifficulty !== difficulty) {
      setDifficulty(newDifficulty);
      if (gameRef.current.lasers.length < Math.min(15, 2 + Math.floor(elapsed / 6))) {
        const type = Math.random();
        const { width, height } = gameRef.current.dimensions;
        if (type > 0.75) gameRef.current.lasers.push(new SweepingLaser());
        else if (type > 0.5) gameRef.current.lasers.push(new RotatingLaser(width, height));
        else if (type > 0.25) gameRef.current.lasers.push(new PulsingLaser(width, height));
        else gameRef.current.lasers.push(new GridLaser());
      }
    }

    const p = gameRef.current.player;
    // Movement also affected by timeScale for consistency
    p.x += (p.targetX - p.x) * 0.15 * timeScale;
    p.y += (p.targetY - p.y) * 0.15 * timeScale;

    // Add to trail
    if (time % 2 === 0) {
      gameRef.current.particles.push({
        x: p.x, y: p.y,
        vx: 0, vy: 0,
        life: 0.5,
        color: COLORS.PLAYER
      });
    }

    let isNearMiss = false;
    for (const laser of gameRef.current.lasers) {
      laser.update(time * timeScale, difficulty);
      
      if (laser.checkCollision({ x: p.x, y: p.y }, p.radius, gameRef.current.dimensions.width, gameRef.current.dimensions.height)) {
        createParticles(p.x, p.y, COLORS.LASER_DANGER, 40);
        setGameState('GAMEOVER');
        setScore(Math.floor(elapsed * 100));
        if (elapsed * 100 > highScore) setHighScore(Math.floor(elapsed * 100));
        return;
      }

      if (laser.checkCollision({ x: p.x, y: p.y }, p.radius + 25, gameRef.current.dimensions.width, gameRef.current.dimensions.height)) {
        isNearMiss = true;
      }
    }
    setNearMiss(isNearMiss);

    gameRef.current.particles = gameRef.current.particles.filter(part => {
      part.x += part.vx;
      part.y += part.vy;
      part.life -= 0.02;
      return part.life > 0;
    });

    draw();
    gameRef.current.frameId = requestAnimationFrame(update);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { width, height } = canvas;
    
    ctx.fillStyle = COLORS.FLOOR;
    ctx.fillRect(0, 0, width, height);

    // Draw Grid
    ctx.strokeStyle = COLORS.GRID;
    ctx.lineWidth = 1;
    const gridSize = 50;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Draw Lasers
    gameRef.current.lasers.forEach(laser => laser.draw(ctx, width, height));

    // Draw Particles
    gameRef.current.particles.forEach(part => {
      ctx.fillStyle = part.color;
      ctx.globalAlpha = part.life;
      ctx.fillRect(part.x, part.y, 3, 3);
    });
    ctx.globalAlpha = 1.0;

    // Draw Player
    const p = gameRef.current.player;
    const playerColor = nearMiss ? '#fff' : COLORS.PLAYER;
    ctx.fillStyle = playerColor;
    ctx.shadowBlur = nearMiss ? 40 : 20;
    ctx.shadowColor = playerColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.shadowBlur = 0;
  };

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
        gameRef.current.dimensions = {
          width: window.innerWidth,
          height: window.innerHeight
        };
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      gameRef.current.lastTime = performance.now();
      gameRef.current.frameId = requestAnimationFrame(update);
    } else {
      cancelAnimationFrame(gameRef.current.frameId);
    }
    return () => cancelAnimationFrame(gameRef.current.frameId);
  }, [gameState]);

  const startGame = () => {
    initGame();
    setGameState('PLAYING');
  };

  return (
    <div className="relative w-full h-screen bg-[#0a0a0f] overflow-hidden font-sans text-white select-none">
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onTouchMove={handleMouseMove}
        className="absolute inset-0 w-full h-full cursor-none"
      />

      {/* HUD */}
      <AnimatePresence>
        {gameState === 'PLAYING' && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-8 left-0 right-0 flex justify-center items-start gap-12 pointer-events-none"
          >
            <div className="flex flex-col items-center">
              <div className="text-xs uppercase tracking-widest text-gray-500 mb-1 flex items-center gap-2">
                <Timer size={14} /> Time
              </div>
              <div className="text-4xl font-mono font-bold text-white">
                {survivalTime.toFixed(2)}s
              </div>
            </div>
            
            <div className="flex flex-col items-center">
              <div className="text-xs uppercase tracking-widest text-gray-500 mb-1 flex items-center gap-2">
                <Zap size={14} /> Difficulty
              </div>
              <div className="text-4xl font-mono font-bold text-[#ff0055]">
                {difficulty.toFixed(1)}x
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Menu Overlay */}
      <AnimatePresence>
        {gameState === 'MENU' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md z-10"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <h1 className="text-8xl font-black italic tracking-tighter mb-4 text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-500">
                LASER FLOOR
              </h1>
              <p className="text-gray-400 max-w-md mx-auto mb-12 text-lg leading-relaxed">
                A high-precision neon survival experience. Navigate the floor, predict patterns, and survive the sweep.
              </p>
              
              <button
                onClick={startGame}
                className="group relative px-12 py-4 bg-white text-black font-bold text-xl rounded-full overflow-hidden transition-all hover:scale-105 active:scale-95"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-[#00f2ff] to-[#ff0055] opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="relative flex items-center gap-3 group-hover:text-white transition-colors">
                  <Play fill="currentColor" /> START SEQUENCE
                </span>
              </button>

              <div className="mt-12 grid grid-cols-3 gap-8 text-sm text-gray-500 uppercase tracking-widest">
                <div className="flex flex-col items-center gap-2">
                  <MousePointer2 size={20} />
                  <span>Precision Control</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <Shield size={20} />
                  <span>Avoid Hazards</span>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <Zap size={20} />
                  <span>Scale Difficulty</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Overlay */}
      <AnimatePresence>
        {gameState === 'GAMEOVER' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-[#ff0055]/10 backdrop-blur-xl z-20"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-center"
            >
              <div className="w-24 h-24 bg-[#ff0055] rounded-full flex items-center justify-center mx-auto mb-8 shadow-[0_0_50px_rgba(255,0,85,0.5)]">
                <Zap size={48} className="text-white" />
              </div>
              <h2 className="text-6xl font-black mb-2 italic">SYSTEM FAILURE</h2>
              <p className="text-gray-400 mb-12 text-xl">Laser impact detected. Sequence terminated.</p>
              
              <div className="flex gap-12 justify-center mb-16">
                <div className="text-center">
                  <div className="text-xs uppercase tracking-widest text-gray-500 mb-1">Final Score</div>
                  <div className="text-5xl font-mono font-bold">{score}</div>
                </div>
                <div className="text-center">
                  <div className="text-xs uppercase tracking-widest text-gray-500 mb-1 flex items-center justify-center gap-2">
                    <Trophy size={14} /> High Score
                  </div>
                  <div className="text-5xl font-mono font-bold text-[#00f2ff]">{highScore}</div>
                </div>
              </div>

              <button
                onClick={startGame}
                className="group relative px-12 py-4 bg-white text-black font-bold text-xl rounded-full overflow-hidden transition-all hover:scale-105 active:scale-95"
              >
                <span className="relative flex items-center gap-3">
                  <RotateCcw /> REBOOT SYSTEM
                </span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decorative Vignette */}
      <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_150px_rgba(0,0,0,0.8)]" />
    </div>
  );
}
