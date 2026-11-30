# Mesure d’audience (PostHog)

Code : [`src/ui/analytics.svelte.ts`](../src/ui/analytics.svelte.ts) · bandeau : [`src/ui/CookieBanner.svelte`](../src/ui/CookieBanner.svelte).

## Consentement

| Réponse du visiteur | Mesure                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------- |
| Pas encore répondu  | Sans cookie (`cookieless_mode: 'on_reject'`), visiteur anonyme renouvelé chaque jour    |
| Refusé              | Idem                                                                                    |
| Accepté             | Cookie PostHog : les visites d’une même personne sont reliées (retours, partages reçus) |

Le choix est gardé dans `localStorage` (`epure:cookies:v1`) ; le lien « Cookies » du pied de page rouvre le bandeau.

**À activer dans PostHog** : _Project settings → Web analytics → Cookieless server hash mode_. Sans ce réglage, PostHog ignore les événements envoyés sans cookie.

## Activation

- Clé publique du projet dans `VITE_POSTHOG_KEY` (fichier `.env.production`, versionné : la clé `phc_…` est publique).
- Hôte : `VITE_POSTHOG_HOST`, par défaut `https://eu.i.posthog.com`.
- Actif seulement dans le build de production, jamais sous Playwright (`navigator.webdriver`). En local : `VITE_POSTHOG_DEV=true` (configuration `epure-analytics` de `.claude/launch.json`).

## Ne pas compter ses propres visites

Ouvrir une fois le site avec `?interne` (par exemple `https://…/?interne`) : ce navigateur n’est plus mesuré, ni par PostHog ni par Vercel Web Analytics, et le bandeau n’apparaît plus. Le marqueur est retiré de l’adresse dès la lecture (il ne passe donc pas dans les liens partagés) et retenu dans `localStorage` (`epure:internal:v1`). À refaire sur chaque navigateur et appareil ; `?interne=non` annule.

## Événements

| Événement              | Quand                                                          | Propriétés                                                  |
| ---------------------- | -------------------------------------------------------------- | ----------------------------------------------------------- |
| `$pageview`            | Arrivée sur le site (une fois par visite)                      | `landing_config`, `from_share`, `share_id`, `config_code`   |
| `link_opened`          | Arrivée avec une configuration dans l’adresse                  | `via` (`share` ou `link`), `share_id`, `config_code`        |
| `variant_selected`     | Option retenue sur une ligne (arrêt de 1,5 s ou changement)    | `row`, `variant`                                            |
| `settings_saved`       | Réglage enregistré (couleurs, dimensions, panneau de l’aperçu) | `panel`, `from`                                             |
| `share_opened`         | Ouverture du panneau Partager                                  | `share_id`                                                  |
| `configuration_shared` | Action de partage                                              | `method` (`whatsapp`, `copy_link`, `email`…), `share_id`    |
| `cookie_consent`       | Réponse au bandeau                                             | `consent`                                                   |
| `$pageleave`           | Départ                                                         | (propriétés communes ci-dessous : la montre finale)         |

Propriétés communes, mises à jour à chaque changement : `config_code` (le code du lien, sans `#`) et `cfg_<ligne>` (identifiant de l’option affichée sur chaque ligne visible, `custom` pour une valeur libre).

## Lire les partages

- **Par le bouton** : `configuration_shared`, ventilé par `method`.
- **Par les visites** : chaque ouverture du panneau Partager crée un `share_id` ajouté au lien (`?view=3d&s=…`). `link_opened` avec ce `share_id` compte les visites amenées par ce lien ; plusieurs visiteurs distincts sur le même `share_id` = lien réellement diffusé.
- **Liens copiés depuis la barre d’adresse** (sans `share_id`) : `link_opened` avec `via = link`, regroupé par `config_code`.
