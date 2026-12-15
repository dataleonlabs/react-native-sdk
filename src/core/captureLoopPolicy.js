/**
 * Boucle de capture temps réel : cadence, limites et lecture des réponses.
 *
 * Logique pure (aucune dépendance caméra), même contrat que le SDK Flutter.
 * L'API `POST /individuals/<id>/capture` répond :
 *   - `ok`      → l'image est acceptée, l'étape est validée ;
 *   - `pending` → l'image est bonne mais le consensus n'est pas atteint : on
 *                 continue ;
 *   - `ko`      → CETTE image ne convient pas (carte absente, floue, mauvais
 *                 côté…) : `message` guide l'utilisateur et on continue. Seules
 *                 les raisons de TERMINAL_CAPTURE_REASONS arrêtent l'étape ;
 *   - `error`   → arrêt ;
 *   - absent, vide ou inconnu → lu comme `pending` : on continue. Jamais une
 *                 raison d'arrêter ; le délai de l'étape et captureMaxAttempts
 *                 bornent la boucle.
 */

/** Raisons d'un `ko` qui ferment l'étape côté serveur (budget épuisé). */
export const TERMINAL_CAPTURE_REASONS = Object.freeze(['too_many_attempts']);

/** Codes remontés à l'intégration (`result.error`) quand la capture s'arrête. */
export const CaptureErrorCode = Object.freeze({
  tooManyAttempts: 'capture_too_many_attempts',
  maxAttempts: 'capture_max_attempts',
  timeout: 'capture_timeout',
  apiError: 'capture_api_error',
  networkError: 'capture_network_error',
});

export const CaptureFrameAction = Object.freeze({
  accept: 'accept',
  retry: 'retry',
  stop: 'stop',
});

export const DEFAULT_CAPTURE_LOOP_SETTINGS = Object.freeze({
  minFrameIntervalMs: 0,
  maxAttempts: 300,
  // Par étape caméra ; le décompte part à start() (caméra prête).
  timeoutMs: 3 * 60 * 1000,
  // Erreurs réseau / HTTP tolérées à la suite.
  maxConsecutiveErrors: 3,
});

/**
 * Lit une réponse de l'API de capture temps réel.
 * @returns {{action: string, status: string|null, message: string|null,
 *            reason: string|null, errorCode: string|null, invalid: boolean}}
 */
export function classifyCaptureResponse(data) {
  const rawStatus = data && typeof data === 'object' ? data.status : undefined;
  const status = typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : null;
  const rawMessage = data && typeof data === 'object' ? data.message : undefined;
  const message = typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage : null;
  const details = data && typeof data === 'object' ? data.details : undefined;
  const reason = details && typeof details === 'object' && typeof details.reason === 'string'
    ? details.reason
    : null;
  const base = { status, message, reason, errorCode: null, invalid: false };

  switch (status) {
    case 'ok':
      return { ...base, action: CaptureFrameAction.accept };
    case 'pending':
      return { ...base, action: CaptureFrameAction.retry };
    case 'ko':
      if (reason && TERMINAL_CAPTURE_REASONS.includes(reason)) {
        return { ...base, action: CaptureFrameAction.stop, errorCode: CaptureErrorCode.tooManyAttempts };
      }
      return { ...base, action: CaptureFrameAction.retry };
    case 'error':
      return { ...base, action: CaptureFrameAction.stop, errorCode: CaptureErrorCode.apiError };
    default:
      // Statut vide, absent ou inconnu : lu comme `pending` (invalid = informatif).
      return { ...base, status: 'pending', action: CaptureFrameAction.retry, invalid: true };
  }
}

/** Réglages de la boucle à partir de la configuration de l'intégration. */
export function captureLoopSettingsFromConfig(config) {
  const d = DEFAULT_CAPTURE_LOOP_SETTINGS;
  return {
    minFrameIntervalMs: config?.captureFrameIntervalMs ?? d.minFrameIntervalMs,
    maxAttempts: config?.captureMaxAttempts ?? d.maxAttempts,
    timeoutMs: config?.captureTimeoutMs ?? d.timeoutMs,
    maxConsecutiveErrors: d.maxConsecutiveErrors,
  };
}

/**
 * Compte les envois d'une étape et décide quand s'arrêter.
 * @param {object} settings  cf. DEFAULT_CAPTURE_LOOP_SETTINGS
 * @param {() => number} [now]  horloge en ms (tests)
 */
export function createCaptureLoopTracker(settings = DEFAULT_CAPTURE_LOOP_SETTINGS, now = () => Date.now()) {
  const s = { ...DEFAULT_CAPTURE_LOOP_SETTINGS, ...settings };
  // null : décompte à l'arrêt (étape pas encore commencée, caméra pas prête).
  let startedAt = null;
  let lastSendAt = null;
  let attempts = 0;
  let consecutiveErrors = 0;

  const tracker = {
    get attempts() { return attempts; },
    get consecutiveErrors() { return consecutiveErrors; },

    get started() { return startedAt !== null; },

    /** Nouvelle étape, ou nouvel essai après une erreur : décompte à l'arrêt jusqu'à start(). */
    reset() {
      startedAt = null;
      lastSendAt = null;
      attempts = 0;
      consecutiveErrors = 0;
    },

    /** Lance le décompte de l'étape (caméra prête). Sans effet s'il court déjà. */
    start() {
      if (startedAt === null) startedAt = now();
    },

    /** Temps restant (ms) avant capture_timeout ; durée entière avant start(). */
    remainingMs() {
      if (startedAt === null) return s.timeoutMs;
      return Math.max(0, s.timeoutMs - (now() - startedAt));
    },

    /** Code d'erreur si une limite de l'intégration est atteinte, sinon null. */
    limitReached() {
      if (attempts >= s.maxAttempts) return CaptureErrorCode.maxAttempts;
      if (startedAt !== null && tracker.remainingMs() === 0) return CaptureErrorCode.timeout;
      return null;
    },

    /** Temps (ms) à attendre avant le prochain envoi pour respecter la cadence. */
    delayBeforeNextSend() {
      if (lastSendAt === null) return 0;
      return Math.max(0, s.minFrameIntervalMs - (now() - lastSendAt));
    },

    /** Vrai si un envoi peut partir maintenant (cadence respectée). */
    get canSendNow() { return tracker.delayBeforeNextSend() === 0; },

    recordSend() {
      tracker.start();
      attempts += 1;
      lastSendAt = now();
    },

    /** Enregistre une réponse lue ; code d'erreur si la boucle doit s'arrêter. */
    recordOutcome(outcome) {
      if (outcome.action === CaptureFrameAction.stop) {
        return outcome.errorCode || CaptureErrorCode.apiError;
      }
      // Le serveur a répondu (même sans statut) : la série d'erreurs réseau s'interrompt.
      consecutiveErrors = 0;
      return null;
    },

    /** Enregistre une erreur réseau / HTTP ; code d'erreur si arrêt. */
    recordNetworkError() {
      consecutiveErrors += 1;
      return consecutiveErrors >= s.maxConsecutiveErrors ? CaptureErrorCode.networkError : null;
    },
  };
  return tracker;
}
