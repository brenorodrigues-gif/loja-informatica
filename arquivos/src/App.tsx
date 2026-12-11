function App() {
  return (
    <main className="foundation-screen">
      <section className="foundation-card" aria-labelledby="foundation-title">
        <p className="foundation-eyebrow">LOJA DE INFORMÁTICA</p>
        <h1 id="foundation-title">Fundação do projeto</h1>
        <p className="foundation-description">
          A base técnica está pronta para receber as próximas etapas do catálogo digital.
        </p>

        <div className="foundation-status" role="status">
          <span className="foundation-status-indicator" aria-hidden="true" />
          <span>Ambiente inicial configurado</span>
        </div>

        <ul className="foundation-stack" aria-label="Tecnologias da fundação">
          <li>React</li>
          <li>Vite</li>
          <li>TypeScript</li>
        </ul>

        <p className="foundation-note">
          Esta tela é provisória. A identidade visual será trabalhada na fase de refinamento.
        </p>
      </section>
    </main>
  );
}

export default App;
