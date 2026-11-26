"use client";

import Link from "next/link";
import { Icon, Logo } from "@/components/Icon";
import { LangToggle, useI18n } from "@/components/I18n";

const TEAM = [
  ["Izadora Monken Ganem", "CEO"],
  ["Bruno Oliveira Souza Santos", ""],
  ["João Lucas Simões Moreira", ""],
  ["Raphael Aroldo Carreiro Mendes", ""],
];

export default function Home() {
  const { t } = useI18n();
  const l = t.landing;
  return (
    <div className="site">
      <header className="site-nav">
        <Link href="/" className="brand"><Logo size={30} ring="var(--hero-ink)" />pluto</Link>
        <div className="site-nav-right">
          <LangToggle className="on-dark" />
          <Link href="/entrar" className="site-signin">{l.signIn}</Link>
          <Link href="/inicio" className="btn sm">{l.openApp}</Link>
        </div>
      </header>

      <section className="site-hero">
        <div className="site-hero-in">
          <p className="eyebrow accent">{l.eyebrow}</p>
          <h1>{l.h1}</h1>
          <p className="site-lede">{l.lede}</p>
          <div className="site-cta">
            <Link href="/inicio" className="btn">{l.start}</Link>
            <a href="#como-funciona" className="btn line">{l.how}</a>
          </div>
        </div>
        <div className="site-orbit" aria-hidden="true"><Logo size={200} ring="var(--hero-ink)" /></div>
      </section>

      <section className="site-sec">
        <h2>{l.problemTitle}</h2>
        <p className="site-sub">{l.problemSub}</p>
        <div className="site-facts">
          {l.facts.map(([n, txt]) => <div key={n}><b>{n}</b><span>{txt}</span></div>)}
        </div>
      </section>

      <section className="site-sec" id="como-funciona">
        <h2>{l.howTitle}</h2>
        <ol className="site-steps">
          {l.steps.map(([title, d]) => <li key={title}><h3>{title}</h3><p>{d}</p></li>)}
        </ol>
      </section>

      <section className="site-sec">
        <h2>{l.featTitle}</h2>
        <div className="site-feats">
          {l.feats.map(([i, title, d]) => (
            <div key={title}><span className="fi"><Icon name={i} size={22} /></span><h3>{title}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      <section className="site-sec site-trust">
        <Icon name="lock" size={28} />
        <div>
          <h2>{l.trustTitle}</h2>
          <p>{l.trustText}</p>
        </div>
      </section>

      <footer className="site-foot">
        <div>
          <div className="brand"><Logo size={24} />pluto</div>
          <p className="site-tagline">{l.h1}</p>
          <p className="muted">{l.footer}</p>
        </div>
        <ul>
          {TEAM.map(([name, role]) => <li key={name}>{name}{role && <span> · {role}</span>}</li>)}
        </ul>
      </footer>
    </div>
  );
}
