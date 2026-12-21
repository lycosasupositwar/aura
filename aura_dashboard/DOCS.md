# Documentation — Aura Dashboard

Bienvenue dans **Aura Dashboard**, votre tableau de bord intelligent, auto-découvrant et sécurisé intégré directement dans **Home Assistant Ingress**.

## Utilisation

- Cliquez sur **Aura Dashboard** dans la barre latérale (activez *Afficher dans la barre latérale* dans l’onglet **Infos**).
- Aucun token Long-Lived n’est nécessaire : l’authentification passe intégralement par **Home Assistant Ingress**.
- **Explorateur de pièces style Apple Home** : touchez une pastille de pièce en haut pour afficher directement ses appareils (température à 1 décimale, compteur de lumières allumées, contrôle *Lumières* rapide et bouton *Détails*). Les appareils sans pièce apparaissent sous **Autres**.
- **Personnaliser une carte** : touchez l’icône **Formes** d’une carte pour consulter son `entity_id` exact, ses capteurs liés automatiquement, et changer sa nature (*Lampe, Garage, Électroménager, Console, Box Internet, Prise, etc.*).
- Les préférences (favoris épinglés, entités masquées, natures personnalisées, thème, Inbox et historique d’usage) sont enregistrées localement dans `/data/db/aura.db`.
- L’animation d’ouverture **Aurore Boréale** est jouée au premier lancement et peut être revue à tout moment depuis **Paramètres & Inbox**.

## Mettre Aura Dashboard à l’ouverture (HA Companion & Tablette)

- Ouvrez **Paramètres & Inbox → Démarrage & Accès direct** dans Aura Dashboard pour copier en 1 clic le **chemin exact** (`/xxxxxxxx_aura_dashboard`) ou l’**URL complète**.
- **HA Companion (Android) :** *Paramètres → Application compagnon → Serveur → Page de démarrage* → collez le chemin copié.
- **iOS / Android :** créez un raccourci d’écran d’accueil vers ce chemin.
- **Navigateur / Fully Kiosk :** utilisez l’URL complète comme page d’accueil.
- **Barre latérale HA :** *Profil → Modifier l’ordre de la barre latérale* → placez **Aura Dashboard** en 1ʳᵉ position.

## Options disponibles

```yaml
demo_mode: false   # Active le jeu de données fictives françaises pour tester sans agir sur vos appareils
log_level: "info"  # Niveau de logs serveur : debug | info | warn | error
```

## Auto-découverte & Inbox

- Les nouvelles entités utiles détectées automatiquement apparaissent dans une capsule discrète en haut de l’écran et dans le tiroir **Paramètres & Inbox**.
- Les entités techniques ou de diagnostic (`linkquality`, `signal_strength`, `rssi`, `child_lock`, `scale_protection`, `update`, catégories `diagnostic`/`config`) sont automatiquement isolées en quarantaine pour garder l’écran principal épuré.

## Écosystème & Électroménager connecté

- Aura détecte automatiquement plus de **40 add-ons et intégrations** : **Alarmo**, **Frigate**, **AdGuard / Pi-hole**, **Linky / Solaire / Batteries**, **Xbox / PlayStation (PSN) / Nintendo / Steam**, et les box **Freebox / Orange / Sosh / Bbox / SFR / Starlink**.
- **Porte de garage sectionnelle animée** : associe automatiquement le contact sec au capteur d’ouverture sans confondre les prises connectées ni les relais muraux.
- **ConnectLife, Home Connect, LG ThinQ, Miele, SmartThings, Whirlpool, Haier hOn** : chaque appareil est regroupé en une seule carte unifiée. Toutes ses options (prélavage, vapeur, essorage, départ différé, boutons et sélecteurs) sont masquées des grilles principales et accessibles proprement via le bouton **Options (N)**.

## Apprentissage progressif (30 jours) & équilibre

- Aura mémorise localement l’heure et le jour de vos actions **dans l’application** mais aussi depuis vos **interrupteurs physiques** (NSPanel, interrupteurs muraux, automatisations, assistants vocaux) avec anti-doublon de 5 secondes.
- Le calibrage s’affine automatiquement jusqu’à **30 jours** en 3 phases (suivies dans **Paramètres & Inbox → Calibrage adaptatif** et via la pastille à côté de **Commandes rapides**) :
  1. **Découverte rapide (J1–7)** : les 3 derniers jours pèsent **×1,6** pour réagir rapidement sur une installation neuve.
  2. **Affinage hebdomadaire (J8–29)** : pondération progressive par récence (J4–14 : **×1,2**, J15–30 : **×1,0**), jour de la semaine (**×1,4**) et tranche horaire (±1 h).
  3. **Équilibre atteint (J30+, ≥ 40 interactions)** : l’interface se stabilise tout en continuant de s’ajuster en douceur sur une fenêtre glissante de **60 jours** (les habitudes > 30 jours passent à **×0,6**).
- Les scores se rafraîchissent automatiquement après chaque action et toutes les 10 minutes, et la pièce la plus utilisée à l’heure actuelle est sélectionnée par défaut à l’ouverture.
- Vous pouvez à tout moment **épingler** une tuile (prioritaire et stable), la **masquer** ou **réinitialiser l’apprentissage** depuis le tiroir **Paramètres & Inbox**.

## Automatisations intelligentes (natives Home Assistant)

- Dès qu’une habitude fiable se répète (au moins 3 fois sur 2 jours différents), Aura propose une automatisation dans la section **Automatisations intelligentes**.
- Avant validation, vous pouvez tout ajuster : **nom**, **appareil**, **action** (*Allumer/Ouvrir* ou *Éteindre/Fermer*), **heure exacte**, **jours actifs** et condition **Uniquement si quelqu’un est à la maison**.
- Une fois créée, l’automatisation est enregistrée **nativement dans Home Assistant** (préfixe `aura_`) : elle fonctionne même si Aura redémarre et reste **100 % modifiable, désactivable ou supprimable** depuis Aura comme depuis *Paramètres → Automatisations* de Home Assistant.

## Modes maison, Alertes proactives, Coach Énergie, Veille & Invité

- **Modes de la maison (1 tap)** : *Maison*, *Absent*, *Nuit* et *Vacances* orchestrent lumières, consignes de chauffage et proposition d’armement **Alarmo**.
- **Alertes proactives** : détection automatique de porte de garage ouverte (> 15 min ou la nuit), fenêtre ouverte avec chauffage actif, lumières oubliées en votre absence et forte charge / Tempo Rouge, avec bouton de correction directe.
- **Coach Énergie** : corrèle **Linky (HC/HP, Tempo)** et **surplus solaire** avec un raccourci vers les options de votre électroménager (**ConnectLife**, etc.).
- **Mode Veille Tablette Murale** : activable manuellement (icône écran en haut à droite) ou automatiquement après 2 à 30 min d’inactivité (réglable dans *Paramètres & Inbox*).
- **Mode Invité / Enfant** : masque alarme, serrures, porte de garage, automatisations et paramètres, avec protection optionnelle par **code PIN (4–8 chiffres) haché côté serveur**.

## Compilation locale (sans GHCR)

Cet add-on n’utilise aucune image pré-construite externe : Home Assistant le compile directement à partir du `Dockerfile` officiel présent dans le dépôt `https://github.com/lycosasupositwar/aura`.
