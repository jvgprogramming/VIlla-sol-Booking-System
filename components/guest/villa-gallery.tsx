"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, Car, ChevronLeft, ChevronRight, CookingPot, Maximize2, MicVocal, Waves, Wifi, X } from "lucide-react";
import { resort } from "@/config/resort.config";
import styles from "./villa-gallery.module.css";

const photos = [
  { ...resort.gallery[1], title: "Villa at dusk", description: "Watch the lights come on along the terrace as the last of the sunset fades over the lake." },
  { ...resort.gallery[0], title: "Open-air lounge", description: "Settle into the shade under timber beams, just a few steps from the water." },
  { ...resort.cover, title: "Infinity pool", description: "Swim with a view of the Tagaytay hills. The pool and villa are yours for the entire stay." },
];
const icons = [Waves, CookingPot, MicVocal, Car, Wifi];
const count = photos.length;

// Expand the card frame while keeping its photo proportional as the crop changes.
function expand(frame: HTMLElement, card: DOMRect) {
  const box = frame.getBoundingClientRect();
  const x = card.width / box.width;
  const y = card.height / box.height;
  const timing = { duration: 760, easing: "cubic-bezier(.22,1,.36,1)" };
  frame.animate([
    { transform: `translate(${card.left - box.left}px,${card.top - box.top}px) scale(${x},${y})` },
    { transform: "translate(0,0) scale(1,1)" },
  ], timing);
  frame.firstElementChild?.animate(Array.from({ length: 25 }, (_, i) => {
    const w = x + (1 - x) * i / 24;
    const h = y + (1 - y) * i / 24;
    return { transform: `scale(${Math.max(w,h)/w},${Math.max(w,h)/h})` };
  }), timing);
}

export function VillaGallery() {
  const viewer = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const [{ index, previous }, setSlide] = useState({ index: 0, previous: 0 });
  const [photoIndex, setPhotoIndex] = useState(0);
  const active = photos[index];

  function select(next: number) {
    const card = stage.current?.querySelector(`[data-photo="${next}"]`);
    origin.current = card?.getBoundingClientRect() ?? null;
    setSlide({ previous: index, index: next });
  }

  useLayoutEffect(() => {
    if (origin.current && backdrop.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      expand(backdrop.current, origin.current);
    }
    origin.current = null;
  }, [index]);

  function move(step: number) {
    setPhotoIndex(current => (current + step + count) % count);
  }

  return <section aria-label="Explore the villa">
    <div ref={stage} data-panorama="" className={`${styles.stage} scroll-fade`} role="group" aria-label="Villa highlights">
      <div className="absolute inset-0 overflow-hidden">
        {previous !== index && <Image fill unoptimized fetchPriority="low" alt="" className="object-cover" src={photos[previous].src}/>}
        <div key={active.src} ref={backdrop} className="absolute inset-0 origin-top-left overflow-hidden">
          <Image fill unoptimized fetchPriority="low" alt={active.alt} className="object-cover" src={active.src}/>
        </div>
        <div className={styles.shade}/>
      </div>
      <div id="photos" className="scroll-fade line relative col-span-full self-start">
        <span className="flex items-center gap-3 text-xs font-semibold tracking-[.16em] uppercase"><span className="h-0.5 w-7 bg-secondary"/>{resort.name} {resort.category}</span>
        <button className={styles.circle} type="button" aria-label="Open photo viewer" onClick={() => {
          setPhotoIndex(index);
          viewer.current?.showModal();
        }}><Maximize2 size={17}/></button>
      </div>
      <div className="relative" aria-live="polite">
        <div className="grid">
          {photos.map((photo, i) => (
            <div key={photo.src} className={`col-start-1 row-start-1 fade-children ${styles.copy} ${i === index ? "" : "invisible"}`}>
              <h2>{photo.title}</h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed lg:text-base">{photo.description}</p>
            </div>
          ))}
        </div>
        <a className="control mt-5" href="#stays">Compare stays <ArrowDown size={16}/></a>
      </div>
      <div className={`scroll-fade ${styles.deck}`}
        onKeyDown={event => {
          if (event.key === "ArrowLeft") select((index + count - 1) % count);
          if (event.key === "ArrowRight") select((index + 1) % count);
        }}>
        {[1, 2].map(offset => {
          const i = (index + offset) % count;
          const photo = photos[i];
          return <button type="button" key={offset} data-photo={i} className={styles.card} onClick={() => select(i)}>
            <span key={i} className={styles.face}>
              <Image fill unoptimized fetchPriority="low" src={photo.src} alt="" className="object-cover"/>
              <span>{photo.title}</span>
            </span>
          </button>;
        })}
      </div>
    </div>
    <ul className="fade-children flex flex-wrap justify-center gap-x-5 gap-y-3 py-7 text-[13px] sm:justify-evenly sm:py-9 sm:text-sm">
      {resort.amenities.map((item, i) => {
        const Icon = icons[i] ?? Waves;
        return <li key={item} className="flex items-center gap-2"><Icon size={18} className="text-primary"/>{item}{item === "Videoke" && " (add-on)"}</li>;
      })}
    </ul>
    <dialog ref={viewer} aria-label="Villa photos" className="w-[min(94vw,72rem)] rounded-3xl bg-[#091e20] p-3 text-white"
      onKeyDown={event => {
        if (event.key === "ArrowLeft") move(-1);
        if (event.key === "ArrowRight") move(1);
      }}>
      <div className="line mb-2 pl-3">
        <span className="text-sm">{resort.name} &nbsp; {photoIndex + 1} / {photos.length}</span>
        <button type="button" className="control" aria-label="Close photos" onClick={() => viewer.current?.close()}><X size={18}/></button>
      </div>
      <div className="relative h-[55dvh]">
        <Image fill unoptimized src={photos[photoIndex].src} alt={photos[photoIndex].alt} className="object-contain"/>
      </div>
      <div className="line mt-3">
        <button type="button" className="control" aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
        <p aria-live="polite" className="text-center text-sm">{photos[photoIndex].alt}</p>
        <button type="button" className="control" aria-label="Next photo" onClick={() => move(1)}><ChevronRight size={18}/></button>
      </div>
    </dialog>
  </section>;
}
