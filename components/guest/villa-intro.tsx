import Image from "next/image";
import { ArrowDown, CookingPot, Sunset, UsersRound } from "lucide-react";
import { resort } from "@/config/resort.config";
import { pesos } from "@/lib/display";
import styles from "./villa-intro.module.css";

const highlights = [
  {
    icon: UsersRound,
    title: "Bring the whole group",
    text: `Each stay includes up to ${resort.capacity.included} guests. Bring up to ${resort.capacity.maximum} for ${pesos(resort.addons.extraGuest.rate)} per extra guest.`,
  },
  {
    icon: CookingPot,
    title: "Cook together",
    text: `Use the villa kitchen for shared meals, or add a grill for ${pesos(resort.addons.grill.rate)} and take dinner outside.`,
  },
  {
    icon: Sunset,
    title: "Stay past sunset",
    text: `Choose the ${resort.packages[1].name} or ${resort.packages[2].name} package for an evening by the pool and a morning overlooking the lake.`,
  },
];

export function VillaIntro() {
  return <section id="villa" aria-labelledby="villa-title" className={styles.intro}>
    <div className="wrap">
      <div className={styles.story}>
        <div className={styles.prints} aria-hidden="true">
          {resort.gallery.map(photo => <div key={photo.src}>
            <div className="relative size-full">
              <Image fill unoptimized className="object-cover" src={photo.src} alt=""/>
            </div>
          </div>)}
        </div>
        <div className="fade-children">
          <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[.18em] text-primary">
            <span className="h-px w-9 bg-current"/>{resort.name} · {resort.location}
          </p>
          <h2 id="villa-title" className={styles.title}>A private villa in the <em>Tagaytay hills.</em></h2>
          <p className="max-w-md leading-relaxed text-muted-foreground lg:text-lg">
            Swim out to the edge of the infinity pool, then stretch out in the open-air lounge. From the first dip to the last cup of coffee, the whole place is yours.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
            <a className="cta bg-primary hover:bg-[#064e50]" href="#reservation">Plan your stay <ArrowDown size={16}/></a>
            <a className="py-3 text-sm font-semibold underline underline-offset-4" href="#photos">View photos</a>
          </div>
        </div>
      </div>
      <ul className="grid gap-7 border-t border-primary/20 py-10 md:grid-cols-3 md:gap-10 md:py-14">
        {highlights.map(({ icon: Icon, title, text }) => <li key={title} className="fade-children flex gap-4 md:block">
          <Icon className="shrink-0 text-primary md:mb-4" size={30} strokeWidth={1.5}/>
          <div className="fade-children">
            <h3 className="mb-2 text-xl font-semibold tracking-tight">{title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground lg:text-base">{text}</p>
          </div>
        </li>)}
      </ul>
    </div>
  </section>;
}
