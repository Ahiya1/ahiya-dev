"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { COPY, type Lang } from "./copy";
import { ruhl } from "./font";
import { createWorld, UPRIGHT, type World } from "./world";
import s from "./home.module.css";

const mailto = (subject: string, body: string) =>
  "mailto:ahiya.butman@gmail.com?subject=" +
  encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);

/* Haifa, Sunday to Friday. Tuesday never arrived. */
const AMOUNTS = ["4,120", "3,860", "", "4,405", "5,190", "2,730"];

/* On a phone, what a tap sets off happens above the words. Bring that part back if it was scrolled away. */
const reveal = (el: HTMLElement) => {
  const top = el.closest("[data-scene]")!.firstElementChild!.getBoundingClientRect().top;
  if (!matchMedia(UPRIGHT).matches || top > innerHeight * 0.36) return;
  scrollBy({ top: top - innerHeight * 0.44, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
};

export function Experience({ lang = "en" }: { lang?: Lang }) {
  const c = COPY[lang];
  const mail = mailto(c.subject, c.mail);
  const chat = "https://wa.me/972587789019?text=" + encodeURIComponent(c.mail.split("\n\n\n")[0] + "\n");
  const write = (
    <div className={s.write}>
      {/* In Israel people write on WhatsApp first. In English, email leads. */}
      {lang === "he" ? (
        <>
          <a className={s.button} href={chat} target="_blank" rel="noreferrer">{c.cta}</a>
          <a className={`${s.plain} ${s.tap}`} href={mail}>{c.or}</a>
        </>
      ) : (
        <>
          <a className={s.button} href={mail}>{c.cta}</a>
          <a className={`${s.plain} ${s.tap}`} href={chat} target="_blank" rel="noreferrer">{c.or}</a>
        </>
      )}
    </div>
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const [pressed, setPressed] = useState(false);
  const [answer, setAnswer] = useState("");
  const [seen, setSeen] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const room = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [step, setStep] = useState(0);
  /* A phone may take the graphics away while the visitor is in another app. */
  const [life, setLife] = useState(0);
  const [flat, setFlat] = useState(false);

  const turn = useRef<HTMLDivElement>(null);
  /* Hold the block's height, so the page does not jump when its text changes. */
  const press = useCallback(() => {
    if (turn.current) turn.current.style.minHeight = turn.current.offsetHeight + "px";
    setPressed(true);
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const w = createWorld(el, { pass: press, step: setStep }, lang);
    world.current = w;
    setFlat(!w);
    const lost = (e: Event) => { e.preventDefault(); w?.destroy(); };
    const back = () => setLife((n) => n + 1);
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", back);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", back);
      w?.destroy(); world.current = null;
    };
  }, [press, lang, life]);

  useEffect(() => { if (pressed) world.current?.press(); }, [pressed, life]);

  /* The mess sorts itself out, again and again, while it is on screen. */
  useEffect(() => {
    if (!room.current) return;
    const eye = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "-45% 0px -45% 0px" });
    eye.observe(room.current);
    return () => eye.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    world.current?.example();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => world.current?.example(), 8500);
    return () => clearInterval(id);
  }, [near]);

  const reply = (text: string, done: string) => { setAnswer(text); world.current?.answer(text, done); };
  /* Everything resets, night falls, and the page runs back up through its own scenes. */
  const replay = () => {
    world.current?.rewind(true);
    setPressed(false); setAnswer(""); setSeen(false);
    if (turn.current) turn.current.style.minHeight = "";
    title.current?.focus({ preventScroll: true });
    const from = scrollY, start = performance.now(), long = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 3200;
    let stopped = false;
    const stop = () => { stopped = true; };
    const end = () => { removeEventListener("wheel", stop); removeEventListener("touchstart", stop); world.current?.rewind(false); };
    addEventListener("wheel", stop, { passive: true });
    addEventListener("touchstart", stop, { passive: true });
    const step = (now: number) => {
      if (stopped) return end();
      const k = Math.min(1, Math.max(0, (now - start) / long)), e = k * k * (3 - 2 * k);
      scrollTo({ top: from * (1 - e), behavior: "instant" });
      if (k < 1) requestAnimationFrame(step); else end();
    };
    requestAnimationFrame(step);
  };
  const look = () => { setSeen(true); world.current?.peek(); };

  return (
    <main className={`${s.main} ${ruhl.variable}`} data-day={pressed || undefined} data-flat={flat || undefined} lang={lang} dir={lang === "he" ? "rtl" : "ltr"}>
      <canvas ref={canvas} className={s.world} aria-hidden />
      <Link className={s.other} href={lang === "he" ? "/en" : "/"} lang={lang === "he" ? "en" : "he"}>{c.other}</Link>

      <section data-scene="hero" className={`${s.scene} ${s.first}`}>
        <div className={s.words}>
          <p className={s.name}>{c.name}</p>
          <h1 ref={title} tabIndex={-1} className={s.h1}>{c.hero}</h1>
          <p className={s.lead}>{c.heroLead}</p>
          {write}
          <p className={s.small}>{c.who}</p>
        </div>
      </section>

      <section ref={room} data-scene="cases" className={s.scene}>
        <div className={s.words}>
          <h2 className={s.h1}>{c.cases}</h2>
          <div className={s.cases}>
            <p><span>{c.today}</span>{c.now}</p>
            <p><span>{c.then}</span>{c.system}</p>
          </div>
          <p className={s.small}>{c.casesNote}</p>
          {write}
        </div>
      </section>

      <section data-scene="how" className={s.scene}>
        <div className={s.words}>
          <h2 className={s.h1}>{c.offer}</h2>
          <ol className={s.steps}>
            {[c.offerA, c.offerB, c.offerC].map((line, k) => <li key={line} data-on={step === k + 1 || step === 4 || undefined}>{line}</li>)}
          </ol>
        </div>
      </section>

      <section data-scene="keep" className={s.scene}>
        <div className={s.words}>
          <h2 className={s.h1}>{c.keep}</h2>
          <ul className={s.keeps}>{c.keeps.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className={s.small}>{c.whole}</p>
        </div>
      </section>

      <section data-scene="grow" className={s.scene}>
        <div className={s.words}>
          <h2 className={s.h1}>{c.next}</h2>
          <p className={s.lead}>{c.nextA}</p>
          <p className={s.lead}>{c.nextB}</p>
          <p className={s.small}>{c.nextC}</p>
          {write}
        </div>
      </section>

      <section data-scene="field" className={s.scene}>
        <div ref={turn} className={`${s.words} ${s.turn}`} aria-live="polite">
          {pressed ? (
            c.log.map((line, i) => <p key={line} className={s.log} style={{ animationDelay: `${0.9 + i * 1.3}s` }}>{line}</p>)
          ) : (
            <>
              <h2 className={s.h2}>{c.byHand}</h2>
              <p className={s.body}>{c.chore}</p>
              <p className={s.voice}>{c.press}</p>
              <p className={s.small}>{c.invented}</p>
            </>
          )}
          {pressed
            ? <p className={s.status}>{c.running}</p>
            : <button className={s.key} onClick={(e) => { reveal(e.currentTarget); press(); }}>{c.run}</button>}
        </div>
      </section>

      <section data-scene="page" className={s.scene}>
        <div className={s.words}>
          <h2 className={s.h2}>{c.proof}</h2>
          <div className={s.body}>
            <p>
              {c.proofA[0]}{" "}
              <a className={s.link} href="https://stat-viz.com" target="_blank" rel="noreferrer">StatViz</a>{" "}
              {c.proofA[1]}
            </p>
            <p>{c.proofB}</p>
            <p>{c.proofC}</p>
            <p>{c.proofD}</p>
          </div>
          <p className={s.small}><Link className={s.plain} href="/work">{c.how}</Link></p>
        </div>
      </section>

      <section data-scene="lift" className={s.scene}>
        <div className={s.words}>
          <h2 className={s.h1}>{c.me}</h2>
          <div className={s.body}>
            <p>{c.meA}</p>
            <p className={s.voice}>{c.voice}</p>
            <p>{c.story[0]} <Link className={s.link} href="/stories/the-sacred-potato">{c.story[1]}</Link>.</p>
          </div>
        </div>
      </section>

      <section data-scene="birds" className={`${s.scene} ${s.last}`}>
        <div className={s.words}>
          <div aria-live="polite">
            <h2 className={s.h1}>{answer ? c.after : c.again}</h2>
            {answer && <p className={s.lead}>{c.afterLead}</p>}
          </div>
          {seen && !answer && (
            <div className={s.rows} tabIndex={0} role="region" aria-label={c.see}>
              <table>
                <thead><tr>{c.table.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                <tbody>
                  {AMOUNTS.map((n, i) => <tr key={i}><td>{c.days[i]}</td><td data-missing={!n || undefined}>{n ? "₪" + n : c.missing}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
          {answer ? (
            write
          ) : (
            <div className={s.answers}>
              <button onClick={(e) => { reveal(e.currentTarget); reply(c.yes, c.yesDone); }}>{c.yes}</button>
              <button onClick={(e) => { reveal(e.currentTarget); reply(c.no, c.noDone); }}>{c.no}</button>
              {!seen && <button onClick={look}>{c.see}</button>}
            </div>
          )}
          <p className={s.small}>{c.made}</p>
          {answer && <button className={s.replay} onClick={replay}><span aria-hidden>↺</span> {c.replay}</button>}
        </div>
      </section>

      <footer className={s.footer}>
        <a href={mail} dir="ltr">{mail.slice(7).split("?")[0]}</a>
        <a href="tel:+972587789019" dir="ltr">058-778-9019</a>
        <a href="https://www.linkedin.com/in/ahiya-butman-59b660165/" target="_blank" rel="noreferrer">LinkedIn</a>
        <a href="https://github.com/Ahiya1" target="_blank" rel="noreferrer">GitHub</a>
        <Link href="/work">{c.work}</Link>
      </footer>
    </main>
  );
}
