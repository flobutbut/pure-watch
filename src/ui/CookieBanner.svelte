<script lang="ts">
  /**
   * Choix des cookies de mesure d'audience : discret, en bas de page, sans bloquer la montre.
   * Affiché tant que le visiteur n'a pas répondu, ou rouvert par le lien « Cookies » du pied.
   */
  import Button from './kit/Button.svelte';
  import { cookies, setConsent } from './analytics.svelte';
  import { t } from './i18n.svelte';

  let acceptButton = $state<HTMLElement>();
  // Rouvert à la demande : le focus va au bandeau, comme pour un panneau.
  $effect(() => {
    if (cookies.asking) acceptButton?.querySelector('button')?.focus({ preventScroll: true });
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && cookies.asking) {
      event.stopPropagation();
      cookies.asking = false;
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="cookies" aria-label={t().cookies.label} {onkeydown}>
  <p class="text">{t().cookies.text}</p>
  {#if cookies.consent !== 'pending'}
    <p class="current">{t().cookies.current(cookies.consent === 'granted')}</p>
  {/if}
  <div class="actions">
    <Button variant="quiet" onclick={() => setConsent('denied')}>{t().cookies.refuse}</Button>
    <span bind:this={acceptButton}>
      <Button variant="primary" onclick={() => setConsent('granted')}>
        {t().cookies.accept}
      </Button>
    </span>
  </div>
</section>

<style>
  .cookies {
    position: fixed;
    left: calc(18px + env(safe-area-inset-left));
    bottom: calc(64px + env(safe-area-inset-bottom));
    z-index: 40;
    width: min(360px, calc(100vw - 36px));
    padding: 16px 16px 14px;
    border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent);
    border-radius: var(--radius-m);
    background: color-mix(in srgb, var(--veil) 94%, transparent);
    color: var(--ink);
    box-shadow: 0 12px 32px rgb(0 0 0 / 0.18);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
  }
  .text,
  .current {
    margin: 0 0 12px;
    font-size: var(--text-s);
    line-height: 1.5;
  }
  .current {
    margin-top: -6px;
    color: var(--ink-soft);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  @media (max-width: 480px) {
    .cookies {
      left: 10px;
      right: 10px;
      bottom: calc(52px + env(safe-area-inset-bottom));
      width: auto;
    }
  }
</style>
