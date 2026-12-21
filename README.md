<div align="center">
  <img src="docs/banner.jpg" alt="Aura Dashboard — Home Assistant Add-on" width="100%" />

  <h1>Aura Dashboard</h1>
  <p><strong>Dashboard Home Assistant intelligent, auto-découvrant, auto-apprenant, ultra-sécurisé et visuellement épuré.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Home%20Assistant-Add--on-38BDF8?style=for-the-badge&logo=homeassistant&logoColor=white" alt="Home Assistant Add-on" />
    <img src="https://img.shields.io/badge/Auth-Ingress%20Zero--Config-10B981?style=for-the-badge" alt="Ingress Zero-Config" />
    <img src="https://img.shields.io/badge/Build-Local%20(Sans%20GHCR)-F59E0B?style=for-the-badge&logo=docker&logoColor=white" alt="Build local sans GHCR" />
    <img src="https://img.shields.io/badge/Go%201.23%20%2B%20React%2018-Design%20%C3%89pur%C3%A9-6366F1?style=for-the-badge" alt="Go + React 18" />
  </p>

  <br />

  <h2>Installation en 1 clic (Zéro configuration)</h2>
  <p>Aucune image GHCR externe, aucun token à copier, aucun fichier YAML à éditer.<br />Home Assistant compile automatiquement l’add-on localement depuis ce dépôt.</p>

  <a href="https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Flycosasupositwar%2Faura" target="_blank" rel="noreferrer">
    <img src="https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg" alt="Ajouter le dépôt Aura Dashboard à Home Assistant" height="48" />
  </a>

  <p><sub>Si le bouton ne redirige pas automatiquement, utilisez l’URL du dépôt : <code>https://github.com/lycosasupositwar/aura</code></sub></p>
</div>

---

## Comment installer (3 clics, rien à faire)

1. **Cliquez sur le bouton bleu ci-dessus** *(« Add Repository to My Home Assistant »)* et validez l’ajout du dépôt dans votre instance.
2. Ouvrez **Aura Dashboard** dans la boutique des modules complémentaires et cliquez sur **Installer** *(la compilation locale démarre automatiquement — sans GHCR)*.
3. Activez **Afficher dans la barre latérale**, cliquez sur **Démarrer**, puis ouvrez **Aura Dashboard** dans le menu gauche. **C’est prêt !**

---

## Mettre Aura Dashboard à l’ouverture (HA Companion & Navigateur)

Dans Aura Dashboard, ouvrez **Paramètres & Inbox → Démarrage & Accès direct** : le chemin exact de votre instance (ex. `/a1b2c3d4_aura_dashboard`) et l’URL complète sont prêts avec un bouton **Copier**.

### Sur l’application Home Assistant Companion
- **Android (ouverture automatique) :** allez dans **Paramètres → Application compagnon → Serveur → Page de démarrage** et collez le chemin copié (`/xxxxxxxx_aura_dashboard`).
- **Android & iOS (raccourci en 1 tap) :** créez un raccourci ou widget d’écran d’accueil pointant vers ce même chemin `/xxxxxxxx_aura_dashboard`.

### Sur navigateur classique / tablette murale
- **Favori / PWA / Kiosk (Fully Kiosk, Chrome, Safari) :** définissez l’URL complète copiée (`https://<votre-ha>/xxxxxxxx_aura_dashboard`) comme page d’accueil.
- **Première position dans la barre latérale HA :** cliquez sur votre **Profil** (en bas à gauche) → **Modifier l’ordre et masquer les éléments de la barre latérale** → glissez **Aura Dashboard** tout en haut.

---

## Fonctionnalités clés

- **Authentification Zero-Config (Ingress)** : accessible depuis la barre latérale Home Assistant, tablette murale ou smartphone sans jamais manipuler de token Long-Lived.
- **Design System Aura** : grille **Bento adaptative**, surfaces **glassmorphism**, halos lumineux reflétant la vraie couleur des lampes et ambiance dynamique selon l’heure (Matin / Jour / Soir / Nuit).
- **Auto-découverte & Quarantaine douce (Inbox)** : écoute temps réel de `entity_registry_updated` et `device_registry_updated`. Les entités techniques (`RSSI`, `linkquality`, `update`, `diagnostic`/`config`) sont isolées silencieusement.
- **Apprentissage contextuel local** : base **SQLite** (pur Go) persistée dans `/data/aura.db` qui propose dans *Accès rapide* les appareils utilisés à l’heure actuelle tout en respectant votre mémoire musculaire (épingler / masquer).
- **Capsules dynamiques** : barre contextuelle affichant uniquement ce qui compte (lumières allumées + *Tout éteindre*, fenêtres/portes ouvertes, batteries `< 15 %`, appareils en cours de cycle).
- **Mode Démo intégré** : testable instantanément hors Home Assistant avec un jeu de données complet en français.

---

## Sécurité dès la conception (Security by Design)

| Protection | Implémentation |
|---|---|
| **Zéro XSS** | Rendu JSX natif strict, zéro `dangerouslySetInnerHTML` / `innerHTML` / `eval`, validation URL `sanitizeSafeUrl`. |
| **Zéro fuite de secret** | `SUPERVISOR_TOKEN` utilisé uniquement côté serveur Go, jamais exposé au navigateur ni aux logs. |
| **Zéro injection SQL** | 100 % requêtes préparées paramétrées (`?`) avec `modernc.org/sqlite`. |
| **CSP & En-têtes OWASP** | `Content-Security-Policy` stricte compatible Ingress, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`. |
| **Allowlist de services** | Contrôle strict des domaines (`light`, `switch`, `climate`, `cover`, `media_player`, `fan`, `lock`, `vacuum`, `scene`, `script`) et des clés JSON transmises. |
| **Protection CSRF & WS** | Vérification `X-Ingress-Path`, IP Supervisor `172.30.32.2`, concordance `Origin`/`Host`. |
| **Validation entrante** | Schémas **Zod** côté React pour `/api/bootstrap` et chaque trame WebSocket. |
| **Conteneur non-root** | Image Alpine finale exécutée sous l’utilisateur dédié `aura` (UID `10001`). |

---

## Architecture du dépôt

```text
aura/
├── repository.yaml            # Métadonnées du dépôt Home Assistant Supervisor
├── README.md                  # Page d’accueil GitHub & bouton d’installation 1 clic
├── CHARTE_GRAPHIQUE.md        # Charte graphique complète Aura Dashboard
├── docs/
│   ├── banner.jpg             # Bannière hero GitHub
│   ├── icon.jpg               # Source haute résolution de l’icône
│   ├── logo.jpg               # Source haute résolution du logo
│   ├── logo.svg               # Emblème vectoriel officiel
│   └── palette.svg            # Palette chromatique officielle
└── aura_dashboard/            # Add-on Home Assistant (build local via Dockerfile)
    ├── config.yaml            # Manifeste Supervisor (sans image GHCR)
    ├── Dockerfile             # Build multi-stage Node 22 → Go 1.23 → Alpine non-root
    ├── DOCS.md                # Documentation intégrée dans Home Assistant
    ├── icon.png               # Icône officielle 512×512 (boutique Home Assistant)
    ├── logo.png               # Logo horizontal officiel (boutique Home Assistant)
    ├── backend/               # Serveur Go unique, proxy sécurisé, SQLite & //go:embed
    └── frontend/              # Interface React 18 / TypeScript strict / Tailwind / Zod
```

---

## Charte graphique & Développement

- Consultez la [**Charte Graphique complète (`CHARTE_GRAPHIQUE.md`)**](CHARTE_GRAPHIQUE.md) pour les tokens couleurs, la typographie, le glassmorphism, les règles de logo et le kit GitHub.
- Pour lancer le projet en **Mode Démo** en local :
  ```bash
  # Backend Go
  cd aura_dashboard/backend && DEMO_MODE=true DATA_DIR=./tmp-data go run ./cmd/server

  # Frontend React (bascule automatiquement en Mode Démo si le backend est arrêté)
  cd aura_dashboard/frontend && npm install && npm run dev
  ```
