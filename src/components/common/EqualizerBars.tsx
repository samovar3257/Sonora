interface EqualizerBarsProps {
  className?: string;
  bars?: number;
  paused?: boolean;
}

/**
 * Анимированный эквалайзер. Цвет наследуется через currentColor,
 * поэтому достаточно задать text-[#1DB954] на контейнере.
 */
export function EqualizerBars({
  className = "",
  bars = 4,
  paused = false,
}: EqualizerBarsProps) {
  return (
    <span
      className={`inline-flex h-3.5 items-end gap-[2px] ${className}`}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, index) => (
        <span
          key={index}
          className={`w-[3px] rounded-full bg-current ${
            paused ? "h-[3px]" : "sonora-eq-bar"
          }`}
          style={
            paused
              ? undefined
              : {
                  animationDelay: `${index * 0.13}s`,
                  animationDuration: `${0.82 + (index % 3) * 0.14}s`,
                }
          }
        />
      ))}
    </span>
  );
}
