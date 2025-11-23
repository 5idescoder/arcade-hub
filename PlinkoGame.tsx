
import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { useCoinSystem } from '../../context/CoinContext';
import GlassButton from '../ui/GlassButton';

type RiskLevel = 'Low' | 'Medium' | 'High';

interface Ball {
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    value: number;
    color: string;
    trail: {x: number, y: number}[];
    isFinished: boolean;
}

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    color: string;
    size: number;
}

// Standard Plinko Multipliers (Approximated for gameplay balance)
const MULTIPLIER_DATA: Record<number, Record<RiskLevel, number[]>> = {
    8: {
        Low: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
        Medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
        High: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29]
    },
    9: {
        Low: [5.6, 2, 1.6, 1, 0.7, 0.7, 1, 1.6, 2, 5.6],
        Medium: [18, 4, 1.7, 0.9, 0.5, 0.5, 0.9, 1.7, 4, 18],
        High: [43, 7, 2, 0.6, 0.2, 0.2, 0.6, 2, 7, 43]
    },
    10: {
        Low: [8.9, 3, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 3, 8.9],
        Medium: [22, 5, 2, 1.4, 0.6, 0.4, 0.6, 1.4, 2, 5, 22],
        High: [76, 10, 3, 0.9, 0.3, 0.2, 0.3, 0.9, 3, 10, 76]
    },
    11: {
        Low: [8.4, 3, 1.9, 1.3, 1, 0.7, 0.7, 1, 1.3, 1.9, 3, 8.4],
        Medium: [24, 6, 3, 1.8, 0.7, 0.5, 0.5, 0.7, 1.8, 3, 6, 24],
        High: [120, 14, 5.2, 1.4, 0.4, 0.2, 0.2, 0.4, 1.4, 5.2, 14, 120]
    },
    12: {
        Low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
        Medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
        High: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170]
    },
    13: {
        Low: [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7, 0.9, 1.2, 1.9, 3, 4, 8.1],
        Medium: [43, 13, 6, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 6, 13, 43],
        High: [260, 37, 11, 4, 1, 0.2, 0.2, 0.2, 1, 4, 11, 37, 260]
    },
    14: {
        Low: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5, 1, 1.1, 1.3, 1.4, 1.9, 4, 7.1],
        Medium: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2, 0.5, 1, 1.9, 4, 7, 15, 58],
        High: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2, 0.2, 0.3, 1.9, 5, 18, 56, 420]
    },
    15: {
        Low: [15, 8, 3, 2, 1.5, 1.1, 1, 0.7, 0.7, 1, 1.1, 1.5, 2, 3, 8, 15],
        Medium: [88, 18, 11, 5, 3, 1.3, 0.5, 0.3, 0.5, 1.3, 3, 5, 11, 18, 88],
        High: [620, 83, 27, 8, 3, 0.5, 0.2, 0.2, 0.2, 0.5, 3, 8, 27, 83, 620]
    },
    16: {
        Low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
        Medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
        High: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000]
    }
};

// Ball Colors based on Risk
const BALL_COLORS: Record<RiskLevel, string> = {
    Low: '#4ade80',   // Green
    Medium: '#fbbf24', // Amber
    High: '#ef4444'    // Red
};

const PlinkoGame: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { canBet, subtractCoins, addCoins, currencyMode } = useCoinSystem();
    
    // Game Settings
    const [bet, setBet] = useState(10);
    const [rows, setRows] = useState(16);
    const [risk, setRisk] = useState<RiskLevel>('Medium');
    const [autoMode, setAutoMode] = useState(false);
    
    // Game State
    const [history, setHistory] = useState<number[]>([]);
    const [feedback, setFeedback] = useState('');
    const currencySymbol = currencyMode === 'fun' ? 'FC' : 'RC';
    
    // Refs for loop
    const ballsRef = useRef<Ball[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const lastAutoDropRef = useRef(0);
    const animationRef = useRef<number>();
    const glowingPegRef = useRef<{r: number, c: number, life: number}[]>([]);

    // Computed Multipliers
    const multipliers = useMemo(() => {
        // Fallback if row count isn't in data, though UI restricts it
        return MULTIPLIER_DATA[rows]?.[risk] || MULTIPLIER_DATA[16]['Medium'];
    }, [rows, risk]);

    // Physics Constants
    const PEG_RADIUS = 4;
    const BALL_RADIUS = 6;
    const GRAVITY = 0.25;
    const FRICTION = 0.98; // Slightly less friction
    const HORIZONTAL_DAMPING = 0.6;
    const VERTICAL_DAMPING = 0.5;

    // --- Game Loop ---
    const updatePhysics = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const width = canvas.width;
        const height = canvas.height;
        
        // Dimensions
        const paddingX = 40;
        const paddingTop = 40;
        const paddingBottom = 60;
        const usableHeight = height - paddingTop - paddingBottom;
        const spacingY = usableHeight / rows;
        // X spacing depends on row count to keep it triangular
        // Bottom row has (rows + 2) gaps, so (rows + 3) pegs?
        // Standard plinko: Row 0 has 3 pegs. Row 1 has 4... Row N has N+3 pegs.
        // The max width is at the bottom row index 'rows'.
        const maxPegs = 3 + rows; 
        const spacingX = (width - paddingX * 2) / maxPegs;

        ctx.clearRect(0, 0, width, height);

        // 1. Draw Pegs
        ctx.shadowBlur = 0;
        for (let row = 0; row <= rows; row++) { 
            const pegsInRow = 3 + row;
            // Center the row
            const rowWidth = (pegsInRow - 1) * spacingX;
            const startX = (width - rowWidth) / 2;
            const y = paddingTop + row * spacingY;

            for (let col = 0; col < pegsInRow; col++) {
                const x = startX + col * spacingX;
                
                // Check glow
                const glowIndex = glowingPegRef.current.findIndex(p => p.r === row && p.c === col);
                let pegColor = '#4b5563'; // gray-600
                let pegSize = PEG_RADIUS;

                if (glowIndex !== -1) {
                    const glow = glowingPegRef.current[glowIndex];
                    ctx.beginPath();
                    ctx.arc(x, y, PEG_RADIUS + 4, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${glow.life * 0.5})`;
                    ctx.fill();
                    
                    pegColor = '#fff';
                    glowingPegRef.current[glowIndex].life -= 0.1;
                    if (glowingPegRef.current[glowIndex].life <= 0) {
                        glowingPegRef.current.splice(glowIndex, 1);
                    }
                }

                ctx.beginPath();
                ctx.arc(x, y, pegSize, 0, Math.PI * 2);
                ctx.fillStyle = pegColor;
                ctx.fill();
            }
        }

        // 2. Draw Multipliers (Buckets)
        const bucketCount = multipliers.length;
        // The pegs on the last row form the boundaries of the buckets
        // Last row index is 'rows'. It has 'rows + 3' pegs.
        // This creates 'rows + 2' gaps/buckets.
        // Wait, if rows=8, MULTIPLIER_DATA[8] has 9 values.
        // Row 8 has 11 pegs -> 10 gaps.
        // The standard logic usually maps gaps directly.
        // Let's align with visual pegs.
        // The gaps between the last row of pegs are where balls fall.
        // Last row (index rows) has 3+rows pegs.
        // StartX of last row:
        const lastRowPegs = 3 + rows;
        const lastRowWidth = (lastRowPegs - 1) * spacingX;
        const lastRowStartX = (width - lastRowWidth) / 2;
        const bucketY = paddingTop + rows * spacingY + 20;
        
        multipliers.forEach((mult, i) => {
            // Align bucket i between peg i and peg i+1 of the last row
            const x = lastRowStartX + i * spacingX + spacingX / 2;

            // Color based on value
            let color = '#374151'; // default gray
            // Gradient colors for risk
            if (mult >= 10) color = '#ef4444'; // Red
            else if (mult >= 2) color = '#f59e0b'; // Orange
            else if (mult >= 1) color = '#10b981'; // Green
            else if (mult < 1) color = '#1f2937'; // Dark
            
            // Bucket Box
            ctx.fillStyle = color;
            ctx.beginPath();
            // Slightly narrower than spacing to show gaps
            const w = spacingX * 0.9;
            ctx.roundRect(x - w/2, bucketY, w, 25, 4);
            ctx.fill();
            
            // Text
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            // Only show text if width permits
            if (spacingX > 20) {
                ctx.fillText(`${mult}x`, x, bucketY + 16);
            } else if (mult >= 10) {
                 ctx.fillText(`!`, x, bucketY + 16);
            }
        });

        // 3. Update & Draw Balls
        for (let i = ballsRef.current.length - 1; i >= 0; i--) {
            const ball = ballsRef.current[i];
            
            // Physics
            ball.vy += GRAVITY;
            ball.vx *= FRICTION; // air resistance
            ball.x += ball.vx;
            ball.y += ball.vy;

            // Trail
            ball.trail.push({x: ball.x, y: ball.y});
            if (ball.trail.length > 8) ball.trail.shift();

            // Draw Trail
            ctx.beginPath();
            for(let j=0; j<ball.trail.length; j++) {
                const t = ball.trail[j];
                if (j===0) ctx.moveTo(t.x, t.y);
                else ctx.lineTo(t.x, t.y);
            }
            ctx.strokeStyle = ball.color;
            ctx.globalAlpha = 0.4;
            ctx.lineWidth = BALL_RADIUS;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.globalAlpha = 1.0;

            // Draw Ball
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI*2);
            ctx.fillStyle = ball.color;
            ctx.shadowColor = ball.color;
            ctx.shadowBlur = 10;
            ctx.fill();
            ctx.shadowBlur = 0;

            // Peg Collisions
            // Optimization: Only check pegs in nearby rows
            const approxRow = Math.round((ball.y - paddingTop) / spacingY);
            
            // Check row and row+1 (in case falling through)
            for (let r = Math.max(0, approxRow - 1); r <= Math.min(rows, approxRow + 1); r++) {
                 const pegsInRow = 3 + r;
                 const rowWidth = (pegsInRow - 1) * spacingX;
                 const startX = (width - rowWidth) / 2;
                 const pegY = paddingTop + r * spacingY;
                 
                 // Optimization: Only check pegs near X
                 // ball.x approx startX + col * spacingX
                 const approxCol = Math.round((ball.x - startX) / spacingX);
                 
                 for (let c = Math.max(0, approxCol - 1); c <= Math.min(pegsInRow - 1, approxCol + 1); c++) {
                     const pegX = startX + c * spacingX;
                     
                     const dx = ball.x - pegX;
                     const dy = ball.y - pegY;
                     const distSq = dx*dx + dy*dy;
                     const minDist = ball.radius + PEG_RADIUS;

                     if (distSq < minDist * minDist) {
                        // Collision!
                        const angle = Math.atan2(dy, dx);
                        const speed = Math.sqrt(ball.vx*ball.vx + ball.vy*ball.vy);
                        
                        // Bounce
                        // Add some randomness to prevent stacking
                        const jitter = (Math.random() - 0.5) * 0.2;
                        ball.vx = Math.cos(angle + jitter) * speed * HORIZONTAL_DAMPING; 
                        ball.vy = Math.sin(angle + jitter) * speed * VERTICAL_DAMPING;
                        
                        // Prevent sticking
                        const overlap = minDist - Math.sqrt(distSq) + 0.5;
                        ball.x += Math.cos(angle) * overlap;
                        ball.y += Math.sin(angle) * overlap;

                        // Glow effect
                        glowingPegRef.current.push({r: r, c: c, life: 1.0});
                     }
                 }
            }

            // Check Floor (Multipliers)
            if (ball.y > bucketY - BALL_RADIUS) {
                // Calculate index based on X position relative to start of last row
                const lastRowPegs = 3 + rows;
                const lastRowWidth = (lastRowPegs - 1) * spacingX;
                const lastRowStartX = (width - lastRowWidth) / 2;
                
                // The buckets are centered between pegs. 
                // Bucket 0 is between peg 0 and 1.
                // Center of bucket 0 is at lastRowStartX + 0.5*spacingX
                // ball.x - lastRowStartX = index * spacingX + offset
                let index = Math.floor((ball.x - lastRowStartX) / spacingX);
                
                // Clamp index
                if (index < 0) index = 0;
                if (index >= multipliers.length) index = multipliers.length - 1;

                const mult = multipliers[index];
                const win = ball.value * mult;
                
                // Payout
                addCoins(win, `Plinko ${mult}x`);
                setHistory(prev => [mult, ...prev].slice(0, 5));
                
                // Visual Feedback
                if (mult >= 10) setFeedback(`HUGE WIN! ${mult}x`);
                else if (mult > 1) setFeedback(`Nice! ${mult}x`);
                
                // Remove ball
                ballsRef.current.splice(i, 1);
            } else if (ball.y > height || ball.x < 0 || ball.x > width) {
                // Out of bounds cleanup
                ballsRef.current.splice(i, 1);
            }
        }

        // 4. Update & Draw Particles
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.05;
            if (p.life <= 0) {
                particlesRef.current.splice(i, 1);
                continue;
            }
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
            ctx.fill();
        }
        ctx.globalAlpha = 1.0;

        animationRef.current = requestAnimationFrame(updatePhysics);
    }, [rows, multipliers, addCoins]);

    useEffect(() => {
        animationRef.current = requestAnimationFrame(updatePhysics);
        return () => {
            if (animationRef.current) cancelAnimationFrame(animationRef.current);
        };
    }, [updatePhysics]);

    const dropBall = () => {
        if (!canBet(bet)) {
            if (autoMode) setAutoMode(false);
            setFeedback('Insufficient Funds');
            return;
        }
        subtractCoins(bet, 'Plinko Drop');
        
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Spawn at the very top center, with slight randomness
        const spacingX = (canvas.width - 80) / (3 + rows); // rough estimate for jitter
        const startX = canvas.width / 2 + (Math.random() - 0.5) * (spacingX * 0.5); 

        ballsRef.current.push({
            id: Date.now() + Math.random(),
            x: startX,
            y: 20,
            vx: 0,
            vy: 0,
            radius: BALL_RADIUS,
            value: bet,
            color: BALL_COLORS[risk],
            trail: [],
            isFinished: false
        });
    };

    // Auto Drop Logic
    useEffect(() => {
        let interval: any;
        if (autoMode) {
            interval = setInterval(() => {
                // Rate limiter based on last drop
                if (Date.now() - lastAutoDropRef.current > 200) { 
                    dropBall();
                    lastAutoDropRef.current = Date.now();
                }
            }, 300); 
        }
        return () => clearInterval(interval);
    }, [autoMode, bet, risk, rows]);

    // Resize Observer
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const parent = canvas.parentElement;
        if (!parent) return;
        
        const resize = () => {
            const width = Math.min(parent.clientWidth, 800);
            // Maintain aspect ratio roughly suitable for plinko
            // Taller for more rows
            const height = width * 0.8 + (rows * 10); 
            canvas.width = width;
            canvas.height = Math.min(height, 600);
        };
        resize();
        window.addEventListener('resize', resize);
        return () => window.removeEventListener('resize', resize);
    }, [rows]);

    return (
        <div className="flex flex-col lg:flex-row gap-6 w-full max-w-7xl items-start justify-center p-4">
            
            {/* Left Panel: Controls */}
            <div className="w-full lg:w-80 flex flex-col gap-4 bg-gray-900/80 p-6 rounded-2xl border border-gray-700 shadow-xl backdrop-blur-sm h-fit">
                <h2 className="text-2xl font-bold text-yellow-400 flex items-center gap-2 mb-2">
                    <span className="text-3xl">💎</span> Plinko
                </h2>
                
                {/* Bet Amount */}
                <div className="bg-black/30 p-4 rounded-xl border border-gray-700">
                    <label className="text-gray-400 text-xs font-bold uppercase mb-2 block">Bet Amount</label>
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={() => setBet(Math.max(1, Math.floor(bet / 2)))}
                            className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-2 rounded-lg font-bold text-xs"
                        >½</button>
                        <input 
                            type="number" 
                            value={bet} 
                            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))} 
                            className="flex-1 bg-transparent text-white text-center font-bold text-xl focus:outline-none w-20"
                        />
                        <button 
                            onClick={() => setBet(bet * 2)}
                            className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-2 rounded-lg font-bold text-xs"
                        >2x</button>
                    </div>
                </div>

                {/* Risk Level */}
                <div className="bg-black/30 p-4 rounded-xl border border-gray-700">
                    <label className="text-gray-400 text-xs font-bold uppercase mb-2 block">Risk Level</label>
                    <div className="flex bg-gray-800 rounded-lg p-1">
                        {(['Low', 'Medium', 'High'] as RiskLevel[]).map(r => (
                            <button
                                key={r}
                                onClick={() => setRisk(r)}
                                className={`flex-1 py-2 rounded-md text-sm font-bold transition-all ${risk === r ? 'bg-gray-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}
                            >
                                {r}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Rows */}
                <div className="bg-black/30 p-4 rounded-xl border border-gray-700">
                    <label className="text-gray-400 text-xs font-bold uppercase mb-2 block">Rows: {rows}</label>
                    <input 
                        type="range" 
                        min="8" 
                        max="16" 
                        step="1" 
                        value={rows} 
                        onChange={(e) => setRows(Number(e.target.value))}
                        className="w-full accent-yellow-400 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-gray-500 mt-1 font-mono">
                        <span>8</span><span>12</span><span>16</span>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-3 mt-2">
                    <GlassButton 
                        onClick={dropBall}
                        className={`w-full py-4 text-xl shadow-[0_0_20px_rgba(234,179,8,0.2)] ${autoMode ? 'opacity-50 cursor-not-allowed' : ''}`}
                        disabled={autoMode}
                    >
                        Drop Ball
                    </GlassButton>
                    
                    <button 
                        onClick={() => setAutoMode(!autoMode)}
                        className={`w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 border ${
                            autoMode 
                            ? 'bg-red-500/20 border-red-500 text-red-400 animate-pulse' 
                            : 'bg-gray-800 border-gray-600 text-gray-400 hover:bg-gray-700'
                        }`}
                    >
                        {autoMode ? '⏹ Stop Auto' : '▶ Start Auto'}
                    </button>
                </div>
            </div>

            {/* Right Panel: Game Board */}
            <div className="flex-1 flex flex-col gap-4 w-full max-w-[800px]">
                {/* History Bar */}
                <div className="w-full bg-gray-900/50 rounded-xl p-2 flex items-center gap-2 overflow-hidden h-14 border border-gray-700">
                    <span className="text-xs text-gray-500 font-bold uppercase px-2">History</span>
                    <div className="flex gap-2 overflow-x-auto hide-scrollbar w-full">
                        {history.map((h, i) => (
                            <div 
                                key={i} 
                                className={`px-3 py-2 rounded-md text-sm font-bold min-w-[50px] text-center animate-pop-in ${
                                    h >= 10 ? 'bg-red-500 text-white shadow-lg shadow-red-500/30' : 
                                    h >= 2 ? 'bg-yellow-500 text-black shadow-lg shadow-yellow-500/30' : 
                                    h >= 1 ? 'bg-green-500 text-black' : 'bg-gray-700 text-gray-400'
                                }`}
                            >
                                {h}x
                            </div>
                        ))}
                    </div>
                </div>

                {/* Canvas Container */}
                <div className="relative w-full bg-gray-900 rounded-2xl border-4 border-gray-800 shadow-2xl overflow-hidden flex justify-center">
                    <canvas ref={canvasRef} className="block max-w-full" />
                    
                    {/* Feedback Overlay */}
                    <div className="absolute top-4 left-0 w-full text-center pointer-events-none">
                        {feedback && (
                            <div key={feedback} className="inline-block px-6 py-2 bg-black/60 rounded-full text-yellow-400 font-bold text-lg backdrop-blur-md animate-bounce border border-yellow-400/30">
                                {feedback}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PlinkoGame;
