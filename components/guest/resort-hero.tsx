import Image from "next/image";
import { ArrowDown, MapPin } from "lucide-react";
import { resort } from "@/config/resort.config";

export function ResortHero() {
  return <div className="resort-hero">
    <div className="hero-depth">
      <div className="hero-landscape">
        <Image fill preload fetchPriority="high" unoptimized className="object-cover" src={resort.cover.src} alt={resort.cover.alt}/>
        {/* Keep the lettering and the ridge in the photo's original coordinate system. */}
        <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox="0 0 2172 724">
          <defs>
            <clipPath id="ridge">
              <path d="M0 0H1231V339L1213 336L1234 340L1213 336L1190 331L1173 326L1158 321L1143 313L1134 310L1127 311L1116 309L1091 311L1077 309L1056 310L1044 312L1025 311L1014 315L994 326L980 330L966 332L955 330L934 331L920 330L899 331L877 330L853 327L836 326L817 328L795 331L778 332L768 335L753 336L733 343L719 346L708 345L686 350H0Z"/>
            </clipPath>
            {/* The photo itself reveals the lettering, so no silhouette can paint before it.
                Limit luminance processing to the title, leaving the palm fronds in front. */}
            <filter id="palm-contrast" filterUnits="userSpaceOnUse" x="640" y="110" width="600" height="246" colorInterpolationFilters="sRGB">
              <feComponentTransfer>
                <feFuncR type="linear" slope="4" intercept="-1.4"/>
                <feFuncG type="linear" slope="4" intercept="-1.4"/>
                <feFuncB type="linear" slope="4" intercept="-1.4"/>
              </feComponentTransfer>
            </filter>
            <mask id="palm-leaves" maskUnits="userSpaceOnUse" x="640" y="110" width="600" height="246">
              <image href={resort.cover.src} width="2172" height="724" filter="url(#palm-contrast)"/>
            </mask>
            <linearGradient id="title-ink" x2="0" y2="1">
              <stop stopColor="#1b3c40"/>
              <stop offset="1" stopColor="#051719"/>
            </linearGradient>
          </defs>
          <g clipPath="url(#ridge)" mask="url(#palm-leaves)">
            <g className="hero-lettering">
              <text x="941" y="356" textAnchor="middle" textLength="578" lengthAdjust="spacingAndGlyphs"
                fontSize="277" fontWeight="900" letterSpacing="-3" fill="url(#title-ink)"
                stroke="#fffaeb" strokeWidth="2" paintOrder="stroke" opacity=".96">{resort.name.toUpperCase()}</text>
            </g>
          </g>
        </svg>
      </div>
    </div>
    <div className="wrap line hero-caption">
      <h1 className="sr-only">{resort.name} {resort.category}</h1>
      <p className="flex items-center gap-2 text-xs font-medium text-white sm:text-sm"><MapPin size={16}/>{resort.location}</p>
      <a href="#villa" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/60 bg-black/40 px-4 text-sm font-medium text-white backdrop-blur-md hover:bg-black/60">
        Explore<span className="hidden sm:inline">the villa</span><ArrowDown size={16}/>
      </a>
    </div>
  </div>;
}
