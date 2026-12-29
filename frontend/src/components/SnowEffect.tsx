import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
}

const FLAKE_COUNT = 140;

// Falling snow drawn on a full-screen canvas. It is only mounted while snow is switched on,
// and the cleanup stops the animation when it is switched off.
export default function SnowEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let frame = 0;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    const newFlake = (y: number): Flake => ({
      x: Math.random() * canvas.width,
      y,
      radius: 1 + Math.random() * 3,
      speed: 0.5 + Math.random() * 1.5,
      drift: Math.random() * Math.PI * 2,
    });
    const flakes = Array.from({ length: FLAKE_COUNT }, () => newFlake(Math.random() * canvas.height));

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      // A faint shadow keeps white flakes visible against the warm day sky.
      ctx.shadowColor = 'rgba(120, 50, 20, 0.45)';
      ctx.shadowBlur = 3;
      for (const flake of flakes) {
        flake.y += flake.speed;
        flake.drift += 0.01;
        flake.x += Math.sin(flake.drift) * 0.5;
        if (flake.y > canvas.height + 5) Object.assign(flake, newFlake(-5));
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    }
    draw();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="snow" aria-hidden="true" />;
}
