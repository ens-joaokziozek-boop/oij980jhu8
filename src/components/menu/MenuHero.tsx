import { RestaurantMark } from "@/components/brand/RestaurantMark";
import type { Restaurant } from "@/types";

export function MenuHero({ restaurant }: { restaurant: Restaurant }) {
  return (
    <div
      className="relative overflow-hidden px-5 pb-7 pt-7 sm:px-6"
      style={{
        background:
          "linear-gradient(180deg, color-mix(in srgb, var(--brand) 9%, var(--color-stone)) 0%, var(--color-stone) 100%)",
      }}
    >
      <RestaurantMark name={restaurant.name} logoIcon={restaurant.logoIcon} size="lg" className="shadow-[var(--shadow-card)]" />
      <h1 className="mt-4 font-display text-[1.8rem] font-bold leading-[1.1] text-ink sm:text-3xl">
        {restaurant.name}
      </h1>
      {restaurant.tagline && (
        <p className="mt-1.5 max-w-sm text-[14.5px] leading-relaxed text-ink-soft">
          {restaurant.tagline}
        </p>
      )}
      <div className="mt-5 h-[3px] w-10 rounded-full bg-brand" />
    </div>
  );
}
