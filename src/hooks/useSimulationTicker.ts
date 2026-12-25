import { useEffect } from 'react';
import { useSimulationStore } from '../store/simulationStore';

/** Advance the shared simulation while it is playing. Mount once per active screen. */
export function useSimulationTicker() {
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const speedMs = useSimulationStore((s) => s.speedMs);
  const advance = useSimulationStore((s) => s.advance);
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => advance(), Math.max(80, speedMs));
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs, advance]);
}
