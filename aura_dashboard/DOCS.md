# Documentation — Aura Dashboard

Bienvenue dans **Aura Dashboard**, votre tableau de bord intelligent, auto-découvrant et sécurisé intégré directement dans **Home Assistant Ingress**.

## Utilisation

- Cliquez sur **Aura Dashboard** dans la barre latérale (activez *Afficher dans la barre latérale* dans l’onglet **Infos**).
- Aucun token Long-Lived n’est nécessaire : l’authentification passe intégralement par **Home Assistant Ingress**.
- Les préférences (favoris épinglés, entités masquées, thème, Inbox et historique d’usage) sont enregistrées localement dans `/data/aura.db`.

## Options disponibles

```yaml
demo_mode: false   # Active le jeu de données fictives françaises pour tester sans agir sur vos appareils
log_level: "info"  # Niveau de logs serveur : debug | info | warn | error
```

## Auto-découverte & Inbox

- Les nouvelles entités utiles détectées automatiquement apparaissent dans une capsule discrète en haut de l’écran et dans le tiroir **Paramètres & Inbox**.
- Les entités techniques ou de diagnostic (`linkquality`, `signal_strength`, `rssi`, `update`, catégories `diagnostic`/`config`) sont automatiquement isolées en quarantaine pour garder l’écran principal épuré.

## Apprentissage contextuel

- Cliquez sur une tuile pour l’utiliser : Aura mémorise localement l’heure et le jour afin de proposer dans **Accès rapide** les appareils les plus pertinents au moment où vous ouvrez le dashboard.
- Vous pouvez à tout moment **épingler** une tuile (ordre stable), la **masquer** ou **réinitialiser l’apprentissage** depuis le tiroir **Paramètres & Inbox**.

## Compilation locale (sans GHCR)

Cet add-on n’utilise aucune image pré-construite externe : Home Assistant le compile directement à partir du `Dockerfile` officiel présent dans le dépôt `https://github.com/lycosasupositwar/aura`.
