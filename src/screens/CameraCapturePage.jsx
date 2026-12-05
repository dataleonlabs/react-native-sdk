import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DataleonFlowStep } from '../flow/DataleonFlowStep';
import { t, customDocLabel } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import {
  CaptureErrorCode,
  CaptureFrameAction,
  captureLoopSettingsFromConfig,
  classifyCaptureResponse,
  createCaptureLoopTracker,
} from '../core/captureLoopPolicy';
import {
  IconIdCard, IconPassport, IconDriverLicense, IconFace, IconClose, IconWarning,
  IconSun, IconEye, IconFileText, IconHand, IconGrid, IconCheck,
} from '../components/Icons';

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

  const [apiStatus, setApiStatus] = useState(null);
  const [apiMessage, setApiMessage] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState(null);
  const [confirmPercent, setConfirmPercent] = useState(null);
  const [confirmStatus, setConfirmStatus] = useState(null);
  const [confirmError, setConfirmError] = useState(null);

  // Capture arrêtée sans succès (limite atteinte, étape fermée par le serveur,
  // erreurs répétées) : message affiché avec « Réessayer ».
  const [captureError, setCaptureError] = useState(null);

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

  const docName = (() => {
    const chainedOptionLabel = ctrl.selectedChainedDocumentOption?.label;
    if (typeof chainedOptionLabel === 'string' && chainedOptionLabel.length > 0) {
      return chainedOptionLabel;
    }
    const custom = ctrl.selectedCustomDocument;
    if (custom) return customDocLabel(lang, custom);
    const docType = ctrl.documentType ?? 'id';
    return tr(`cameraCapture.docName_${docType}`) || tr(`documentTypeStep.documents.${docType}`) || docType;
  })();

  const docTypeIcon = (() => {
    if (isFace) return <IconFace size={20} color="#FFF" />;
    const dt = ctrl.documentType ?? 'id';
    if (dt === 'passport') return <IconPassport size={20} color="#FFF" />;
    if (dt === 'permis') return <IconDriverLicense size={20} color="#FFF" />;
    return <IconIdCard size={20} color="#FFF" />;
  })();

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

  // Guide overlay dimensions
  const guideW = isFace ? screenW * 0.68 : screenW * 0.88;
  const guideH = isFace ? screenH * 0.52 : screenH * 0.26;
  const guideX = (screenW - guideW) / 2;
  const guideY = (screenH - guideH) / 2;
  const guideBorderRadius = isFace ? guideW / 2 : 20;
  const headerTop = Math.max(insets.top, 8) + 8;
  const titleTop = headerTop + 52;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      loopRef.current = false;
    };
  }, []);

  // ---- capture loop ----

  /** Arrêt sans succès : message + « Réessayer », et onResult reçoit DataleonStatus.error. */
  const failCapture = useCallback((code, apiMessageText) => {
    loopRef.current = false;
    loopGenRef.current += 1;
    let message;
    if (code === CaptureErrorCode.tooManyAttempts && apiMessageText) {
      message = apiMessageText.replace(/<\/?k>/g, '');
    } else if (code === CaptureErrorCode.timeout) {
      // Message propre à l'étape (recto, verso, passeport, selfie).
      let step = 'Front';
      if (phase === 'back') step = 'Back';
      else if (phase === 'face') step = 'Face';
      else if (ctrl.documentType === 'passport') step = 'Passport';
      message = tr(`cameraCapture.captureTimeout${step}`);
    } else {
      message = tr('cameraCapture.captureFailed');
    }
    setCaptureError(message);
    setApiStatus(null);
    if (typeof ctrl.reportCaptureError === 'function') ctrl.reportCaptureError(code);
    else ctrl.setError?.(code);
  }, [ctrl, tr, phase]);
  const failCaptureRef = useRef(failCapture);
  failCaptureRef.current = failCapture;

  const captureAndSend = useCallback(async () => {
    if (sendingRef.current || !loopRef.current || pendingConfirm || greenOk || captureError) return;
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
          skipProcessing: false,
          shutterSound: false,
          mirror: isFace,
        })
        : null;
    if (!takeFn) return;

    sendingRef.current = true;
    tracker.recordSend();
    const generation = loopGenRef.current;
    const stale = () => !loopRef.current || generation !== loopGenRef.current;
    try {
      const photo = await takeFn();
      if (!photo || !photo.uri) return;

      const photoUri = photo.uri;
      // Use actual photo dimensions — expo-camera returns them in width/height
      let pw = photo.width || photo.pictureSize?.width || 0;
      let ph = photo.height || photo.pictureSize?.height || 0;

      // If we couldn't get photo dimensions, skip this frame
      if (!pw || !ph) return;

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
        imageUri: photoUri,
        step: phase,
        document_type: ctrl.documentType ?? 'id',
        document_country: (ctrl.documentCountry ?? '').toUpperCase(),
        language: ctrl.languageCode,
        session_id: sessionId.current,
        screen_w: Math.round(pw),
        screen_h: Math.round(ph),
        overlay_x: overlayX,
        overlay_y: overlayY,
        overlay_w: overlayW,
        overlay_h: overlayH,
      };

      const data = await ctrl.apiService.sendCaptureFrame(payload);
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
        }, 2000);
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
  }, [phase, isFace, pendingConfirm, greenOk, captureError, ctrl, tr, screenW, screenH,
    cameraReady, failCapture, guideW, guideH, guideX, guideY]);

  // Run loop – one frame at a time, at least captureFrameIntervalMs apart.
  useEffect(() => {
    if (pendingConfirm || greenOk || captureError) return;
    loopRef.current = true;
    let cancelled = false;
    let timer = null;

    const tick = async () => {
      if (cancelled || !loopRef.current) return;
      if (!sendingRef.current && cameraReady && cameraRef.current) {
        await captureAndSend();
      }
      if (!cancelled && loopRef.current) {
        const wait = trackerRef.current.delayBeforeNextSend();
        timer = setTimeout(tick, wait > 0 ? wait : (cameraReady ? 0 : 100));
      }
    };
    timer = setTimeout(tick, 200);

    return () => {
      cancelled = true;
      loopRef.current = false;
      clearTimeout(timer);
    };
  }, [captureAndSend, pendingConfirm, greenOk, phaseIndex, cameraReady, captureError]);

  // Nouvelle étape (recto → verso → selfie) : compteurs remis à zéro. Déclaré
  // AVANT l'effet du délai, pour que le décompte de l'étape reparte de zéro.
  useEffect(() => {
    trackerRef.current.reset();
  }, [phaseIndex]);

  // Délai de l'étape caméra (captureTimeoutMs, 2 min par défaut) : décompte
  // lancé quand la caméra est prête, suspendu hors capture (validation,
  // confirmation, erreur). Il repart de zéro à chaque étape, « Réessayer » et
  // « Reprendre » (reset du tracker). À échéance : plus aucun envoi.
  useEffect(() => {
    if (!cameraReady || pendingConfirm || greenOk || captureError) return undefined;
    const tracker = trackerRef.current;
    tracker.start();
    const timer = setTimeout(() => {
      if (loopRef.current) failCaptureRef.current(CaptureErrorCode.timeout);
    }, tracker.remainingMs());
    return () => clearTimeout(timer);
  }, [cameraReady, pendingConfirm, greenOk, captureError, phaseIndex]);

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
    [ctrl],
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
      const payload = buildBasePayload(phaseVal === 'face' ? 3 : 1, phaseVal, filename);
      payload.url = `${fileUrl}?filename=${filename}`;
      await ctrl.apiService.applyRequestService({
        path: `/individuals/${ctrl.config.sessionId}/verifications/save-document`,
        data: payload,
        headers: requestHeaders(),
      });
    },
    [ctrl, buildBasePayload, requestHeaders],
  );

  // ---- confirmation ----
  const handleConfirm = useCallback(async () => {
    if (!capturedUri || submitting) return;

    setSubmitting(true);
    setConfirmStatus('progress');
    setConfirmMessage(tr('cameraCapture.dataPreparation'));
    setConfirmPercent(0.15);
    setConfirmError(null);

    try {
      const filename = `${Date.now()}-${phase}.jpg`;

      // 1. Upload to S3
      setConfirmMessage(tr('cameraCapture.sendingDocument'));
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
      setConfirmMessage(tr('cameraCapture.savingDocument'));
      setConfirmPercent(0.5);
      await saveDocument(phase, publicUrl, filename);

      // 3. Run validations
      const validations = getValidationDefs(phase, phases.includes('back'), lang);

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
          if (failure && v.wait) {
            setConfirmStatus('error');
            setConfirmError(failure.message);
            setConfirmPercent(null);
            setSubmitting(false);
            return;
          }
        } catch {
          if (v.wait) {
            setConfirmStatus('error');
            setConfirmError(v.errorMessage);
            setConfirmPercent(null);
            setSubmitting(false);
            return;
          }
        }
      }

      // 4. Success
      setConfirmStatus('success');
      setConfirmMessage(
        validations.length > 0
          ? tr('cameraCapture.validationSuccess')
          : tr('cameraCapture.documentSaved'),
      );
      setConfirmPercent(1.0);

      // Wait 2s so user sees the green success state
      await new Promise((r) => setTimeout(r, 2000));

      if (isLastPhase) {
        try {
          let FileSystem = null;
          try { FileSystem = require('expo-file-system'); } catch {}
          if (FileSystem?.deleteAsync) {
            await FileSystem.deleteAsync(capturedUri, { idempotent: true });
          } else {
            let RNFS = null;
            try { RNFS = require('react-native-fs'); } catch {}
            if (RNFS?.unlink) await RNFS.unlink(capturedUri);
          }
        } catch {}

        const startedChainedDocument = ctrl.completeCurrentDocumentAndContinue?.() === true;
        if (!startedChainedDocument) {
          ctrl.goToStep(DataleonFlowStep.success);
        }
        return;
      }

      // Delete temp photo file — best-effort, non-blocking
      try {
        let FileSystem = null;
        try { FileSystem = require('expo-file-system'); } catch {}
        if (FileSystem?.deleteAsync) {
          await FileSystem.deleteAsync(capturedUri, { idempotent: true });
        } else {
          let RNFS = null;
          try { RNFS = require('react-native-fs'); } catch {}
          if (RNFS?.unlink) await RNFS.unlink(capturedUri);
        }
      } catch {}

      // Move to next phase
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
      setConfirmStatus('error');
      setConfirmError(e?.message ?? String(e));
      setConfirmPercent(null);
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
  ]);

  const handleRetake = useCallback(() => {
    if (submitting) return;
    const shouldRestartFromFront = phase === 'back';

    setPendingConfirm(false);
    setCapturedUri(null);
    setConfirmStatus(null);
    setConfirmMessage(null);
    setConfirmPercent(null);
    setConfirmError(null);
    setApiStatus(null);
    setApiMessage(null);
    setSubmitting(false);
    trackerRef.current.reset();
    if (shouldRestartFromFront) setPhaseIndex(0);
  }, [submitting, phase]);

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

    return (
      <View style={styles.container}>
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

          {confirmStatus === 'error' && confirmError ? (
            // Error sheet
            <View>
              <View style={styles.errorIconWrap}>
                <IconWarning size={28} color="#EF4444" />
              </View>
              <Text style={[styles.errorText, ff]}>{confirmError}</Text>
              <TouchableOpacity
                style={[styles.fullButton, { backgroundColor: btnColor, marginTop: 20 }]}
                onPress={handleRetake}
              >
                <Text style={[styles.buttonText, { color: btnTextColor }, ff]}>
                  {tr('cameraCapture.retake')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : confirmStatus != null ? (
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
                        width: `${Math.round((confirmPercent ?? 0) * 100)}%`,
                        backgroundColor:
                          confirmStatus === 'success' ? '#22C55E' : '#FFFFFF',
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
      </View>
    );
  }

  // Live camera view
  const overlayOk = apiStatus === 'ok' || greenOk;
  const guideColor = overlayOk ? '#22C55E' : '#3B82F6';

  return (
    <View style={styles.container}>
      {/* Camera preview */}
      {CameraComponent ? (
        <CameraComponent
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={isFace ? 'front' : 'back'}
          mode="picture"
          animateShutter={false}
          mirror={isFace}
          pictureSize="1280x960"
          onCameraReady={() => setCameraReady(true)}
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
        <View style={[styles.recBadge, { top: headerTop + 4 }]}>
          <View style={styles.recDot} />
          <Text style={[styles.recText, ff]}>REC</Text>
        </View>

        {/* Close button */}
        <TouchableOpacity style={[styles.closeButton, { top: headerTop }]} onPress={handleClose}>
          <IconClose size={22} color="#FFF" />
        </TouchableOpacity>

        {/* Doc type icon badge */}
        <View style={[styles.docTypeBadge, { top: headerTop }]}>
          {docTypeIcon}
        </View>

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
        <View style={styles.phaseDots}>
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
        <View style={styles.captureErrorBackdrop}>
          <View style={styles.captureErrorSheet}>
            <View style={styles.captureErrorIconWrap}>
              <IconWarning size={24} color="#EF4444" />
            </View>
            <Text style={[styles.captureErrorText, ff]}>{captureError}</Text>
            <TouchableOpacity
              style={[styles.fullButton, { backgroundColor: btnColor, marginTop: 24, alignSelf: 'stretch' }]}
              onPress={handleCaptureRetry}
              activeOpacity={0.8}
              testID="capture-retry"
            >
              <Text style={[styles.buttonText, { color: btnTextColor }, ff]}>
                {tr('cameraCapture.captureRetry')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
};

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  // Confirmation
  capturedImageContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  capturedImage: { width: '90%', height: '100%' },
  confirmPanel: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 16 },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  checkText: { color: '#FFF', fontSize: 14, flex: 1, marginLeft: 12 },
  errorIconWrap: { alignItems: 'center', marginBottom: 4 },
  errorText: { color: '#FFF', fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 12 },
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
  closeButton: {
    position: 'absolute', right: 16, padding: 8, zIndex: 10, elevation: 10,
    width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  docTypeBadge: {
    position: 'absolute', left: 16, zIndex: 10, elevation: 10,
    width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  checkIconWrap: { width: 28, alignItems: 'center', justifyContent: 'center' },
  titleOverlay: { position: 'absolute', left: 24, right: 24, alignItems: 'center', zIndex: 10, elevation: 10 },
  phaseTitle: { color: '#FFF', fontSize: 18, fontWeight: '500', textAlign: 'center', lineHeight: 24 },
  apiMessageText: { textAlign: 'center', fontSize: 13, lineHeight: 19, marginTop: 4 },
  analyzingText: { color: 'rgba(255,255,255,0.65)', fontSize: 14, textAlign: 'center', marginTop: 4 },
  phaseDots: {
    position: 'absolute', bottom: 32, flexDirection: 'row', alignSelf: 'center', zIndex: 10, elevation: 10,
  },
  phaseDot: { width: 32, height: 4, borderRadius: 2, marginHorizontal: 3 },
  // Feuille d'erreur de capture (même style que la webview)
  captureErrorBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end', zIndex: 20, elevation: 20,
  },
  captureErrorSheet: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40, alignItems: 'center',
  },
  captureErrorIconWrap: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#FEF2F2',
    alignItems: 'center', justifyContent: 'center',
  },
  captureErrorText: { color: '#111827', fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 16 },
});

export default CameraCapturePage;
