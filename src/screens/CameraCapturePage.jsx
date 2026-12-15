import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DataleonFlowStep } from '../flow/DataleonFlowStep';
import { t } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import {
  CaptureErrorCode,
  CaptureFrameAction,
  captureLoopSettingsFromConfig,
  classifyCaptureResponse,
  createCaptureLoopTracker,
} from '../core/captureLoopPolicy';
import {
  IconFace, IconClose, IconWarning,
  IconSun, IconEye, IconFileText, IconHand, IconGrid, IconCheck,
} from '../components/Icons';

// Image acceptée : contour vert pendant ce délai, puis confirmation.
const ACCEPT_GREEN_DELAY_MS = 1500;
const CONFIRM_SUCCESS_DELAY_MS = 800;
// Validations réussies : état vert visible avant l'étape suivante.
// Durées des transitions (webview : AnimatedContent 0.45 / 0.55 s).
const CONFIRM_ENTER_MS = 450;
const CONFIRM_EXIT_MS = 550;
const CONFIRM_SLIDE_PX = 120;
const CAMERA_FADE_MS = 350;
const CAMERA_READY_FALLBACK_MS = 1500;
const TAKE_PICTURE_TIMEOUT_MS = 8000;

/** Journal de diagnostic (dev uniquement), visible dans le terminal Metro. */
const devLog = (...args) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log('[Dataleon]', ...args);
};


// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------





// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getPhases(docType, customDoc, activation) {
  const selfie = activation.selfie === true;
  if (docType === 'passport') return selfie ? ['front', 'face'] : ['front'];
  if (customDoc) {
    const hasVerso = customDoc.verso === true;
    if (hasVerso) return selfie ? ['front', 'back', 'face'] : ['front', 'back'];
    return selfie ? ['front', 'face'] : ['front'];
  }
  return selfie ? ['front', 'back', 'face'] : ['front', 'back'];
}

function docNameForPhase(phase) {
  switch (phase) {
    case 'front':
      return 'recto';
    case 'back':
      return 'verso';
    case 'face':
      return 'face';
    default:
      return phase;
  }
}

// `validations` : noms des contrôles renvoyés par l'API (`validations[].name`)
// qui font échouer l'étape ; `errorMessages` : message dédié par contrôle, le
// `errorMessage` générique servant de repli. Même contrat que la webview.
/** Erreur dont le message, déjà traduit, peut être montré à l'utilisateur. */
class UserFacingError extends Error {}

/**
 * Message du premier check refusé (`validate === false`) de la réponse
 * other-documents, comme la webview : traduction connue
 * (`otherDocumentChecks.<name>`), sinon message de l'API (déjà localisé via
 * `language`), sinon message générique. null si tout est valide.
 */
export function otherDocumentsCheckMessage(response, lang) {
  let failed = null;
  for (const source of [response?.checks, response?.validations]) {
    if (!Array.isArray(source)) continue;
    failed = source.find((entry) => entry?.validate === false) ?? null;
    if (failed) break;
  }
  if (!failed) return null;
  const name = typeof failed.name === 'string' ? failed.name.trim() : '';
  const apiMessage = typeof failed.message === 'string' ? failed.message.trim() : '';
  const fallback = apiMessage || t(lang, 'otherDocumentChecks.default');
  return name ? t(lang, `otherDocumentChecks.${name}`, fallback) : fallback;
}

export function getValidationDefs(phase, hasBackPhase, lang) {
  const tr = (key) => t(lang, key);

  if (phase === 'back' || (phase === 'front' && !hasBackPhase)) {
    return [
      {
        path: '/individuals/<id>/verifications/personal-data-checking',
        label: tr('validations.personalData'),
        errorMessage: tr('validations.personalDataError'),
        validations: ['FullName', 'Country', 'ExpirationDate', 'Age18'],
        errorMessages: {
          FullName: tr('validations.personalDataErrors.fullName'),
          Country: tr('validations.personalDataErrors.countryMismatch'),
          ExpirationDate: tr('validations.personalDataErrors.expired'),
          Age18: tr('validations.personalDataErrors.age'),
        },
        step: 1,
        wait: true,
      },
      {
        path: '/individuals/<id>/verifications/blacklist-detection',
        label: tr('validations.blacklist'),
        errorMessage: tr('validations.blacklistError'),
        validations: ['Blacklist'],
        step: 1,
        wait: false,
      },
    ];
  }
  if (phase === 'face') {
    return [
      {
        path: '/individuals/<id>/verifications/similarity-document',
        label: tr('validations.faceSimilarity'),
        errorMessage: tr('validations.faceSimilarityError'),
        validations: ['FaceSimilarity'],
        step: 3,
        wait: true,
      },
      {
        path: '/individuals/<id>/verifications/facial-classification',
        label: tr('validations.facialClassification'),
        errorMessage: tr('validations.facialClassificationError'),
        validations: ['Gender'],
        step: 3,
        wait: false,
      },
    ];
  }
  return [];
}

function hasFailureFlag(r) {
  return r.success === false || r.status === false || r.error != null;
}

/**
 * Échec d'une validation de confirmation, ou `null` si elle passe.
 *
 * Deux sources d'échec :
 *  1. un indicateur global (`success`/`status` à `false`, `error` présent),
 *     sur la réponse ou sur `data` ;
 *  2. un contrôle de `validations[]` attendu par la définition (`def.validations`)
 *     et renvoyé avec `validate === false` — c'est ainsi que l'API signale un nom
 *     qui ne correspond pas, une pièce expirée, un mineur ou un visage différent.
 *     Sans ce second bloc, ces refus n'étaient visibles qu'au back-office.
 *
 * @returns {{ name: string|null, message: string } | null}
 */
export function getValidationFailure(r, def) {
  if (!r || typeof r !== 'object') return null;
  const d = r.data && typeof r.data === 'object' ? r.data : null;

  if (hasFailureFlag(r) || (d && hasFailureFlag(d))) {
    return { name: null, message: def.errorMessage };
  }

  const expected = Array.isArray(def.validations) ? def.validations : [];
  if (expected.length === 0) return null;

  for (const source of [r.validations, d?.validations]) {
    if (!Array.isArray(source)) continue;
    const failed = source.find(
      (v) => v && expected.includes(v.name) && v.validate === false,
    );
    if (failed) {
      return {
        name: failed.name,
        message: def.errorMessages?.[failed.name] || def.errorMessage,
      };
    }
  }
  return null;
}

/** `isCardDocument` du document personnalisé (booléen, 1, 'true', 'yes', 'on'). */
export function isCardDocument(customDoc) {
  const raw = customDoc?.isCardDocument;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw === 1;
  if (typeof raw === 'string') return ['true', '1', 'yes', 'on'].includes(raw.trim().toLowerCase());
  return false;
}

/**
 * Nom du document affiché pendant la capture : libellé de l'option chaînée,
 * traduction `documentListType.<labelKey|key>`, puis displayNameFR / EN, name
 * et key (de properties_validators en priorité), sinon le nom standard.
 */
export function captureDocName(ctrl, tr, lang) {
  const docType = ctrl.documentType ?? 'id';
  const custom = ctrl.selectedCustomDocument;
  const chainedOptionLabel = ctrl.selectedChainedDocumentOption?.label;
  if (typeof chainedOptionLabel === 'string' && chainedOptionLabel.trim()) {
    return chainedOptionLabel.trim();
  }

  if (custom) {
    const customDocKey = (typeof custom.key === 'string' && custom.key) || docType;
    const translationKey = `documentListType.${custom.labelKey || customDocKey}`;
    const translated = tr(translationKey);
    if (translated !== translationKey) return translated;

    const validators = ctrl.requestConfig?.properties_validators;
    const meta = Array.isArray(validators)
      ? validators.find((item) => item && typeof item === 'object' && item.key === customDocKey)
      : undefined;
    const source = meta ?? custom;
    const pick = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

    if (lang === 'fr' && pick(source.displayNameFR)) return pick(source.displayNameFR);
    if (lang === 'en' && pick(source.displayNameEN)) return pick(source.displayNameEN);
    if (pick(source.name)) return pick(source.name);
    if (typeof source.key === 'string' && source.key) return source.key;
    return customDocKey;
  }

  const fallback = t(lang, `documentTypeStep.documents.${docType}`, docType);
  return t(lang, `cameraCapture.docName_${docType}`, fallback);
}

/**
 * Feuille d'erreur blanche qui monte du bas et recouvre l'écran, comme la
 * webview : icône dans un rond rouge pâle, texte sombre, bouton aux couleurs
 * du workspace.
 */
const ErrorSheet = ({ message, buttonLabel, onPress, btnColor, btnTextColor, ff, bottomInset, testID }) => {
  const offset = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    offset.setValue(1);
    Animated.timing(offset, {
      toValue: 0,
      duration: 350,
      easing: Easing?.out ? Easing.out(Easing.cubic) : undefined,
      useNativeDriver: true,
    }).start();
  }, [message, offset]);
  const translateY = offset.interpolate({ inputRange: [0, 1], outputRange: [0, 400] });

  return (
    <View style={styles.captureErrorBackdrop}>
      <Animated.View
        style={[
          styles.captureErrorSheet,
          { paddingBottom: 32 + bottomInset, transform: [{ translateY }] },
        ]}
      >
        <View style={styles.sheetHandle} />
        <View style={styles.captureErrorIconWrap}>
          <IconWarning size={24} color="#EF4444" />
        </View>
        <Text style={[styles.captureErrorText, ff]}>{message}</Text>
        <TouchableOpacity
          style={[styles.sheetButton, { backgroundColor: btnColor }]}
          onPress={onPress}
          activeOpacity={0.8}
          testID={testID}
        >
          <Text style={[styles.sheetButtonText, { color: btnTextColor }, ff]}>{buttonLabel}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

function parseRequestApiForm(ctrl) {
  const raw = ctrl.requestResult.requestAPI;
  if (typeof raw !== 'string' || raw.length === 0) return {};
  try {
    const d = JSON.parse(raw);
    return d?.form && typeof d.form === 'object' ? d.form : {};
  } catch {
    return {};
  }
}

// Rich text parser for API messages containing <k>…</k>
function renderApiMessage(msg, ff) {
  const parts = [];
  const regex = /<k>(.*?)<\/k>/g;
  let lastEnd = 0;
  let match;
  let idx = 0;
  while ((match = regex.exec(msg)) !== null) {
    if (match.index > lastEnd) {
      parts.push(
        <Text key={idx++} style={[{ color: 'rgba(255,255,255,0.8)' }, ff]}>
          {msg.substring(lastEnd, match.index)}
        </Text>,
      );
    }
    parts.push(
      <Text key={idx++} style={[{ color: '#4ADE80', fontWeight: '600' }, ff]}>
        {match[1]}
      </Text>,
    );
    lastEnd = match.index + match[0].length;
  }
  if (lastEnd < msg.length) {
    parts.push(
      <Text key={idx++} style={[{ color: 'rgba(255,255,255,0.8)' }, ff]}>
        {msg.substring(lastEnd)}
      </Text>,
    );
  }
  return <Text style={[styles.apiMessageText, ff]}>{parts}</Text>;
}

// ---------------------------------------------------------------------------
// Animated dots component for progress messages
// ---------------------------------------------------------------------------

const AnimatedDots = ({ ff }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setCount((c) => (c + 1) % 4);
    }, 400);
    return () => clearInterval(id);
  }, []);

  return (
    <Text style={[{ color: '#FFF', fontSize: 14, fontWeight: '600', width: 20 }, ff]}>
      {'.'.repeat(count || 1)}
    </Text>
  );
};

function newCaptureSessionId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const CameraCapturePage = ({ controller, CameraComponent }) => {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [greenOk, setGreenOk] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(false);
  const [capturedUri, setCapturedUri] = useState(null);
  const [cameraReady, setCameraReady] = useState(false);
  // Incrémenté seulement pour relancer une caméra bloquée (prise de vue sans
  // réponse) : nouvelle instance native, onCameraReady se redéclenche.
  const [cameraKey, setCameraKey] = useState(0);
  // Vrai dès qu'une caméra a été prête une fois (filet de sécurité ci-dessous
  // réservé aux remontages).
  const cameraWasReadyRef = useRef(false);
  useEffect(() => { if (cameraReady) cameraWasReadyRef.current = true; }, [cameraReady]);
  // La caméra est démontée pendant la confirmation puis remontée (nouvelle
  // instance) à l'étape suivante ou après « Reprendre ». Elle doit redevenir
  // prête (onCameraReady) avant toute prise de vue : sinon takePictureAsync sur
  // une caméra pas encore initialisée reste bloqué, la boucle n'envoie plus rien
  // et l'écran reste sur « Analyse en cours ».
  // La caméra est démontée pendant la confirmation : à son retour elle doit
  // de nouveau signaler qu'elle est prête. (Pas de remontage forcé : une
  // seconde instance juste après la première bloquait les prises de vue.)
  useEffect(() => {
    if (pendingConfirm) setCameraReady(false);
  }, [pendingConfirm]);
  useEffect(() => {
    setCameraReady(false);
  }, [phaseIndex]);

  // Filet de sécurité : certains appareils Android ne renvoient pas
  // onCameraReady au remontage de la caméra ; sans lui la boucle n'enverrait
  // jamais d'image. Après 1,5 s on considère la caméra prête (la prise de vue
  // reste protégée par son délai de 10 s).
  useEffect(() => {
    // Uniquement aux remontages (retour de confirmation, « Reprendre ») : au
    // premier affichage onCameraReady arrive normalement.
    if (pendingConfirm || cameraReady || !cameraWasReadyRef.current) return undefined;
    const t = setTimeout(() => {
      if (cameraRef.current) setCameraReady(true);
    }, CAMERA_READY_FALLBACK_MS);
    return () => clearTimeout(t);
  }, [pendingConfirm, cameraReady, cameraKey]);

  // ---- Transitions entre étapes (mêmes valeurs que la webview) ----
  // Confirmation : entre depuis le haut (120 px, 0,45 s, ease-out) ; sort
  // vers le bas en rétrécissant (0,55 s, ease-in) avant l'étape suivante ou
  // la reprise. Caméra : fondu depuis le noir à chaque étape.
  const confirmEnter = useRef(new Animated.Value(0)).current;
  const confirmExit = useRef(new Animated.Value(0)).current;
  const cameraFade = useRef(new Animated.Value(1)).current;
  const confirmClosingRef = useRef(false);

  useEffect(() => {
    if (!pendingConfirm) return;
    confirmClosingRef.current = false;
    confirmExit.setValue(0);
    confirmEnter.setValue(0);
    Animated.timing(confirmEnter, {
      toValue: 1,
      duration: CONFIRM_ENTER_MS,
      easing: Easing?.out ? Easing.out(Easing.cubic) : undefined,
      useNativeDriver: true,
    }).start();
  }, [pendingConfirm, confirmEnter, confirmExit]);

  useEffect(() => {
    if (pendingConfirm) return;
    cameraFade.setValue(1);
    Animated.timing(cameraFade, {
      toValue: 0,
      duration: CAMERA_FADE_MS,
      easing: Easing?.out ? Easing.out(Easing.cubic) : undefined,
      useNativeDriver: true,
    }).start();
  }, [pendingConfirm, phaseIndex, cameraFade]);

  const playConfirmExit = useCallback(() => new Promise((resolve) => {
    confirmClosingRef.current = true;
    Animated.timing(confirmExit, {
      toValue: 1,
      duration: CONFIRM_EXIT_MS,
      easing: Easing?.in ? Easing.in(Easing.cubic) : undefined,
      useNativeDriver: true,
    }).start(() => resolve());
  }), [confirmExit]);

  const [apiStatus, setApiStatus] = useState(null);
  const [apiMessage, setApiMessage] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState(null);
  const [confirmPercent, setConfirmPercent] = useState(null);
  const [confirmStatus, setConfirmStatus] = useState(null);
  const [confirmError, setConfirmError] = useState(null);
  // Mesures de la page de confirmation : la feuille d'erreur doit monter
  // jusqu'au-dessus du libellé + barre de progression pour les recouvrir.

  // Capture arrêtée sans succès (limite atteinte, étape fermée par le serveur,
  // erreurs répétées) : message affiché avec « Réessayer ».
  const [captureError, setCaptureError] = useState(null);
  // Capture arrêtée (délai écoulé, trop de tentatives) : message en haut,
  // plus aucun appel captures. Quitter la caméra puis la rouvrir repart à zéro.
  const [captureStopped, setCaptureStopped] = useState(false);

  const loopRef = useRef(true);
  const sendingRef = useRef(false);
  // Incrémenté à chaque arrêt : une réponse arrivée après un arrêt (délai
  // écoulé, erreur) appartient à l'essai précédent et est ignorée.
  const loopGenRef = useRef(0);
  // Renouvelé quand l'utilisateur relance une capture arrêtée : le serveur
  // plafonne les images par session et par étape.
  const sessionId = useRef(newCaptureSessionId());
  const cameraRef = useRef(null);

  const ctrl = controller;
  // Cadence et limites de la boucle (DataleonConfig.captureFrameIntervalMs,
  // captureMaxAttempts, captureTimeoutMs).
  const trackerRef = useRef(null);
  if (trackerRef.current === null) {
    trackerRef.current = createCaptureLoopTracker(captureLoopSettingsFromConfig(ctrl.config));
  }
  const insets = useSafeAreaInsets();
  const dash = ctrl.dashboardConfiguration;
  const lang = ctrl.languageCode;
  const tr = useCallback(
    (key, params) => t(lang, key, undefined, params),
    [lang],
  );

  const activation = dash.kycDocumentTypeActivation ?? {};
  const phases = getPhases(ctrl.documentType, ctrl.selectedCustomDocument, activation);
  const phase = phases[phaseIndex];
  const isFace = phase === 'face';
  const isLastPhase = phaseIndex >= phases.length - 1;

  const btnColor = parseColor(dash.buttonColor, '#111827');
  const btnTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const ff = ctrl.customFontFamily ? { fontFamily: ctrl.customFontFamily } : null;

  const docName = captureDocName(ctrl, tr, lang);
  const cardDocument = isCardDocument(ctrl.selectedCustomDocument);
  // Détection de carte côté serveur : documents personnalisés marqués
  // `isCardDocument` uniquement.
  const enabledDocumentCapture = ctrl.selectedCustomDocument != null && cardDocument;

  const phaseLabel = (() => {
    switch (phase) {
      case 'front':
        return ctrl.documentType === 'passport'
          ? tr('cameraCapture.passportLabel')
          : tr('cameraCapture.frontLabel', { document: docName });
      case 'back':
        return tr('cameraCapture.backLabel', { document: docName });
      case 'face':
        return tr('cameraCapture.selfieLabel');
      default:
        return 'Capture';
    }
  })();

  const { width: screenW, height: screenH } = Dimensions.get('screen');

  // Guide : capsule pour le selfie, rectangle arrondi pour le document.
  let guideW;
  let guideH;
  let guideY;
  if (isFace) {
    const isLandscape = screenW > screenH;
    guideW = isLandscape ? screenH * 0.48 : screenW * 0.65;
    guideH = isLandscape ? screenH * 0.65 : screenH * 0.52;
    guideY = (screenH - guideH) / 2 + screenH * 0.04;
  } else {
    guideW = screenW * 0.85;
    guideH = screenH * 0.28;
    guideY = (screenH - guideH) / 2;
  }
  const guideX = (screenW - guideW) / 2;
  const guideBorderRadius = isFace ? Math.min(guideW, guideH) / 2 : 16;
  const headerTop = insets.top + 8;
  const titleTop = insets.top + 50;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      loopRef.current = false;
    };
  }, []);

  // ---- capture loop ----

  /**
   * Arrêt de la capture, comme la webview : on ne quitte jamais le SDK (pas
   * d'onResult) et on ne relance pas la caméra.
   *  - délai écoulé / trop de tentatives : message en haut (comme les conseils
   *    de cadrage) et plus aucun appel captures. Fermer la caméra puis la
   *    rouvrir repart à zéro ;
   *  - erreur API / réseau : feuille d'erreur + « Réessayer ».
   */
  const failCapture = useCallback((code, apiMessageText) => {
    loopRef.current = false;
    loopGenRef.current += 1;
    let message = null;
    if (code === CaptureErrorCode.timeout) {
      // Message propre à l'étape (recto, verso, passeport, selfie).
      let step = 'Front';
      if (phase === 'back') step = 'Back';
      else if (phase === 'face') step = 'Face';
      else if (ctrl.documentType === 'passport') step = 'Passport';
      message = tr(`cameraCapture.captureTimeout${step}`);
    } else if (code === CaptureErrorCode.tooManyAttempts || code === CaptureErrorCode.maxAttempts) {
      message = apiMessageText || tr('cameraCapture.captureFailed');
    }
    if (message) {
      setCaptureStopped(true);
      setApiStatus('ko');
      setApiMessage(message);
      return;
    }
    setCaptureError(tr('cameraCapture.captureFailed'));
    setApiStatus(null);
  }, [ctrl, tr, phase]);
  const failCaptureRef = useRef(failCapture);
  failCaptureRef.current = failCapture;

  const captureAndSend = useCallback(async () => {
    if (sendingRef.current || !loopRef.current || pendingConfirm || greenOk || captureError || captureStopped) return;
    if (!cameraRef.current || !cameraReady) return;
    const tracker = trackerRef.current;
    if (tracker.delayBeforeNextSend() > 0) return;
    const limit = tracker.limitReached();
    if (limit) {
      failCapture(limit);
      return;
    }

    const cam = cameraRef.current;
    // Silencieux d'abord : image du flux vidéo (VisionCamera). Sinon photo sans
    // son d'obturateur (expo-camera : takePictureAsync({ shutterSound: false })).
    const takeFn = cam.takeSnapshot
      ? () => cam.takeSnapshot({ quality: 85 })
      : (cam.takePictureAsync ?? cam.takePhoto)
        ? () => (cam.takePictureAsync ?? cam.takePhoto).call(cam, {
          quality: 0.9,
          base64: true,
          skipProcessing: false,
          shutterSound: false,
        })
        : null;
    if (!takeFn) { devLog(`frame ${phase}: camera has no take method`); return; }

    sendingRef.current = true;
    tracker.recordSend();
    const generation = loopGenRef.current;
    const stale = () => !loopRef.current || generation !== loopGenRef.current;
    try {
      // Garde-fou : une prise de vue qui ne répond pas (caméra pas
      // initialisée) bloque aussi toutes les suivantes sur Android. Au-delà de
      // TAKE_PICTURE_TIMEOUT_MS on relance la caméra (nouvelle instance) au
      // lieu d'empiler des prises de vue qui n'aboutiront jamais.
      const TIMED_OUT = Symbol('timeout');
      const photo = await Promise.race([
        takeFn(),
        new Promise((resolve) => setTimeout(() => resolve(TIMED_OUT), TAKE_PICTURE_TIMEOUT_MS)),
      ]);
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.log(`[Dataleon] frame ${phase}: ${photo === TIMED_OUT ? 'take timeout' : photo?.uri ? 'taken' : 'empty'}`);
      }
      if (photo === TIMED_OUT) {
        if (!stale()) {
          console.warn('[Dataleon] takePicture timed out, restarting camera');
          setCameraReady(false);
          setCameraKey((k) => k + 1);
        }
        return;
      }
      if (!photo || !photo.uri) return;

      // Use actual photo dimensions — expo-camera returns them in width/height
      let pw = photo.width || photo.pictureSize?.width || 0;
      let ph = photo.height || photo.pictureSize?.height || 0;

      // If we couldn't get photo dimensions, skip this frame
      if (!pw || !ph) { devLog(`frame ${phase}: photo without dimensions, skipped`); return; }

      // On Android the camera sensor captures in landscape, but the preview
      // is rotated to portrait. If the photo is landscape (w > h) while the
      // screen is portrait (w < h), swap the photo dimensions so the overlay
      // mapping matches what the user sees on screen.
      const screenIsPortrait = screenW < screenH;
      const photoIsLandscape = pw > ph;
      if (screenIsPortrait && photoIsLandscape) {
        const tmp = pw;
        pw = ph;
        ph = tmp;
      }

      // The camera preview uses "cover" mode (fills the screen, crops excess).
      // We must map the on-screen guide rect to the actual photo coordinates,
      // accounting for the crop offset.
      const screenAspect = screenW / screenH;
      const photoAspect = pw / ph;

      let visibleW, visibleH, cropX, cropY;
      if (photoAspect > screenAspect) {
        // Photo is wider than screen → horizontal crop
        visibleW = ph * screenAspect;
        visibleH = ph;
        cropX = (pw - visibleW) / 2;
        cropY = 0;
      } else {
        // Photo is taller than screen → vertical crop
        visibleW = pw;
        visibleH = pw / screenAspect;
        cropX = 0;
        cropY = (ph - visibleH) / 2;
      }

      // Map screen-space guide rect to photo-space
      const overlayW = Math.round((guideW / screenW) * visibleW);
      const overlayH = Math.round((guideH / screenH) * visibleH);
      const overlayX = Math.round(cropX + (guideX / screenW) * visibleW);
      const overlayY = Math.round(cropY + (guideY / screenH) * visibleH);

      const payload = {
        // Comme Flutter : image en base64 dans le corps JSON (champ `image`).
        image: photo.base64,
        step: phase,
        document_type: ctrl.documentType ?? 'id',
        document_country: (ctrl.documentCountry ?? '').toUpperCase(),
        enabled_document_capture: enabledDocumentCapture,
        language: ctrl.languageCode,
        session_id: sessionId.current,
        screen_w: Math.round(pw),
        screen_h: Math.round(ph),
        overlay_x: overlayX,
        overlay_y: overlayY,
        overlay_w: overlayW,
        overlay_h: overlayH,
        // request_id / account_id / workspace_id / mode : centralisés dans le
        // contrôleur, ajoutés à chaque capture (recto, verso, selfie).
        ...(ctrl.captureRequestFields ?? {}),
      };

      devLog(`frame ${phase}: sending to captures`);
      const data = await ctrl.apiService.sendCaptureFrame(payload);
      devLog(`frame ${phase}: response`, data?.status);
      if (stale()) return;
      const outcome = classifyCaptureResponse(data);
      const stop = tracker.recordOutcome(outcome);

      if (outcome.action === CaptureFrameAction.accept) {
        loopRef.current = false;
        setApiStatus('ok');
        setApiMessage(outcome.message);
        setGreenOk(true);
        setCapturedUri(photo.uri ?? null);

        setTimeout(() => {
          setGreenOk(false);
          setPendingConfirm(true);
        }, ACCEPT_GREEN_DELAY_MS);
        return;
      }
      if (stop) {
        failCapture(stop, outcome.message);
        return;
      }
      // Statut vide ou inconnu : lu comme `pending`. Sans message, le conseil
      // déjà affiché reste.
      setApiStatus(outcome.status);
      if (outcome.message) setApiMessage(outcome.message);
    } catch {
      if (stale()) return;
      const stop = tracker.recordNetworkError();
      if (stop) {
        failCapture(stop);
      } else {
        setApiStatus('ko');
        setApiMessage(tr('cameraCapture.networkError'));
      }
    } finally {
      sendingRef.current = false;
    }
  }, [phase, isFace, pendingConfirm, greenOk, captureError, captureStopped, ctrl, tr, screenW, screenH,
    cameraReady, failCapture, guideW, guideH, guideX, guideY, enabledDocumentCapture]);

  // Toujours la dernière version (état courant) pour la boucle ci-dessous.
  const captureAndSendRef = useRef(captureAndSend);
  captureAndSendRef.current = captureAndSend;
  const cameraReadyRef = useRef(cameraReady);
  cameraReadyRef.current = cameraReady;

  // Boucle d'envoi : une image à la fois, la suivante dès la réponse. Elle ne
  // dépend que des états qui l'arrêtent (confirmation, erreur, arrêt) : les
  // autres rendus (message, mise en page…) ne la recréent plus, et une
  // exception ne peut plus l'interrompre.
  useEffect(() => {
    if (pendingConfirm || greenOk || captureError || captureStopped) return undefined;
    loopRef.current = true;
    let cancelled = false;
    let timer = null;
    let lastSendAt = Date.now();
    let lastWatchdogAt = 0;

    const tick = async () => {
      if (cancelled) return;
      const ready = cameraReadyRef.current && !!cameraRef.current;
      if (loopRef.current && !sendingRef.current && ready) {
        lastSendAt = Date.now();
        try {
          await captureAndSendRef.current();
        } catch (e) {
          devLog('capture loop error:', e?.message ?? e);
        }
      } else if (Date.now() - lastSendAt > 5000 && Date.now() - lastWatchdogAt > 5000) {
        // Diagnostic : rien n'est parti depuis 5 s, on dit pourquoi.
        lastWatchdogAt = Date.now();
        devLog(`waiting: loop=${loopRef.current} sending=${sendingRef.current} `
          + `cameraReady=${cameraReadyRef.current} cameraRef=${!!cameraRef.current}`);
      }
      if (cancelled) return;
      const wait = trackerRef.current.delayBeforeNextSend();
      const idle = !loopRef.current || sendingRef.current || !cameraReadyRef.current;
      timer = setTimeout(tick, wait > 0 ? wait : (idle ? 100 : 0));
    };
    timer = setTimeout(tick, 200);

    return () => {
      cancelled = true;
      loopRef.current = false;
      clearTimeout(timer);
    };
  }, [pendingConfirm, greenOk, phaseIndex, captureError, captureStopped]);

  // Nouvelle étape (recto → verso → selfie) : compteurs remis à zéro. Déclaré
  // AVANT l'effet du délai, pour que le décompte de l'étape reparte de zéro.
  useEffect(() => {
    trackerRef.current.reset();
  }, [phaseIndex]);

  // Délai de l'étape caméra (captureTimeoutMs, 3 min par défaut) : décompte
  // lancé quand la caméra est prête, suspendu hors capture (validation,
  // confirmation, erreur). Il repart de zéro à chaque étape, « Réessayer » et
  // « Reprendre » (reset du tracker). À échéance : plus aucun envoi.
  useEffect(() => {
    if (!cameraReady || pendingConfirm || greenOk || captureError || captureStopped) return undefined;
    const tracker = trackerRef.current;
    tracker.start();
    const timer = setTimeout(() => {
      if (loopRef.current) failCaptureRef.current(CaptureErrorCode.timeout);
    }, tracker.remainingMs());
    return () => clearTimeout(timer);
  }, [cameraReady, pendingConfirm, greenOk, captureError, captureStopped, phaseIndex]);

  const handleCaptureRetry = useCallback(() => {
    // Nouvelle session : le serveur a pu fermer l'étape de l'ancienne.
    sessionId.current = newCaptureSessionId();
    trackerRef.current.reset();
    setCaptureError(null);
    setApiStatus(null);
    setApiMessage(null);
    ctrl.resumeAfterCaptureError?.();
  }, [ctrl]);

  // ---- ordered docs helper ----
  const orderedDocs = useCallback(() => {
    const docs = [];
    for (const p of ['front', 'back', 'face']) {
      const f = ctrl.uploadedFiles.get(p);
      if (!f) continue;
      docs.push({ url: f.url ?? '', name: docNameForPhase(p), key: f.key ?? '' });
    }
    return docs;
  }, [ctrl.uploadedFiles]);

  // ---- build payload helpers ----
  const buildBasePayload = useCallback(
    (step, phaseVal, filename) => {
      const request = ctrl.requestResult;
      const p = {
        disable_auto_save_doc: 'true',
        step: `step-${step}`,
        page_face: phaseVal,
        document_face: phaseVal,
        filename,
        form_document_type: ctrl.documentType ?? '',
        form_document_country: ctrl.documentCountry ?? '',
        session_id: sessionId.current,
        enable_card_detect: String(cardDocument),
        request_type: 'webview',
      };
      const requestId = request.id;
      if (requestId != null) {
        p.task_id = `${requestId}`;
        p.request_follow_id = `${requestId}`;
      }
      const form = parseRequestApiForm(ctrl);
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'callback_url') {
          p.callback_url_rt = v;
        } else {
          p[k] = v;
        }
      });
      delete p.callback_url;
      return p;
    },
    [ctrl, cardDocument],
  );

  const buildValidationPayload = useCallback(
    (step, phaseVal) => {
      const p = buildBasePayload(step, phaseVal, '');
      p.save_only_response = 'true';
      const docs = orderedDocs();
      p.url = docs.map((d) => d.url);
      p.names = docs.map((d) => d.name);
      p.keyname = docs.map((d) => d.key);
      return p;
    },
    [buildBasePayload, orderedDocs],
  );

  const requestHeaders = useCallback(() => {
    const h = { 'X-Session-ID': sessionId.current };
    if (ctrl.selectedCustomDocument) h['X-Custom-Document'] = 'true';
    return h;
  }, [ctrl.selectedCustomDocument]);

  // ---- save document ----
  const saveDocument = useCallback(
    async (phaseVal, fileUrl, filename) => {
      // Aligné sur la webview : recto → step-1 / « recto », verso → step-2 /
      // « verso », selfie → step-3 / « face », et save_only_response.
      const SAVE_STEP = { front: 1, back: 2, face: 3 };
      const SAVE_FACE = { front: 'recto', back: 'verso', face: 'face' };
      const payload = buildBasePayload(
        SAVE_STEP[phaseVal] ?? 1,
        SAVE_FACE[phaseVal] ?? phaseVal,
        filename,
      );
      payload.url = `${fileUrl}?filename=${filename}`;
      payload.save_only_response = 'true';

      // Comme la webview : le recto/verso d'un document custom (choisi à la
      // première étape ou enchaîné) passe par /other-documents au lieu de
      // /save-document. Le selfie reste sur /save-document.
      const customDoc = ctrl.selectedCustomDocument;
      if (customDoc && phaseVal !== 'face') {
        const resp = await ctrl.apiService.applyRequestService({
          path: `/individuals/${ctrl.config.sessionId}/verifications/other-documents`,
          data: { ...payload, language: lang },
          headers: requestHeaders(),
        });
        // Un document enchaîné explicitement optionnel ne bloque pas le
        // parcours ; sinon le premier check invalide est montré à l'utilisateur.
        const activeDoc = ctrl.activeChainedDocument ?? customDoc;
        if (activeDoc?.required !== false) {
          const message = otherDocumentsCheckMessage(resp, lang);
          if (message) throw new UserFacingError(message);
        }
        return;
      }

      await ctrl.apiService.applyRequestService({
        path: `/individuals/${ctrl.config.sessionId}/verifications/save-document`,
        data: payload,
        headers: requestHeaders(),
      });
    },
    [ctrl, buildBasePayload, requestHeaders, lang],
  );

  // ---- confirmation ----
  const handleConfirm = useCallback(async () => {
    if (!capturedUri || submitting) return;

    setSubmitting(true);
    setConfirmStatus('progress');
    // Messages alignés sur la webview : « Enregistrement en cours » pendant
    // l'upload, « Sauvegarde des données en cours » pendant save-document, puis
    // le libellé de chaque validation.
    setConfirmMessage(tr('cameraCapture.recordingInProgress'));
    setConfirmPercent(0.15);
    setConfirmError(null);

    try {
      // Comme la webview : suffixe « -custom » pour un document custom.
      const filename = `${Date.now()}${ctrl.selectedCustomDocument ? '-custom' : ''}-${phase}.jpg`;

      // 1. Upload to S3
      setConfirmPercent(0.3);

      const signed = await ctrl.apiService.generateSignedUploadUrl({
        objectName: filename,
        contentType: 'image/jpeg',
      });
      const signedUrl = signed.signedUrl ?? '';
      if (!signedUrl) throw new Error('Signed URL not found');

      const publicUrl = await ctrl.apiService.uploadBytesToSignedUrl({
        signedUrl,
        fileUri: capturedUri,
        contentType: 'image/jpeg',
      });

      const key = signed.key ?? filename;
      ctrl.saveUploadedFile({ phase, url: publicUrl, name: filename, key });

      // 2. Save document
      setConfirmMessage(tr('cameraCapture.pleaseWait'));
      setConfirmPercent(0.5);
      await saveDocument(phase, publicUrl, filename);

      // 3. Run validations
      // Document custom choisi à la première étape (pas enchaîné) :
      // other-documents fait déjà la validation, on retire
      // personal-data-checking (comme la webview).
      const customDoc = ctrl.selectedCustomDocument;
      const isFirstStepCustomDocument = !!customDoc
        && !(customDoc.enableDocumentChain && customDoc.previousDocumentKey);
      const validations = getValidationDefs(phase, phases.includes('back'), lang)
        .filter((v) => !(isFirstStepCustomDocument
          && v.path.includes('/verifications/personal-data-checking')));

      for (let i = 0; i < validations.length; i++) {
        const v = validations[i];
        setConfirmMessage(v.label);
        setConfirmPercent(0.5 + ((i + 1) / (validations.length + 1)) * 0.5);

        const vPayload = buildValidationPayload(v.step, phase);
        try {
          const resp = await ctrl.apiService.applyRequestService({
            path: v.path.replace('<id>', ctrl.config.sessionId),
            data: vPayload,
            headers: requestHeaders(),
          });
          const failure = getValidationFailure(resp, v);
          // Comme la webview : en erreur la barre garde son pourcentage (rouge).
          if (failure && v.wait) {
            setConfirmStatus('error');
            setConfirmError(failure.message);
            setSubmitting(false);
            return;
          }
        } catch {
          if (v.wait) {
            setConfirmStatus('error');
            setConfirmError(v.errorMessage);
            setSubmitting(false);
            return;
          }
        }
      }

      // 4. Success (webview : « Vérifications réussies », sinon pleaseWait)
      setConfirmStatus('success');
      setConfirmMessage(
        validations.length > 0
          ? tr('cameraCapture.validationSuccess')
          : tr('cameraCapture.pleaseWait'),
      );
      setConfirmPercent(1.0);

      // État vert visible un instant avant de continuer.
      await new Promise((r) => setTimeout(r, CONFIRM_SUCCESS_DELAY_MS));

      // Sortie animée de la confirmation avant l'étape suivante.
      await playConfirmExit();

      if (isLastPhase) {
        try {
          let FileSystem = null;
          try { FileSystem = require('expo-file-system/legacy'); } catch {}
          if (FileSystem?.deleteAsync) {
            await FileSystem.deleteAsync(capturedUri, { idempotent: true });
          } else {
            let RNFS = null;
            try { RNFS = require('react-native-fs'); } catch {}
            if (RNFS?.unlink) await RNFS.unlink(capturedUri);
          }
        } catch {}

        const selectedOptionId = ctrl.selectedChainedDocumentOption?.id;
        const startedChainedDocument = ctrl.completeCurrentDocumentAndContinue?.({
          completedSelectedOptionId: selectedOptionId != null ? String(selectedOptionId) : undefined,
        }) === true;
        if (!startedChainedDocument) {
          ctrl.goToStep(DataleonFlowStep.success);
        }
        return;
      }

      // Delete temp photo file — best-effort, non-blocking
      try {
        let FileSystem = null;
        try { FileSystem = require('expo-file-system/legacy'); } catch {}
        if (FileSystem?.deleteAsync) {
          await FileSystem.deleteAsync(capturedUri, { idempotent: true });
        } else {
          let RNFS = null;
          try { RNFS = require('react-native-fs'); } catch {}
          if (RNFS?.unlink) await RNFS.unlink(capturedUri);
        }
      } catch {}

      // Move to next phase
      devLog(`confirm ${phase}: done, next step`);
      setPhaseIndex((prev) => prev + 1);
      setPendingConfirm(false);
      setCapturedUri(null);
      setSubmitting(false);
      setConfirmStatus(null);
      setConfirmMessage(null);
      setConfirmPercent(null);
      setConfirmError(null);
      setApiStatus(null);
      setApiMessage(null);
    } catch (e) {
      // Comme la webview : message générique pour l'utilisateur (jamais le
      // message technique brut), détail dans les logs ; la barre garde son
      // pourcentage et passe au rouge.
      console.warn('[Dataleon] confirm failed:', e?.message ?? e);
      setConfirmStatus('error');
      // Message destiné à l'utilisateur (check other-documents refusé) ;
      // sinon message générique, jamais l'erreur technique.
      setConfirmError(e instanceof UserFacingError ? e.message : tr('cameraCapture.confirmError'));
      setSubmitting(false);
    }
  }, [
    capturedUri,
    submitting,
    phase,
    phases,
    isLastPhase,
    ctrl,
    lang,
    tr,
    saveDocument,
    buildValidationPayload,
    requestHeaders,
    playConfirmExit,
  ]);

  const handleRetake = useCallback(() => {
    if (submitting || confirmClosingRef.current) return;
    const shouldRestartFromFront = phase === 'back';

    // Comme la webview : la feuille d'erreur se ferme, la confirmation sort
    // en animation, puis on revient à la caméra.
    setConfirmError(null);
    playConfirmExit().then(() => {
      setPendingConfirm(false);
      setCapturedUri(null);
      setConfirmStatus(null);
      setConfirmMessage(null);
      setConfirmPercent(null);
      setApiStatus(null);
      setApiMessage(null);
      setSubmitting(false);
      trackerRef.current.reset();
      if (shouldRestartFromFront) setPhaseIndex(0);
    });
  }, [submitting, phase, playConfirmExit]);

  const handleClose = useCallback(() => {
    loopRef.current = false;
    if (ctrl.handleCaptureClose) {
      ctrl.handleCaptureClose();
      return;
    }

    ctrl.previousStep();
  }, [ctrl]);

  // ===================== RENDER =====================

  if (pendingConfirm) {
    // Confirmation view
    const checklistItems = isFace
      ? [
          { icon: <IconSun size={20} color="#FFF" />, text: tr('cameraStatus.lightEnough') },
          { icon: <IconEye size={20} color="#FFF" />, text: tr('cameraStatus.eyesVisible') },
          { icon: <IconFace size={20} color="#FFF" />, text: tr('cameraStatus.faceVisible') },
        ]
      : [
          { icon: <IconFileText size={20} color="#FFF" />, text: tr('cameraStatus.text') },
          { icon: <IconHand size={20} color="#FFF" />, text: tr('cameraStatus.cardOcclusion') },
          { icon: <IconGrid size={20} color="#FFF" />, text: tr('cameraStatus.corners') },
        ];

    const hasConfirmError = confirmStatus === 'error' && !!confirmError;

    return (
      <View style={styles.container}>
      <Animated.View
        style={{
          flex: 1,
          transform: [
            { translateY: confirmEnter.interpolate({ inputRange: [0, 1], outputRange: [-CONFIRM_SLIDE_PX, 0] }) },
            { translateY: confirmExit.interpolate({ inputRange: [0, 1], outputRange: [0, CONFIRM_SLIDE_PX] }) },
            { scale: confirmExit.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) },
          ],
        }}
      >
        {/* Captured image */}
        <View style={styles.capturedImageContainer}>
          {capturedUri ? (
            <Image
              source={{ uri: capturedUri }}
              style={styles.capturedImage}
              resizeMode="contain"
            />
          ) : null}
        </View>

        {/* Bottom panel */}
        <View style={styles.confirmPanel}>
          {checklistItems.map((item, idx) => (
            <View key={idx} style={styles.checkRow}>
              <View style={styles.checkIconWrap}>{item.icon}</View>
              <Text style={[styles.checkText, ff]}>{item.text}</Text>
            </View>
          ))}

          <View style={{ height: 12 }} />

          {/* En erreur, la feuille s'ouvre par-dessus (voile sombre sur tout
              l'écran), sans déplacer le libellé ni la barre. */}
          {confirmStatus != null ? (
            // Progress bar
            <View>
              <View style={styles.progressLabelRow}>
                <Text style={[styles.progressLabel, ff]}>
                  {confirmMessage ?? ''}
                </Text>
                {confirmStatus === 'progress' && <AnimatedDots ff={ff} />}
              </View>
              <View style={styles.progressBarRow}>
                <View style={[styles.progressTrack, { flex: 1 }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${confirmStatus === 'success' ? 100 : Math.round((confirmPercent ?? 0) * 100)}%`,
                        backgroundColor:
                          confirmStatus === 'error' ? '#EF4444'
                            : confirmStatus === 'success' ? '#22C55E' : '#FFFFFF',
                      },
                    ]}
                  />
                </View>
                {confirmStatus === 'success' && (
                  <View style={styles.successCheckInline}>
                    <IconCheck size={16} color="#22C55E" />
                  </View>
                )}
              </View>
            </View>
          ) : (
            // Confirm / Retake buttons
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.retakeButton}
                onPress={handleRetake}
                activeOpacity={0.8}
              >
                <Text style={[styles.retakeButtonText, ff]}>{tr('cameraCapture.retake')}</Text>
              </TouchableOpacity>
              <View style={{ width: 12 }} />
              <TouchableOpacity
                style={[styles.confirmButton, { backgroundColor: btnColor }]}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Text style={[styles.buttonText, { color: btnTextColor }, ff]}>
                  {tr('cameraCapture.confirm')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

      </Animated.View>

        {/* Feuille d'erreur : calque indépendant par-dessus toute la page ;
            l'image, le libellé et la barre restent fixes dessous. */}
        {hasConfirmError ? (
          <ErrorSheet
            message={confirmError}
            buttonLabel={tr('cameraCapture.retake')}
            onPress={handleRetake}
            btnColor={btnColor}
            btnTextColor={btnTextColor}
            ff={ff}
            bottomInset={insets.bottom}
            testID="confirm-retake"
          />
        ) : null}
      </View>
    );
  }

  // Live camera view
  const overlayOk = apiStatus === 'ok' || greenOk;
  const guideColor = overlayOk ? '#22C55E' : '#9CA3AF';

  return (
    <View style={styles.container}>
      {/* Camera preview */}
      {CameraComponent ? (
        <CameraComponent
          // Nouvelle instance à chaque étape : onCameraReady se redéclenche.
          key={`camera-${phaseIndex}-${cameraKey}`}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={isFace ? 'front' : 'back'}
          mode="picture"
          animateShutter={false}
          mirror={isFace}
          // Documents : 1280x960. Selfie : taille par défaut de la caméra
          // frontale (comme Flutter) — beaucoup de capteurs avant ne
          // proposent pas 1280x960 et la caméra ne démarrait pas.
          pictureSize={isFace ? undefined : '1280x960'}
          onCameraReady={() => {
            if (typeof __DEV__ !== 'undefined' && __DEV__) console.log(`[Dataleon] camera ready (${phase})`);
            setCameraReady(true);
          }}
          onMountError={(e) => {
            console.warn('[Dataleon] camera mount error:', e?.message ?? e);
          }}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }]}>
          <ActivityIndicator color="#FFF" size="large" />
          <Text style={[{ color: '#FFF', marginTop: 12, fontSize: 14 }, ff]}>
            Camera not available
          </Text>
          <Text style={[{ color: '#AAA', marginTop: 4, fontSize: 12 }, ff]}>
            Pass CameraComponent prop
          </Text>
        </View>
      )}

      {/* Dimmed overlay with rounded cutout via SVG path evenodd */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Svg width={screenW} height={screenH} viewBox={`0 0 ${screenW} ${screenH}`} style={{ position: 'absolute', top: 0, left: 0, width: screenW, height: screenH }} pointerEvents="none">
          <Path
            fillRule="evenodd"
            fill="rgba(0,0,0,0.5)"
            d={`M0,0 L${screenW},0 L${screenW},${screenH} L0,${screenH} Z ` +
               `M${guideX + guideBorderRadius},${guideY} ` +
               `L${guideX + guideW - guideBorderRadius},${guideY} ` +
               `A${guideBorderRadius},${guideBorderRadius} 0 0,1 ${guideX + guideW},${guideY + guideBorderRadius} ` +
               `L${guideX + guideW},${guideY + guideH - guideBorderRadius} ` +
               `A${guideBorderRadius},${guideBorderRadius} 0 0,1 ${guideX + guideW - guideBorderRadius},${guideY + guideH} ` +
               `L${guideX + guideBorderRadius},${guideY + guideH} ` +
               `A${guideBorderRadius},${guideBorderRadius} 0 0,1 ${guideX},${guideY + guideH - guideBorderRadius} ` +
               `L${guideX},${guideY + guideBorderRadius} ` +
               `A${guideBorderRadius},${guideBorderRadius} 0 0,1 ${guideX + guideBorderRadius},${guideY} Z`}
          />
        </Svg>
        {/* Guide border */}
        <View
          style={{
            position: 'absolute',
            top: guideY,
            left: guideX,
            width: guideW,
            height: guideH,
            borderRadius: guideBorderRadius,
            borderWidth: 2.5,
            borderColor: guideColor,
          }}
        />

        {/* REC badge */}
        <View style={[styles.recBadge, { top: headerTop }]}>
          <View style={styles.recDot} />
          <Text style={[styles.recText, ff]}>REC</Text>
        </View>

        {/* Close button */}
        <TouchableOpacity
          style={[styles.closeButton, { top: headerTop }]}
          onPress={handleClose}
          testID="capture-close"
        >
          <IconClose size={26} color="#FFF" />
        </TouchableOpacity>

        {/* Title & message */}
        <View style={[styles.titleOverlay, { top: titleTop }]}>
          <Text style={[styles.phaseTitle, ff]}>{phaseLabel}</Text>
          {apiMessage ? (
            renderApiMessage(apiMessage, ff)
          ) : (
            <Text style={[styles.analyzingText, ff]}>{tr('cameraCapture.analyzing')}</Text>
          )}
        </View>

        {/* Phase dots */}
        <View style={[styles.phaseDots, { bottom: insets.bottom + 16 }]}>
          {phases.map((_, i) => {
            const done =
              i < phaseIndex || (i === phaseIndex && (apiStatus === 'ok' || greenOk));
            const active = i === phaseIndex && !done;
            return (
              <View
                key={i}
                style={[
                  styles.phaseDot,
                  {
                    backgroundColor: done
                      ? '#22C55E'
                      : active
                        ? '#FFFFFF'
                        : 'rgba(255,255,255,0.3)',
                  },
                ]}
              />
            );
          })}
        </View>
      </View>

      {/* Capture arrêtée sans succès : feuille d'erreur + Réessayer */}
      {captureError ? (
        <ErrorSheet
          message={captureError}
          buttonLabel={tr('cameraCapture.captureRetry')}
          onPress={handleCaptureRetry}
          btnColor={btnColor}
          btnTextColor={btnTextColor}
          ff={ff}
          bottomInset={insets.bottom}
          testID="capture-retry"
        />
      ) : null}

      {/* Fondu d'entrée de l'étape (noir → caméra), sans bloquer les touches. */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: cameraFade, zIndex: 30 }]}
      />
    </View>
  );
};

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  // Confirmation
  capturedImageContainer: { flex: 1, minHeight: 0, justifyContent: 'center', alignItems: 'center' },
  capturedImage: { width: '90%', height: '100%' },
  confirmPanel: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 16 },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  checkText: { color: '#FFF', fontSize: 14, flex: 1, marginLeft: 12 },
  progressLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  progressLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  progressBarRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 8 },
  progressTrack: {
    height: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 3, overflow: 'hidden',
  },
  progressFill: { height: 6, borderRadius: 3 },
  successCheckInline: { marginLeft: 2 },
  buttonRow: { flexDirection: 'row' },
  retakeButton: {
    flex: 1, height: 50, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center', justifyContent: 'center',
  },
  retakeButtonText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  confirmButton: { flex: 1, height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  fullButton: { height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '600' },
  // Live camera
  recBadge: {
    position: 'absolute', alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5, zIndex: 10, elevation: 10,
  },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444' },
  recText: { color: '#FFF', fontWeight: '700', fontSize: 13, letterSpacing: 1, marginLeft: 6 },
  closeButton: { position: 'absolute', right: 12, zIndex: 10, elevation: 10 },
  checkIconWrap: { width: 28, alignItems: 'center', justifyContent: 'center' },
  titleOverlay: { position: 'absolute', left: 24, right: 24, alignItems: 'center', zIndex: 10, elevation: 10 },
  phaseTitle: { color: '#FFF', fontSize: 20, fontWeight: '500', textAlign: 'center', lineHeight: 26 },
  apiMessageText: { textAlign: 'center', fontSize: 14, lineHeight: 20, marginTop: 4 },
  analyzingText: { color: 'rgba(255,255,255,0.65)', fontSize: 14, textAlign: 'center', marginTop: 4 },
  phaseDots: {
    position: 'absolute', flexDirection: 'row', alignSelf: 'center', zIndex: 10, elevation: 10,
  },
  phaseDot: { width: 32, height: 4, borderRadius: 2, marginHorizontal: 3 },
  // Feuille d'erreur de capture (même style que la webview)
  captureErrorBackdrop: {
    // Explicite : StyleSheet.absoluteFillObject n'existe plus en RN 0.88 (la
    // feuille passait dans le flux et poussait le contenu vers le haut).
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', zIndex: 20, elevation: 20,
  },
  captureErrorSheet: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 24, paddingTop: 12, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 25, shadowOffset: { width: 0, height: 25 },
  },
  sheetHandle: {
    width: 40, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', marginBottom: 20,
  },
  sheetButton: {
    alignSelf: 'stretch', height: 48, borderRadius: 8, marginTop: 24,
    alignItems: 'center', justifyContent: 'center',
  },
  sheetButtonText: { fontSize: 14, fontWeight: '600' },
  captureErrorIconWrap: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#FEF2F2',
    alignItems: 'center', justifyContent: 'center',
  },
  captureErrorText: { color: '#111827', fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 16 },
});

export default CameraCapturePage;
