# Changelog

## 2.0.1

Mise à niveau complète sur le SDK Flutter `dataleon_flutter` 2.0.13 et sur la webview.

### Configuration et API
- `appVersion` par défaut : `2.0.1` (en-tête `X-App-Version`).
- Nouveau paramètre `customerAssetsBucket` (défaut `yap-assets-customer`) pour les ressources du workspace (polices, image d'activation caméra), lues via URL signée GET.
- `fetchChartConfig()` : `GET /individuals/<session>/config/chart` (en-têtes publics, sans authentification).
- Capture temps réel : ajout de `enabled_document_capture`, `request_id`, `account_id`, `workspace_id` et `mode` (envoyés seulement s'ils sont renseignés). Image envoyée en JSON + base64 (champ `image`), comme Flutter.
- `captureLoopPolicy` : ajout de `canSendNow`.

### Chargement
- Nouvel écran : petit loader pendant `/config/chart`, puis logo du workspace, barre de progression à la couleur principale et messages d'étape (contenu, requête, thème, prêt).
- Langue normalisée (codes ISO-639-3 acceptés), logo assaini (`https` uniquement, chemins relatifs résolus sur customer-assets).
- Polices personnalisées : graisses light / normal / bold (`DataleonCustom-Light`, `DataleonCustom`, `DataleonCustom-Bold`).

### Marque blanche
- `hideDataleonBranding` (advanced design, dashboard ou chart) masque les mentions Dataleon (chargement, accueil).

### Écrans
- Accueil : `intro_title`, `intro_preambule`, `intro_terms`, couleur uniforme pour les icônes et le lien.
- Type de document : `documentType_title` / `documentType_description`, icône personnalisée des documents, styles alignés.
- Pays : styles alignés.
- Permission caméra : état d'erreur (refus / erreur inconnue) avec « Réessayer », image d'activation personnalisée (`cameraActivationImageKey`) signée sur `customerAssetsBucket`, visuel de repli, couleur uniforme.
- Capture : erreurs de validation dans une feuille en bas d'écran (par-dessus la page, sans déplacer le contenu), délais alignés (1,5 s acceptation, 0,8 s confirmation), guides et en-tête alignés.
- Capture temps réel :
  - l'image suivante part dès la réponse précédente (`captureFrameIntervalMs` = 0 par défaut, comme la webview) ;
  - délai par étape (`captureTimeoutMs`) : **3 min** par défaut ;
  - délai écoulé ou trop de tentatives : message en haut, arrêt des appels `captures`, sans quitter le SDK (plus d'`onResult` en erreur) ; rouvrir la caméra repart à zéro ;
  - caméra relancée si une prise de vue ne répond pas (8 s) ; boucle d'envoi plus robuste (selfie qui s'arrêtait après quelques images).
- Confirmation :
  - messages alignés sur la webview (« Enregistrement en cours », « Sauvegarde des données en cours », libellé de chaque vérification), barre rouge en erreur ;
  - `save-document` aligné (step 1/2/3, face recto/verso/face, `save_only_response`) ;
  - documents custom (choisis à la première étape ou enchaînés) : recto/verso via `/verifications/other-documents` au lieu de `/save-document` (selfie inchangé), suffixe `-custom`, message traduit du premier check refusé (`otherDocumentChecks.*`), document enchaîné optionnel non bloquant, `personal-data-checking` retiré pour un document custom de première étape ;
  - vérifications et `save-document` sans coupure à 30 s (attente de la réponse serveur, garde-fou 5 min) ;
  - upload via `expo-file-system/legacy` (`uploadAsync`) sur Expo SDK 58.
- Transitions animées entre caméra et confirmation (recto → verso → selfie), mêmes durées que la webview.
- En-tête : plus de bouton de fermeture imposé par le SDK (l'application hôte ajoute le sien) ; taille du logo selon la configuration du workspace (`logoHeight`, largeur selon le ratio de l'image). La croix de la caméra est conservée.
- Accueil : espacement réduit au-dessus de « Préambule ». Page finale : en-tête aligné sur les autres pages.
- Documents chaînés :
  - l'upload passe uniquement par `/verifications/other-documents` ;
  - progression 8 / 60 / 92 / 100 % ;
  - lien « passer » pour les documents optionnels (`required: false`) ;
  - masquage des documents dont `conditionStatus` vaut `false`.
- Intro document chaîné : rendu des images Markdown, le retour quitte le flux chaîné.
- Fin de parcours : suppression de la redirection automatique (comme Flutter 2.0.6), barre de progression indéterminée, styles alignés.
- En-tête : bouton fermer (`onClose` ou `controller.cancel`), couleur client, libellés de progression traduits, logo masqué s'il ne charge pas.
- Pages erreur / déjà traité : styles alignés.

### Traductions
- Régénérées depuis Flutter (FR, EN, AR, ES, DE, IT, PT, NL) : `loadingScreen.*`, `cameraAccess.errors.*`, `common.progressLabel`, `common.stepLabel`, noms de documents ES…

### Dépendances
- `react-native-document-picker` (abandonné, renommé) remplacé par `@react-native-documents/picker` ^12.1.0 ; l'ancien paquet reste pris en charge s'il est seul installé.
- React Native minimum : **0.79** (exigé par le nouveau sélecteur de fichiers).
- `react-native-safe-area-context` ^5.11.1, `react-native-svg` ^15.16.2.
- Outils de dev : jest / babel-jest 30.5, Babel 7.29, React 19.3, React Native 0.89, Testing Library 14.
- `overrides` npm sur `glob` et `minimatch` (vulnérabilités de l'outillage de test).

### Exemples
- `example-bare` : React Native 0.78.2 → **0.89.0** (template Android mis à jour : Gradle 9.4.1, compile/target SDK 37, Kotlin 2.3, `loadReactNative`, edge-to-edge), React 19.3, ajout de `@react-native-documents/picker`.
- `example-expo` : Expo SDK 54 → **58** (React Native 0.88.2, React 19.3), dossier `android` régénéré (`expo prebuild`), ajout de `expo-font`, `react-native-svg`, `react-native-safe-area-context`.

### Différences assumées avec Flutter
- `apiBaseUrl` reste surchargeable (HTTPS uniquement ; `http` accepté seulement pour `localhost` / `127.0.0.1`, pour les tests locaux).
- Sur l'écran d'upload chaîné sans option, le retour quitte le flux au lieu de rouvrir un sélecteur vide.
