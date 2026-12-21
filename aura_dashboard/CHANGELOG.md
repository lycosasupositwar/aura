# Changelog — Aura Dashboard

## 1.15.1
- **Correctif critique blocage de chargement (`sqlite.go`) :** résolution d’un deadlock SQLite (`SetMaxOpenConns(1)`) dans `GetAutomationSuggestions` qui bloquait indéfiniment `/api/bootstrap` et `/api/automations`. Les requêtes auxiliaires (`dismissed_suggestions` et `aura_automations`) sont désormais exécutées et fermées **avant** l’ouverture du curseur principal sur `usage_events`, avec `COALESCE` sur `AVG` et `GROUP_CONCAT`.

## 1.15.0
- **Modes de la maison en 1 tap (`HouseModesBar.tsx`) :** bascule rapide **Maison / Absent / Nuit / Vacances** avec orchestration multi-appareils (extinction des lumières, baisse de chauffage éco `17.0°` / `15.0°`, proposition d’armement Alarmo) et persistance dans SQLite.
- **Alertes proactives & détection d’anomalies (`anomalies.ts`, `AnomalyBanner.tsx`) :**
  - Porte de garage ouverte > 15 min ou la nuit (action directe **Fermer**).
  - Fenêtre ouverte + chauffage actif dans la même pièce (action **Couper chauffage**).
  - Lumières laissées allumées alors que personne n’est présent (action **Tout éteindre**).
  - Charge réseau élevée (≥ 6 kW) ou **Tempo Rouge** avec forte consommation (≥ 2,5 kW).
- **Coach Énergie (`energy.ts`, `EnergyHubCard.tsx`) :** conseils intelligents croisant **Linky (Tempo / HC-HP)** et **surplus solaire** avec un raccourci direct vers les options / départ différé de votre électroménager (**ConnectLife**, etc.).
- **Mode Veille Tablette Murale (`AmbientScreensaver.tsx`) :** écran OLED sobre (horloge géante, date, météo 1 décimale, flux solaire/Linky, alerte critique principale) avec délai d’inactivité configurable (2 à 30 min) et réveil instantané au toucher.
- **Mode Invité / Verrouillage enfant (`GuestUnlockModal.tsx`, `handlers.go`) :** masque alarme, serrures, porte de garage, automatisations, modes maison et paramètres. Protection optionnelle par **code PIN 4–8 chiffres haché côté serveur (SHA-256 + `subtle.ConstantTimeCompare`)**, jamais exposé au navigateur ni aux logs.

## 1.14.0
- **Suggestions & création d’automatisations natives Home Assistant (`automations.go`, `AutomationsPanel.tsx`, `AutomationModal.tsx`) :**
  - Détection automatique des habitudes récurrentes (≥ 3 occurrences sur ≥ 2 jours distincts, actions Aura et interrupteurs physiques `external.turn_on` / `external.turn_off`).
  - Panneau **Automatisations intelligentes** sur l’écran *Aujourd’hui* affichant les suggestions détectées (avec pourcentage de confiance et bouton **Valider & Modifier** / **Ignorer**) et la liste de vos automatisations Aura (badge **Native HA**, interrupteur actif/inactif, bouton **Modifier**).
  - Éditeur complet avant création **et** modifiable dans le temps : nom, appareil, action (`Allumer / Ouvrir` ou `Éteindre / Fermer`), heure exacte, jours actifs (`Semaine`, `Week-end`, `Tous` ou sélection libre), condition *Uniquement si quelqu’un est à la maison* (`zone.home > 0`), suppression.
  - Synchronisation native via l’API Core `/api/config/automation/config/<id>` + `automation.reload` (IDs strictement préfixés `aura_`, 100 % validés côté Go et SQL paramétré).

## 1.13.0
- **Adaptation progressive sur 30 jours & équilibre automatique (`sqlite.go`, `handlers.go`, `useHomeAssistant.ts`) :**
  - Nouveau calcul `GetLearningStatus` côté Go/SQLite suivant les 3 phases d’apprentissage : **Découverte rapide** (J1–7), **Affinage hebdomadaire** (J8–29) et **Équilibre atteint** (30 jours + ≥ 40 interactions).
  - Pondération par **récence** (`julianday`) sur une fenêtre glissante de **60 jours** : les actions des 3 derniers jours pèsent ×1,6 (idéal sur une installation neuve ou lors d’un changement d’habitudes), J4–14 ×1,2, J15–30 ×1,0 et > 30 j ×0,6.
  - Rafraîchissement automatique des scores après chaque action (debounce 1,5 s) et toutes les 10 minutes afin que le dashboard continue de s’ajuster en direct jusqu’à son équilibre.
- **Auto-sélection contextuelle de la pièce (`RoomExplorer.tsx`) :** ouverture automatique sur votre pièce la plus utilisée à l’heure actuelle.
- **Suivi visuel du calibrage (`InboxDrawer.tsx` & `App.tsx`) :** pastille discrète *Apprentissage · JX/30* / *Équilibré* à côté de *Commandes rapides*, et jauge détaillée dans **Paramètres & Inbox**.

## 1.12.0
- **Explorateur de pièces style Apple Home (`RoomExplorer.tsx`) :**
  - Remplace les grandes cartes de pièces empilées par une barre horizontale de **pastilles de pièces** (défilement fluide `.no-scrollbar`, icône intelligente par pièce, température à 1 décimale et pastille ambre du nombre de lumières allumées).
  - Un appui sur une pièce filtre directement la **grille d’appareils** en dessous (zéro modale obligatoire), avec un bandeau résumé affichant température, humidité, ouvertures actives, bouton rapide **Lumières (X/Y)** et accès **Détails**.
  - Les équipements sans pièce attribuée sont regroupés proprement dans la pastille **Autres**.
- **Regroupement complet des options ConnectLife & électroménager connecté (`appliances.ts`, `ApplianceCard.tsx`, `ApplianceOptionsModal.tsx`) :**
  - Toutes les sous-entités d’un appareil groupé (prélavage, vapeur, essorage, départ différé, boutons, interrupteurs, sélecteurs et réglages numériques) sont automatiquement masquées des grilles principales et des pièces pour éliminer le désordre.
  - Ajout d’un bouton **Options (N)** sur `ApplianceCard` ouvrant une modale dédiée qui regroupe proprement le programme principal, les listes déroulantes (`select.select_option`), interrupteurs (`toggle`), réglages numériques `− / +` (`number.set_value`) et boutons (`button.press`).
  - Backend Go (`client.go`) : transfert sécurisé des attributs `min`, `max` et `step` pour les réglages numériques d’options.

## 1.11.0
- **Support ConnectLife & Électroménager connecté (`ApplianceCard.tsx` & `appliances.ts`) :**
  - Détection automatique de **ConnectLife** (Hisense, Gorenje, Asko) ainsi que **Home Connect** (Bosch/Siemens/Neff), **LG ThinQ**, **Miele**, **SmartThings**, **Whirlpool** et **Haier hOn**.
  - Regroupement automatique par `device_id` en une seule carte unifiée : état du cycle (pulsation cyan en cours), **temps restant**, **puissance (W)**, **température (1 décimale)**, **porte ouverte**, **sélecteur de programme** (`select.select_option`) et bouton **Start / Power**.
  - Backend Go : transfert sécurisé de l’attribut `options` pour les listes de programmes.
  - Mode Démo enrichi avec un **Lave-linge ConnectLife** en cours (*38 min*, sélecteur de programmes).

## 1.10.2
- **Refonte visuelle de l’icône & bandeau Garage (`GarageDoorIcon.tsx`) :**
  - Icône `24×24` au trait parfaitement alignée sur le style `lucide-react` (`preserveAspectRatio="xMidYMid meet"`, zéro déformation).
  - Bandeau de porte sectionnelle reconstruit en **CSS + Framer Motion** (4 panneaux coulissants nets, petits hublots, LED de statut et icône voiture Lucide révélée à l’ouverture).

## 1.10.1
- **Apprentissage passif depuis les interrupteurs physiques :** `handleStateChangedEvent` enregistre désormais automatiquement dans SQLite les vrais changements d’état déclenchés hors Aura (NSPanel, interrupteurs muraux, assistants vocaux, automatisations) sur les domaines contrôlables (hors entités techniques/`unknown`/`unavailable`), avec anti-doublon de 5 secondes.

## 1.10.0
- **Porte de garage sectionnelle animée (`GarageDoorIcon.tsx`) :**
  - Visuel SVG dédié totalement distinct d’une porte classique : toit architectural, rails, **4 lames sectionnelles animées** qui coulissent verticalement à ressort, **silhouette de voiture avec phares** révélée à l’ouverture et **LED de statut** (émeraude fermée / ambre ouverte / cyan clignotant en mouvement).
  - Bandeau animé directement sur la carte `EntityControlCard` + icône sectionnelle compacte dans les boutons des cartes de pièces (`BentoRoomCard`).
- **Renommage intelligent automatique (`cleanDisplayName`) :** suppression automatique des suffixes techniques (`Trigger`, `Contact sec`, `Impulsion`, `Relais`, `Binary sensor`, `Switch`, `Button`, `Capteur`, doublons de mots) et reformulation naturelle française (ex. `Porte_garage_Trigger` → **`Porte de garage`**).

## 1.9.2
- **Priorité absolue au design choisi (`custom_type`) :** dans `EntityControlCard` et `BentoRoomCard`, le mode porte (`Ouvrir / Fermer`) est désormais strictement ignoré dès qu’une autre nature est choisie (ex. **Lampe**), affichant immédiatement l’icône, le halo et le contrôle correspondants.

## 1.9.1
- **Correctif relais muraux / NSPanel (`entityLinks.ts`) :** retrait de `relay`, `relais`, `contact`, `bouton`, `button` des règles de détection de porte — les relais d’éclairage (ex. NSPanel dans le couloir) ne sont plus jamais associés à tort à un capteur d’ouverture. `trigger`/`impulsion` ne déclenche un lien porte que dans un contexte *garage/portail*.
- **Respect de la nature choisie (`custom_type`) :** si une entité est classée manuellement en **Lampe** (ou autre que **Garage / Porte**), elle ne redevient jamais une porte.
- **Inspection rapide de l’`entity_id` (`EntityTypeModal.tsx`) :** cliquer sur l’icône **Formes** d’une carte affiche désormais son `entity_id` exact ainsi que tous les capteurs liés automatiquement.

## 1.9.0
- **Nouvelle introduction Aurore Boréale (`AuroraIntro.tsx`) :**
  - Remplace l’animation de fusée par une séquence épurée et cinématique d’**aurores boréales** 100 % procédurale (nette en Full HD / 4K Retina, 0 Mo d’image externe) : 5 rideaux de lumière polaire ondulants (émeraude, cyan, indigo, pointe ambre) en temps réel 60 FPS, ciel nordique étoilé, étoile filante, poussières lumineuses, silhouette montagneuse et apparition du prisme **AURA** (*« Bienvenue chez vous »*).
  - Jouée automatiquement au premier lancement (`intro_seen` en SQLite), bouton **Passer** et bouton **Revoir l’introduction Aurore** dans **Paramètres & Inbox**.

## 1.8.1
- **Correctif association Porte de garage / Prise (`entityLinks.ts`) :**
  - Les prises connectées (`prise`, `plug`, `socket`, `multiprise`, `outlet` sans mot-clé `trigger`/`contact`/`impulsion`/`relais`) ne sont plus jamais détectées à tort comme des portes de garage.
  - Les mots de pièces/génériques (`garage`, `porte`, `salon`, etc.) sont exclus de l’association par nom afin d’empêcher le capteur `0 W` d’une prise de remonter sur le contact sec.
  - Chaque capteur d’ouverture (`garage_door` prioritaire, `window` exclu) ne peut être lié qu’à **un seul** actionneur (priorité aux triggers/boutons/covers/serrures).
- **Déduplication des consoles (`EcosystemHub.tsx`) :** une console exposant plusieurs entités (ex. `media_player` + `remote` pour la même Xbox) n’affiche désormais qu’une seule carte.

## 1.8.0
- **Animation de décollage premier lancement (`RocketLaunchIntro.tsx`) :**
  - Séquence cinématique **Full HD 60 FPS** (`devicePixelRatio`) d’une fusée Aura détaillée qui fait décoller la capsule du dashboard dans la **Voie Lactée** (`public/milky-way-hd.jpg` embarqué en local, 100 % compatible CSP).
  - Champ de 260 étoiles scintillantes passant en traînées de vitesse (warp), particules plasma volumétriques (blanc / ambre / cyan) et fumée douce.
  - Jouée automatiquement **une seule fois** au premier lancement (`intro_seen` persisté en SQLite dans `/data/db/aura.db`), avec bouton **Passer** et bouton **Revoir l’animation de décollage** dans **Paramètres & Inbox**.

## 1.7.1
- **Correctif build TypeScript (`mockData.ts`) :** ajout de la propriété obligatoire `custom_type: ''` sur les deux entrées `preferences` du Mode Démo (résout l’erreur `TS2741` lors de `npm run build`).

## 1.7.0
- **Hub Énergie intelligent (`EnergyHubCard.tsx` & `energy.ts`) :**
  - Détection et mappage automatique **Linky / Enedis** (puissance `PAPP`/`SINSTS`, injection `SINSTI`, **tarif Tempo Bleu/Blanc/Rouge & HC/HP**), **Panneaux solaires / PV** (Enphase, SolarEdge, Fronius, Hoymiles/OpenDTU, Huawei, SMA, APsystems…) et **Batteries de stockage maison** (Powerwall, Victron, Luna2000, Zendure, EcoFlow, Marstek, Solix, IQ Battery…) sans jamais confondre avec les petites batteries de capteurs.
  - Normalisation automatique `W` / `kW` / `VA` / `Wh` / `kWh`, calcul en temps réel du **% d’autonomie** et de la **charge maison**.
  - Visuel complet avec nœuds animés (**Solaire**, **Batterie** avec jauge %, **Linky / Réseau** import ou injection, **Maison**) et courbe de puissance.
  - Mode Démo enrichi avec **Linky** (`130 VA`, `HP Bleu`), **Solaire** (`2.2 kW`, `12.4 kWh/jour`) et **Batterie Solaire** (`78 %`, charge `+890 W`).

## 1.6.0
- **Cartes dédiées Box Internet & Routeurs (`InternetBoxCard.tsx`) :**
  - Détection automatique des box françaises et routeurs : **Freebox**, **Orange Livebox**, **Sosh**, **Bouygues Bbox**, **SFR Box**, **Starlink**, **UniFi**, **Fritz!Box**, **ASUS**, **OpenWrt**, **pfSense / OPNsense**.
  - Regroupement automatique par box : état **En ligne / Hors ligne**, débits **Download (`↓`) / Upload (`↑`)** à 1 décimale, **ping (ms)** et bouton direct **Wi-Fi (Actif / Coupé)**.
  - Nouvelle nature manuelle **Box / Routeur** (`router`) dans le sélecteur de carte (validée côté Go et persistée en SQLite).
  - Mode Démo enrichi avec une **Freebox** (942.5 / 584.2 Mb/s, Wi-Fi actif, WAN en ligne).

## 1.5.0
- **Cartes dédiées Consoles & Gaming (`ConsoleCard.tsx`) :**
  - Détection automatique des consoles **Xbox**, **PlayStation / PSN** (PS3/PS4/PS5), **Nintendo Switch** et **Steam / Steam Deck** (dans le backend Go et côté frontend).
  - Cartes aux couleurs de chaque plateforme (halo émeraude Xbox, bleu PSN, rouge Nintendo, cyan Steam), affichage du **jeu en cours** (`app_name`, `media_title`, `game`, `source`), badge **puissance liée (W)** et commandes directes **Allumer / Éteindre** et **Lecture / Pause**.
  - Support du domaine **`remote`** (allowlist Go + découverte auto) et nouvelle nature manuelle **Console / Gaming** (`console`) dans le sélecteur de carte.
  - Onglet **Média & Gaming** et données de démonstration enrichies (Xbox Series X en jeu sur *Forza Horizon 5* + PS5 en veille).

## 1.4.0
- **Nature de carte personnalisable (`custom_type`) :** nouveau sélecteur visuel en 2 taps (icône formes sur chaque carte) permettant de transformer facilement n’importe quelle entité (ex. prise connectée → **Lampe**, **Machine**, **Garage / Porte**, **Chauffage**, **Ventilateur**, **TV / Média**, **Café / Cuisine**, **Recharge** ou **Prise**).
- **Adaptation complète :** icône, halo lumineux, pulsation de cycle actif, onglets (**Lumières**, **Climat & Volets**, **Média & Robots**), bouton maître des lumières d’une pièce et capsule des appareils actifs s’adaptent automatiquement tout en conservant le vrai domaine Home Assistant pour les commandes.
- **Persistance SQLite sécurisée :** migration automatique non destructive de `entity_preferences` (`custom_type`) et validation par allowlist côté Go.

## 1.3.0
- **Association automatique universelle Boutons ↔ Capteurs (`entityLinks.ts`) :**
  - Liaison intelligente en 3 niveaux (`device_id` exact Home Assistant → nom normalisé → même pièce + sémantique).
  - **Contact sec / Garage / Portail :** un `switch`/`button` associé à un `binary_sensor` (`garage_door`, `door`, `opening`) devient une vraie carte **Ouverte** (halo ambre + bouton *Fermer*) / **Fermée** (accent émeraude + bouton *Ouvrir*) avec retour visuel d’actionnement.
  - **Tous les autres capteurs :** badges automatiques sur les tuiles pour **puissance (W)** (ex. prise + conso), **température (°C à 1 décimale)**, **humidité (%)**, **batterie (%)** (alerte `< 20 %`), **cycle actif**, **mouvement** et **qualité de l’air / CO₂**.
- **Backend Go :** exposition sécurisée de `device_id` sur `HAEntity` pour des associations physiques exactes.

## 1.2.0
- **Barres sans débordement & mobile fluide :** ajout de `.no-scrollbar` sur la navigation, la barre d’actions/scènes, la météo/présence et les modules ; la recherche se replie en icône dans une barre unique compacte.
- **Filtrage intelligent des entités techniques :** quarantaine automatique côté Go et masquage côté UI des entités de configuration/diagnostic (`Child Lock`, `Frost Protection`, `Scale Protection`, `Bridge Restart`, `Identify`, `Loudness`, etc.) et des comptes techniques (`person.mqtt`).
- **Boutons plus gros & plus ergonomiques :** grille tactile **2 colonnes** (`min-h-[46px]`) directement sur les cartes de pièces, nettoyage des noms (`_`), nouvelles **Commandes rapides** auto-remplies dès le premier lancement sur l’écran d’accueil et cartes **Écosystème** compactes 2×2 sur mobile.
- **Icônes de pièces intelligentes :** détection automatique selon le nom (Garage, Buanderie, Salle à manger, Cuisine, Chambre, Salle de bain, Bureau, Jardin, Entrée).

## 1.1.2
- **Lien direct & bouton Copier dans Paramètres :** détection automatique du chemin exact du panneau Ingress (`GET http://supervisor/addons/self/info`) avec boutons **Copier** pour le chemin **HA Companion** et l’**URL complète** (tablette / Kiosk / favori).
- **Documentation démarrage :** ajout de la procédure complète pour ouvrir Aura Dashboard directement sur HA Companion et navigateur classique dans `README.md` et `DOCS.md`.

## 1.1.1
- **Formatage des températures :** tous les capteurs de température sont désormais arrondis à **1 chiffre après la virgule** (`formatTemperature`, ex. `21.46` → `21.5°C`), tout en gérant proprement les états non numériques (`unavailable`, etc.).

## 1.1.0
- **Refonte ergonomique & contrôles directs (sans ouvrir les pièces) :**
  - Nouvelle barre de navigation dynamique en onglets (**Aujourd’hui**, **Lumières**, **Climat & Volets**, **Boutons & Scènes**, **Média & Robots**, **Tout**) + recherche instantanée interactive.
  - Nouvelles cartes universelles `EntityControlCard` avec sliders de luminosité/volume/volets, boutons `− / +` thermostat, exécution 1 clic des scènes/scripts/boutons et épinglage direct en favoris.
  - Cartes de pièces (`BentoRoomCard`) directement interactives : pastilles de bascule pour chaque lampe/prise, mini-thermostat, mini-volet, lecture/pause média, serrure et slider de luminosité global intégré.
  - Barre horizontale **Actions & Scènes en 1 clic** et section **Autres appareils (hors pièce)** pour ne plus rien cacher.
  - Actions groupées **Tout allumer / Tout éteindre** dans l’onglet **Lumières**.

## 1.0.2
- **Correctif écran bloqué sur *Loading…* (Ingress) :** suppression de `ingress_entry: "/"` dans `config.yaml` et remplacement de `http.FileServer` par `http.ServeContent` direct dans `spaHandler` afin d’éliminer toute redirection `301` qui renvoyait l’iframe Ingress vers la racine `/` de Home Assistant.
- **Identité intemporelle :** suppression des références à l’année dans l’add-on, la documentation, la palette et la bannière GitHub.

## 1.0.1
- **Correctif démarrage SQLite :** création de `/data/db` avec droits `aura:aura` (`0700`) via `entrypoint.sh` puis drop immédiat des privilèges avec `su-exec` (résout `unable to open database file: out of memory (14)` sous Home Assistant Supervisor).
- **Correctif Ingress mobile / proxy :** prise en compte de `X-Forwarded-Host` uniquement depuis l’IP Supervisor de confiance (`172.30.32.2` / loopback) pour éviter les `403` sur Companion App, Nabu Casa et reverse proxy.
- **Écosystème communautaire adaptatif :** auto-détection de 38+ add-ons et intégrations (Alarmo, Frigate, Zigbee2MQTT, Z-Wave JS, ESPHome, Matter, AdGuard Home, Pi-hole, Tailscale, Music Assistant, Énergie/Solaire, Présence, Caméras, etc.) avec modale Alarmo dédiée, clavier PIN sécurisé et proxy caméra serveur.
- **Identité visuelle Home Assistant :** ajout des vrais PNG `icon.png` (512×512) et `logo.png` (1024×299) dans `aura_dashboard/`.

## 1.0.0
- Première version d’Aura Dashboard (Go + SQLite pur Go + React/TypeScript/Tailwind/Framer Motion/Zod, design épuré, Ingress Zero-Config).
