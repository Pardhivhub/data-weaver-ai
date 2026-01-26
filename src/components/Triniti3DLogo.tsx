import React, { useEffect, useRef } from 'react';

const Triniti3DLogo = () => {
    const triangleRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const particles: Array<{
            x: number;
            y: number;
            radius: number;
            speedX: number;
            speedY: number;
            color: string;
        }> = [];

        for (let i = 0; i < 50; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: Math.random() * 1.5 + 0.5,
                speedX: (Math.random() - 0.5) * 0.3,
                speedY: (Math.random() - 0.5) * 0.3,
                color: `hsla(174, 72%, ${Math.random() * 20 + 50}%, 0.3)` // Teal theme colors
            });
        }

        const animateParticles = () => {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            particles.forEach(p => {
                p.x += p.speedX;
                p.y += p.speedY;

                if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
                if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.fill();
            });

            requestAnimationFrame(animateParticles);
        };

        animateParticles();

        let animationFrame: number;
        let rotation = 0;
        let floatOffset = 0;

        const animate = () => {
            rotation += 0.015;
            floatOffset += 0.025;

            if (triangleRef.current) {
                const rotateY = Math.sin(rotation) * 40;
                const rotateX = Math.cos(rotation * 0.7) * 15;
                const scale = 1 + Math.sin(rotation * 2) * 0.1;
                triangleRef.current.style.transform = `rotateY(${rotateY}deg) rotateX(${rotateX}deg) scale(${scale})`;
            }

            if (textRef.current) {
                const translateY = Math.sin(floatOffset) * 15;
                const rotateTextX = Math.sin(floatOffset) * 5;
                const rotateTextZ = Math.cos(floatOffset * 0.5) * 2;
                textRef.current.style.transform = `translateY(${translateY}px) rotateX(${rotateTextX}deg) rotateZ(${rotateTextZ}deg)`;
            }

            animationFrame = requestAnimationFrame(animate);
        };

        animate();

        const handleResize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };

        window.addEventListener('resize', handleResize);

        return () => {
            if (animationFrame) {
                cancelAnimationFrame(animationFrame);
            }
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    return (
        <div className="w-full h-full relative overflow-hidden bg-background">
            <canvas
                ref={canvasRef}
                className="absolute inset-0"
                style={{ background: 'transparent' }}
            />

            {/* Subtle gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10"></div>

            <div className="relative z-10 w-full h-full flex items-center justify-center" style={{ perspective: '1200px' }}>
                <div className="flex items-center gap-12">
                    <div className="relative">
                        {/* Glow effects */}
                        <div className="absolute top-1/2 left-1/2 w-64 h-64 rounded-full opacity-20 blur-3xl animate-pulse"
                            style={{
                                transform: 'translate(-50%, -50%)',
                                background: 'radial-gradient(circle, rgba(20,184,166,0.4) 0%, rgba(20,184,166,0.2) 50%, transparent 70%)'
                            }}>
                        </div>

                        <div className="absolute top-1/2 left-1/2 w-48 h-48 rounded-full opacity-30 blur-2xl"
                            style={{
                                transform: 'translate(-50%, -50%)',
                                background: 'radial-gradient(circle, rgba(20,184,166,0.3) 0%, transparent 70%)',
                                animation: 'pulse 2s ease-in-out infinite alternate'
                            }}>
                        </div>

                        {/* Triangle */}
                        <div
                            ref={triangleRef}
                            className="relative"
                            style={{
                                width: 0,
                                height: 0,
                                borderLeft: '80px solid transparent',
                                borderRight: '80px solid transparent',
                                borderBottom: '140px solid hsl(var(--primary))',
                                filter: 'drop-shadow(0 0 20px hsla(var(--primary), 0.6)) drop-shadow(0 0 40px hsla(var(--primary), 0.3))',
                                transformStyle: 'preserve-3d'
                            }}
                        >
                            <div className="absolute top-8 left-1/2 w-12 h-12 rounded-full blur-md opacity-50"
                                style={{
                                    transform: 'translateX(-50%)',
                                    background: 'hsl(var(--primary))'
                                }}>
                            </div>
                        </div>
                    </div>

                    {/* TRINITI Text */}
                    <div
                        ref={textRef}
                        className="text-8xl font-black tracking-widest select-none text-foreground"
                        style={{
                            transformStyle: 'preserve-3d',
                            filter: 'drop-shadow(0 0 20px hsla(var(--primary), 0.4))'
                        }}
                    >
                        TRINITI
                    </div>
                </div>
            </div>

            <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.2; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 0.4; transform: translate(-50%, -50%) scale(1.2); }
        }
      `}</style>
        </div>
    );
};

export default Triniti3DLogo;
