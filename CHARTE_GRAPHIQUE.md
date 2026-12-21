<div align="center">
  <img src="docs/logo.svg" alt="Aura Dashboard Logo" width="84" />
  <h1>Charte Graphique — Aura Dashboard</h1>
  <p><em>Identité visuelle officielle · Design System Aura · Dépôt GitHub &amp; Interface Home Assistant</em></p>
</div>

---

## 1. Identité & Positionnement

**Aura Dashboard** incarne une domotique **calme, lisible, adaptative et sécurisée par conception**.

| Pilier | Intention visuelle |
|---|---|
| **Clarté sereine** | Surface épurée, absence de bruit diagnostic, hiérarchie typographique immédiate. |
| **Lumière vivante** | Fonds ambiants évoluant selon l’heure du jour et halos reflétant la vraie couleur des éclairages. |
| **Glassmorphism épuré** | Translucidité subtile (`backdrop-blur`), bordures ultra-fines semi-transparentes, ombres diffuses. |
| **Confiance invisible** | Code couleur discret pour l’état de sécurité, zéro jargon technique exposé à l’utilisateur. |

---

## 2. Logo & Déclinaisons

| Fichier | Usage | Format recommandé |
|---|---|---|
| [`docs/logo.svg`](docs/logo.svg) | Emblème vectoriel officiel (web, GitHub, docs, avatars). | SVG scalable |
| [`aura_dashboard/icon.png`](aura_dashboard/icon.png) | Icône carrée officielle dans Home Assistant Supervisor (prête à l’emploi). | PNG 512×512 |
| [`aura_dashboard/logo.png`](aura_dashboard/logo.png) | Logo horizontal officiel dans la boutique Home Assistant (prêt à l’emploi). | PNG 1024×299 (fond `#0B1120`) |
| [`docs/banner.jpg`](docs/banner.jpg) | Bannière d’en-tête du `README.md` GitHub et réseaux. | JPG 16:9 |

### Règles de protection & d’usage
- **Zone d’exclusion :** conserver une marge libre minimale équivalente à **25 %** de la largeur du prisme « A » sur chaque côté.
- **Taille minimale :** ne jamais afficher l’emblème en dessous de **24 px** ; privilégier `docs/logo.svg` pour tout affichage vectoriel ou Retina.
- **Fond recommandé :** sombre profond (`#0B1120` à `#0F172A`) pour préserver le halo lumineux ambre/azur.
- **Interdictions :**
  - Ne pas déformer ou étirer les proportions.
  - Ne pas remplacer le dégradé ambre → azur par des couleurs saturées non validées.
  - Ne pas ajouter d’ombre portée noire dure ni de contour épais.
  - Ne pas poser le logo sur une photographie très contrastée sans calque d’assombrissement.

---

## 3. Palette Chromatique Officielle

![Palette officielle Aura Dashboard](docs/palette.svg)

### Couleurs de marque & sémantiques

| Rôle | Nom | HEX | Usage principal |
|---|---|---|---|
| **Fond signature** | Midnight | `#0B1120` | Fond sombre de référence, logo, icône, bannière GitHub. |
| **Éclairage & Focus** | Ambre Lumière | `#F59E0B` | Lumières actives, capsules éclairage, badges d’attention douce. |
| **Ouvertures & Flux** | Azur Ouverture | `#38BDF8` | Portes/fenêtres ouvertes, sparklines neutres, cycles actifs. |
| **Sécurité & Connexion** | Émeraude | `#10B981` | Connexion HA active, entités techniques isolées, validation Inbox. |
| **Découverte IA** | Indigo Inbox | `#6366F1` | Nouvel équipement détecté, suggestions contextuelles. |
| **Alerte prioritaire** | Corail Alerte | `#F43F5E` | Batteries faibles `< 15 %`, erreur réseau, action de réinitialisation. |

### Dégradés ambiants horaires (dynamiques)

L’arrière-plan évolue subtilement selon l’heure locale (`App.tsx` + `index.css`) :

| Période | Plage horaire | Mode Clair | Mode Sombre |
|---|---|---|---|
| **Matin** (`ambient-morning`) | 06h–11h | Pêche douce (`#FED7AA`) + Bleu ciel (`#BAE6FD`) sur `#F8FAFC` | Ambre discret + Cyan profond sur `#0B1120` |
| **Jour** (`ambient-day`) | 11h–18h | Ciel pâle (`#E0F2FE`) + Menthe légère (`#DCFCE7`) sur `#F1F5F9` | Bleu nuit (`#1E40AF/22`) + Sarcelle sur `#090D16` |
| **Soir** (`ambient-evening`) | 18h–22h | Abricot chaud (`#FDBA74`) + Rose poudré (`#F472B6`) sur `#FFF7ED` | Ambre chaud + Prune douce sur `#0F0A17` |
| **Nuit** (`ambient-night`) | 22h–06h | Indigo doux (`#6366F1/22`) + Azur léger sur `#E2E8F0` | Indigo profond (`#4338CA/26`) + Émeraude nuit sur `#05070E` |

---

## 4. Typographie & Hiérarchie

- **Police principale :** `Inter`, avec fallback natif `ui-sans-serif, system-ui, -apple-system, sans-serif`.
- **Chiffres de mesure :** utiliser systématiquement `tabular-nums` (températures, humidité, pourcentages, luminosité, heure) pour éviter tout décalage visuel lors des mises à jour temps réel.

| Niveau | Taille / Graisse | Tracking | Usage |
|---|---|---|---|
| **Titre principal (Salutation)** | `text-3xl sm:text-4xl` · SemiBold (600) | `tracking-tight` | Salutation *Bonjour / Bonsoir* |
| **Titre de pièce / Modale** | `text-lg` à `text-2xl` · SemiBold (600) | `tracking-tight` | Nom de l’`Area`, en-têtes de tiroirs |
| **En-tête de section** | `text-sm` · SemiBold (600) Majuscules | `tracking-wider` | *Accès rapide*, *Pièces* |
| **Métadonnées & Date** | `text-xs` · Medium (500) Majuscules | `tracking-widest` | Date, heure, étiquettes *DÉMO* |
| **Corps & Contrôles** | `text-sm` · Medium (500) | Normal | Noms d’entités, boutons |
| **Légendes & États** | `text-xs` · Regular (400) | Normal | *Allumée · 78%*, *Actuelle : 20.6°C* |

---

## 5. Surfaces Glassmorphism & Élévation

| Classe CSS | Mode Clair | Mode Sombre | Rayon |
|---|---|---|---|
| `.glass-card` | `bg-white/65`, `border-white/60`, `backdrop-blur-xl` | `bg-slate-900/55`, `border-white/10`, `backdrop-blur-xl` | `24px` (`rounded-3xl`) |
| `.glass-pill` | `bg-white/70`, `border-white/70`, `backdrop-blur-lg` | `bg-slate-900/65`, `border-white/10`, `backdrop-blur-lg` | `9999px` (`rounded-full`) |
| `.glass-modal` | `bg-white/85`, `border-white/70`, `backdrop-blur-2xl` | `bg-slate-900/90`, `border-white/15`, `backdrop-blur-2xl` | `24px` (`rounded-3xl`) |

- **Halos contextuels :** disques floutés (`blur-2xl` / `blur-3xl`, opacité `30–35 %`) teintés par la couleur RGB réelle de la lampe active.
- **Contraste minimal :** viser un ratio **AA (4.5:1)** sur tout texte principal grâce aux tons `slate-900` (clair) et `white` / `slate-100` (sombre).

---

## 6. Grille Bento & Micro-interactions

- **Grille adaptative :** `grid-flow-dense`, 1 colonne (mobile), 2 colonnes (tablette), 4 colonnes (desktop).
  - Tuiles standard (`1×1`) : pièces compactes.
  - Tuiles larges (`2×1` / `col-span-2`) : pièce principale ou pièce contenant 5+ entités.
- **Physique des animations (Framer Motion) :**
  - Ouverture modales & tiroirs : ressort `{ type: "spring", stiffness: 320, damping: 28 }` (fluide, sans rebond excessif).
  - Appui tactile : `whileTap={{ scale: 0.96 }}` sur capsules et tuiles rapides.
  - Appareils en cours de cycle (lave-linge, recharge, alarme) : animation `aura-cycle-pulse` de `2.4s` en boucle douce.
- **Stabilité (mémoire musculaire) :** l’ordre des pièces et des favoris épinglés reste fixe entre chaque chargement.

---

## 7. Kit GitHub & Badges Harmonisés

Utiliser le style `for-the-badge` ou `flat-square` avec la palette officielle :

```markdown
![Home Assistant](https://img.shields.io/badge/Home%20Assistant-Add--on-38BDF8?style=for-the-badge&logo=homeassistant&logoColor=white)
![Ingress](https://img.shields.io/badge/Auth-Ingress%20Zero--Config-10B981?style=for-the-badge&logo=shield&logoColor=white)
![Build Local](https://img.shields.io/badge/Build-Local%20(Sans%20GHCR)-F59E0B?style=for-the-badge&logo=docker&logoColor=white)
![Stack](https://img.shields.io/badge/Go%20%2B%20React%2018-Design%20%C3%89pur%C3%A9-6366F1?style=for-the-badge)
```

### Structure recommandée des visuels du dépôt
1. En-tête `README.md` centré avec `docs/banner.jpg` (`width="100%"`).
2. Ligne de badges harmonisés.
3. Bouton officiel **My Home Assistant** d’installation en 1 clic immédiatement visible au-dessus de la ligne de flottaison.
4. Tableau comparatif des garanties sécurité & fonctionnalités.
5. Lien vers cette charte graphique (`CHARTE_GRAPHIQUE.md`).
