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
- **Introduction Aurore Boréale** : animation procédurale fluide au premier lancement (0 Mo d’image externe, rejouable depuis **Paramètres & Inbox**).
- **Explorateur de pièces style Apple Home** : barre horizontale de **pastilles de pièces** (icône intelligente, température à 1 décimale, pastille du nombre de lumières allumées) filtrant directement la **grille d’appareils** en dessous, sans modale obligatoire. La pièce la plus utilisée à l’heure actuelle est sélectionnée automatiquement.
- **Adaptation progressive sur 30 jours & apprentissage passif** : mémorise localement dans `/data/db/aura.db` les actions effectuées dans Aura **et** celles déclenchées depuis vos interrupteurs physiques (NSPanel, interrupteurs muraux, assistants vocaux). Le calibrage évolue en **3 phases** :
  1. **Découverte rapide (J1–7)** : pondération renforcée sur les 3 derniers jours (**×1,6**) pour un ajustement immédiat.
  2. **Affinage hebdomadaire (J8–29)** : lissage progressif selon le jour de la semaine (**×1,4**) et la tranche horaire (±1 h).
  3. **Équilibre atteint (J30+, ≥ 40 interactions)** : ordre stabilisé tout en restant évolutif en permanence sur une fenêtre glissante de **60 jours** (nouveaux appareils, changement de routine — suivi visuel dans *Commandes rapides* et *Paramètres & Inbox*).
- **Automatisations intelligentes & natives Home Assistant** : repère vos habitudes récurrentes (app et interrupteurs physiques) pour proposer des automatisations prêtes à l’emploi, entièrement **modifiables avant validation et à tout moment ensuite** (nom, heure, jours, condition *Si quelqu’un est à la maison*, activation, suppression) et synchronisées nativement avec Home Assistant.
- **Association intelligente actionneur ↔ capteurs & nature personnalisable** : couplage automatique 1-à-1 (porte de garage sectionnelle animée ↔ capteur d’ouverture, prise ↔ puissance W, thermostat ↔ température), renommage automatique propre, et choix manuel de la nature de chaque carte (*Lampe, Garage, Électroménager, Console, Box Internet, Prise, etc.*) affichant son `entity_id` exact.
- **Écosystème communautaire auto-détecté (40+ add-ons & intégrations)** :
  - **Sécurité & Réseau** : **Alarmo** (clavier PIN sécurisé), **Frigate** (aperçus caméra via proxy), **AdGuard / Pi-hole**.
  - **Énergie** : **Linky**, **panneaux solaires** et **batteries maison** regroupés dans un hub de flux énergétique.
  - **Électroménager connecté** : **ConnectLife** (Hisense, Gorenje, Asko), **Home Connect** (Bosch/Siemens/Neff), **LG ThinQ**, **Miele**, **SmartThings**, **Whirlpool** et **Haier hOn** — toutes les sous-entités (prélavage, vapeur, essorage, départ différé, etc.) sont regroupées derrière le bouton **Options (N)** pour garder des grilles épurées.
  - **Gaming & Internet** : cartes dédiées pour **Xbox**, **PlayStation / PSN**, **Nintendo**, **Steam** et les box **Freebox**, **Orange**, **Sosh**, **Bbox**, **SFR**, **Starlink**.
- **Auto-découverte & Quarantaine douce (Inbox)** : écoute temps réel de `entity_registry_updated` et `device_registry_updated`. Les entités techniques (`RSSI`, `linkquality`, `child_lock`, `scale_protection`, `update`, `diagnostic`/`config`) sont isolées silencieusement.
- **Modes de la maison en 1 tap** : **Maison / Absent / Nuit / Vacances** avec extinction automatique des lumières, consigne chauffage éco (`17.0°` / `15.0°`) et proposition d’armement **Alarmo**.
- **Alertes proactives & détection d’anomalies** : porte de garage restée ouverte (> 15 min ou la nuit), fenêtre ouverte avec chauffage actif dans la même pièce, lumières allumées alors que personne n’est présent, charge élevée ou alerte **Tempo Rouge** — avec bouton de correction en 1 tap.
- **Coach Énergie (Linky / Tempo / Solaire ↔ Électroménager)** : recommandations automatiques en direct dans la carte énergie (surplus solaire, Heures Creuses, Tempo Rouge) avec accès rapide au départ différé de vos appareils.
- **Mode Veille Tablette Murale (Ambient Kiosk) & Mode Invité / Enfant** : écran de veille sobre après inactivité configurable (horloge, météo, énergie, alerte critique) et mode simplifié verrouillable par **code PIN haché côté serveur** masquant alarme, serrures, garage, automatisations et réglages.
- **Capsules dynamiques & Mode Démo intégré** : barre contextuelle des priorités (lumières allumées + *Tout éteindre*, fenêtres/portes ouvertes, batteries `< 15 %`, cycles en cours) et jeu de données complet en français testable hors Home Assistant.

---

## Sécurité dès la conception (Security by Design)

| Protection | Implémentation |
|---|---|
| **Zéro XSS** | Rendu JSX natif strict, zéro `dangerouslySetInnerHTML` / `innerHTML` / `eval`, validation URL `sanitizeSafeUrl`. |
| **Zéro fuite de secret** | `SUPERVISOR_TOKEN` utilisé uniquement côté serveur Go (y compris pour le proxy caméra `/api/camera/{entity_id}`), jamais exposé au navigateur ni aux logs. Les codes PIN alarme ne sont jamais journalisés. |
| **Zéro injection SQL** | Base `/data/db/aura.db` en 100 % requêtes préparées paramétrées (`?`) avec `modernc.org/sqlite`. |
| **CSP & En-têtes OWASP** | `Content-Security-Policy` stricte compatible Ingress, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`. |
| **Allowlist de services** | Contrôle strict des domaines autorisés (`light`, `switch`, `climate`, `cover`, `media_player`, `fan`, `lock`, `vacuum`, `lawn_mower`, `alarm_control_panel`, `button`, `input_boolean`, `input_select`, `select`, `number`, `humidifier`, `water_heater`, `valve`, `siren`, `remote`, `scene`, `script`) et des clés JSON transmises. |
| **Protection CSRF & WS** | Vérification `X-Ingress-Path`, IP Supervisor `172.30.32.2`, concordance `Origin`/`Host`/`X-Forwarded-Host`. |
| **Validation entrante** | Schémas **Zod** côté React pour `/api/bootstrap`, `/api/usage/scores` et chaque trame WebSocket. |
| **Conteneur non-root** | Image Alpine finale initialisée par `entrypoint.sh` puis exécutée sous l’utilisateur dédié `aura` (UID `10001`). |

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
    ├── entrypoint.sh          # Prépare /data/db et bascule en non-root via su-exec
    ├── CHANGELOG.md           # Historique détaillé des versions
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
