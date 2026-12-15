<svelte:head>
  <title>Tentang — Keyra E2EE 2FA</title>
</svelte:head>

<div class="about-page">
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <img src="/favicon.svg" alt="Keyra" class="brand-icon" />
        <span class="badge">KEYRA</span>
        <span class="subtitle">TENTANG</span>
      </div>
      <a href="/" class="back-btn">Kembali ke Vault</a>
    </div>
  </header>

  <main class="container">
    <section class="card author-card">
      <div class="card-header">
        <span class="tag">AUTHOR</span>
        <h1>Machfudin</h1>
      </div>
      <p class="desc">
        Keyra adalah aplikasi 2FA (TOTP) End-to-End Encrypted yang ringan dan sinkron lintas perangkat.
      </p>
      <div class="actions">
        <a
          href="https://github.com/machfudn"
          target="_blank"
          rel="noopener noreferrer"
          class="btn primary"
        >
          GitHub Profile (@machfudn)
        </a>
        <a
          href="https://github.com/machfudn/keyra"
          target="_blank"
          rel="noopener noreferrer"
          class="btn secondary"
        >
          Repository Keyra
        </a>
      </div>
    </section>

    <section class="releases-section">
      <h2 class="section-title">Platform &amp; Releases</h2>
      <div class="grid">
        <article class="card release-card">
          <span class="tag ext">CHROME EXTENSION</span>
          <h3>Extension Chrome</h3>
          <p>Akses cepat kode OTP langsung dari toolbar browser Chrome / Chromium.</p>
          <a
            href="https://github.com/machfudn/keyra/releases"
            target="_blank"
            rel="noopener noreferrer"
            class="btn secondary"
          >
            Buka Releases
          </a>
        </article>

        <article class="card release-card">
          <span class="tag mob">MOBILE APP</span>
          <h3>Mobile</h3>
          <p>Aplikasi mobile untuk membawa vault 2FA terenkripsi di perangkat Android.</p>
          <a
            href="https://github.com/machfudn/keyra/releases"
            target="_blank"
            rel="noopener noreferrer"
            class="btn secondary"
          >
            Buka Releases
          </a>
        </article>

        <article class="card release-card">
          <span class="tag web">WEB APP</span>
          <h3>Web</h3>
          <p>Kelola, impor, ekspor QR, dan sinkronisasi vault langsung dari browser.</p>
          <a href="/" class="btn primary">Buka Web App</a>
        </article>
      </div>
    </section>
  </main>
</div>

<style>
  .about-page {
    min-height: 100vh;
    background: #FFFDF7;
    color: #0A0A0A;
  }

  .topbar {
    border-bottom: 3px solid #0A0A0A;
    background: #FFFFFF;
    position: sticky;
    top: 0;
    z-index: 10;
  }

  .topbar-inner {
    max-width: 960px;
    margin: 0 auto;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .brand-icon {
    width: 28px;
    height: 28px;
    border: 2px solid #0A0A0A;
    box-shadow: 2px 2px 0 #0A0A0A;
  }

  .badge {
    font-weight: 900;
    font-size: 16px;
    letter-spacing: 0.04em;
  }

  .subtitle {
    font-size: 11px;
    font-weight: 800;
    padding: 2px 6px;
    border: 2px solid #0A0A0A;
    background: #FEF08A;
  }

  .back-btn,
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 800;
    text-decoration: none;
    color: #0A0A0A;
    border: 2px solid #0A0A0A;
    box-shadow: 3px 3px 0 #0A0A0A;
    background: #FFFFFF;
    transition: transform 0.1s ease, box-shadow 0.1s ease;
  }

  .back-btn:hover,
  .btn:hover {
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #0A0A0A;
  }

  .back-btn:active,
  .btn:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #0A0A0A;
  }

  .btn.primary {
    background: #FEF08A;
  }

  .btn.secondary {
    background: #FFFFFF;
  }

  .container {
    max-width: 960px;
    margin: 0 auto;
    padding: 24px 16px 48px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .card {
    border: 3px solid #0A0A0A;
    background: #FFFFFF;
    box-shadow: 5px 5px 0 #0A0A0A;
    padding: 20px;
  }

  .tag {
    display: inline-block;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.05em;
    padding: 2px 8px;
    border: 2px solid #0A0A0A;
    background: #E0F2FE;
    margin-bottom: 10px;
  }

  .tag.ext {
    background: #DCFCE7;
  }

  .tag.mob {
    background: #FCE7F3;
  }

  .tag.web {
    background: #FEF08A;
  }

  h1 {
    margin: 0 0 8px;
    font-size: 24px;
    font-weight: 900;
  }

  .desc {
    margin: 0 0 16px;
    font-size: 14px;
    line-height: 1.5;
    color: #262626;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .section-title {
    margin: 0 0 12px;
    font-size: 16px;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }

  .release-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .release-card h3 {
    margin: 0 0 6px;
    font-size: 18px;
    font-weight: 900;
  }

  .release-card p {
    margin: 0 0 16px;
    font-size: 13px;
    line-height: 1.45;
    color: #333333;
    flex: 1;
  }

  @media (max-width: 768px) {
    .grid {
      grid-template-columns: 1fr;
    }
  }
</style>
