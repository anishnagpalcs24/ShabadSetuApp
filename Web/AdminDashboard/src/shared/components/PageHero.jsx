export function PageHero({ title, subtitle, actions = null }) {
  return (
    <section className="ac-hero-banner" aria-label={title}>
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="row" style={{ gap: 8 }}>{actions}</div> : null}
    </section>
  );
}

export default PageHero;
