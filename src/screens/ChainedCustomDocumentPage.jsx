import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t, customDocLabel } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import { DataleonFlowStep } from '../flow/DataleonFlowStep';
import DataleonHeader from '../widgets/DataleonHeader';
import {
  IconCamera,
  IconFileText,
  IconUploadCloud,
  IconSearch,
  IconInfoOutline,
  IconArrowRight,
} from '../components/Icons';

// @react-native-documents/picker (successeur de react-native-document-picker,
// abandonné). L'ancien paquet reste pris en charge s'il est seul installé.
let DocumentsPickerModule = null;
try {
  DocumentsPickerModule = require('@react-native-documents/picker');
} catch {
  DocumentsPickerModule = null;
}

let DocumentPickerModule = null;
if (!DocumentsPickerModule?.pick) {
  try {
    DocumentPickerModule = require('react-native-document-picker');
  } catch {
    DocumentPickerModule = null;
  }
}

let ExpoDocumentPickerModule = null;
try {
  ExpoDocumentPickerModule = require('expo-document-picker');
} catch {
  ExpoDocumentPickerModule = null;
}

const ALLOWED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];

/** Extension du fichier choisi (pdf, jpg, jpeg, png), sinon jpg. */
export function fileExtension(file) {
  const fromName = /\.([a-z0-9]+)$/i.exec(file?.name ?? '')?.[1]?.toLowerCase();
  if (fromName && ALLOWED_EXTENSIONS.includes(fromName)) return fromName;
  const type = typeof file?.type === 'string' ? file.type.toLowerCase() : '';
  if (type === 'application/pdf') return 'pdf';
  if (type === 'image/png') return 'png';
  return 'jpg';
}

export function contentTypeForExtension(extension) {
  switch (extension) {
    case 'pdf': return 'application/pdf';
    case 'png': return 'image/png';
    default: return 'image/jpeg';
  }
}

async function pickDocumentFile() {
  if (DocumentsPickerModule?.pick) {
    const types = DocumentsPickerModule.types ?? {};
    const results = await DocumentsPickerModule.pick({
      type: [types.images ?? 'image/*', types.pdf ?? 'application/pdf'],
      allowMultiSelection: false,
    });
    return Array.isArray(results) ? (results[0] ?? null) : (results ?? null);
  }

  if (DocumentPickerModule?.pickSingle) {
    const file = await DocumentPickerModule.pickSingle({
      type: [
        DocumentPickerModule.types?.images ?? '*/*',
        DocumentPickerModule.types?.pdf ?? 'application/pdf',
      ],
    });
    return file ?? null;
  }

  if (ExpoDocumentPickerModule?.getDocumentAsync) {
    const result = await ExpoDocumentPickerModule.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      multiple: false,
      copyToCacheDirectory: true,
    });

    if (result?.canceled) return null;
    const asset = Array.isArray(result?.assets) ? result.assets[0] : null;
    return asset ?? null;
  }

  return null;
}

function isPickerCancel(error) {
  if (DocumentsPickerModule?.isErrorWithCode?.(error)) {
    return error.code === DocumentsPickerModule.errorCodes?.OPERATION_CANCELED;
  }
  return DocumentPickerModule?.isCancel?.(error) === true;
}

function newSessionId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

/** Premier contrôle refusé (`validate === false`) de la réponse other-documents. */
export function otherDocumentsFailure(response) {
  const list = Array.isArray(response?.checks) ? response.checks
    : Array.isArray(response?.validations) ? response.validations
      : Array.isArray(response?.errors) ? response.errors
        : null;
  if (!list) return null;
  for (const item of list) {
    if (item && typeof item === 'object' && item.validate === false) {
      const message = item.message ?? item.label ?? '';
      if (typeof message === 'string' && message.length > 0) return message;
    }
  }
  return null;
}

const ChainedCustomDocumentPage = ({ controller }) => {
  const [searchValue, setSearchValue] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showOptionPicker, setShowOptionPicker] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(0);
  const [uploadError, setUploadError] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [loadingDots, setLoadingDots] = useState('');
  const [activeMode, setActiveMode] = useState('upload');
  const sessionIdRef = useRef(newSessionId());
  const uploadingRef = useRef(false);

  const document = controller.activeChainedDocument ?? controller.selectedCustomDocument ?? {};
  const lang = controller.languageCode;
  const isFrench = lang.startsWith('fr');
  const tr = (key, fallback, params) => t(lang, key, fallback, params);
  const dash = controller.dashboardConfiguration;
  const buttonColor = parseColor(dash.buttonColor, '#111827');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const accentColor = buttonColor;
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  const options = useMemo(() => {
    const source = document.proposedOptions;
    if (!Array.isArray(source)) return [];
    return [...source]
      .filter((option) => option && typeof option === 'object')
      .sort((left, right) => ((Number(left.order) || 0) - (Number(right.order) || 0)));
  }, [document.proposedOptions]);

  const selectedOption = controller.selectedChainedDocumentOption;
  const hasProposedOptions = options.length > 0;
  const isOptionalDocument = document.required === false;
  const uploadOnlyMode = document.uploadOnlyMode === true;
  const canUseUpload = uploadOnlyMode || document.uploadEnabled === true;
  const canUseCamera = !uploadOnlyMode;
  const isSelectionResolved = !hasProposedOptions || selectedOption != null;
  const shouldShowUpload = canUseUpload && isSelectionResolved && !showOptionPicker;
  const showActions = isSelectionResolved && !showOptionPicker && (canUseUpload || canUseCamera);

  // Nom du document : properties_validators (name, puis displayNameFR / EN
  // selon la langue), sinon le libellé du document personnalisé.
  const documentName = (() => {
    const validators = controller.requestConfig?.properties_validators;
    const meta = Array.isArray(validators)
      ? validators.find((item) => item && typeof item === 'object' && item.key === document.key)
      : undefined;
    const pick = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);
    if (meta) {
      if (pick(meta.name)) return pick(meta.name);
      if (isFrench && pick(meta.displayNameFR)) return pick(meta.displayNameFR);
      if (lang.startsWith('en') && pick(meta.displayNameEN)) return pick(meta.displayNameEN);
    }
    return customDocLabel(lang, document);
  })();

  const filteredOptions = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    if (query.length === 0) return options;
    return options.filter((option) => String(option.label ?? '').toLowerCase().includes(query));
  }, [options, searchValue]);

  const optionLabel = (option) => (typeof option?.label === 'string' ? option.label : '');

  // Nouveau document (ou nouvelle option) : état remis à zéro.
  useEffect(() => {
    setShowOptionPicker(hasProposedOptions && !selectedOption);
    setSelectedFile(null);
    setActiveMode(canUseUpload ? 'upload' : 'camera');
    setIsUploading(false);
    uploadingRef.current = false;
    setUploadProgress(0);
    setDisplayProgress(0);
    setUploadError(null);
    setLoadingDots('');
    setSearchValue('');
  }, [document.key, hasProposedOptions, selectedOption?.id, canUseUpload]);

  // Points animés pendant l'envoi.
  useEffect(() => {
    if (!isUploading) return undefined;
    const id = setInterval(() => {
      setLoadingDots((dots) => (dots.length >= 3 ? '' : `${dots}.`));
    }, 350);
    return () => clearInterval(id);
  }, [isUploading]);

  // La barre rejoint en douceur la progression réelle.
  useEffect(() => {
    const id = setInterval(() => {
      setDisplayProgress((current) => {
        const gap = uploadProgress - current;
        if (Math.abs(gap) < 1) return uploadProgress;
        return current + gap * 0.18;
      });
    }, 24);
    return () => clearInterval(id);
  }, [uploadProgress]);

  const buildUploadPayload = (fileUrl, filename) => {
    const request = controller.requestResult;
    const isCardDocument = document.isCardDocument === true ||
      (document.doc && typeof document.doc === 'object' && document.doc.isCardDocument === true);
    const payload = {
      url: `${fileUrl}?filename=${filename}`,
      disable_auto_save_doc: 'true',
      step: 'step-1',
      page_face: 'recto',
      document_face: 'recto',
      filename,
      form_document_type: controller.documentType ?? '',
      form_document_country: controller.documentCountry ?? '',
      session_id: sessionIdRef.current,
      enable_card_detect: String(isCardDocument),
      save_only_response: 'true',
      request_type: 'webview',
    };

    const requestId = request.id;
    if (requestId != null) {
      payload.task_id = `${requestId}`;
      payload.request_follow_id = `${requestId}`;
    }

    const requestApiRaw = request.requestAPI;
    if (typeof requestApiRaw === 'string' && requestApiRaw.length > 0) {
      try {
        const form = JSON.parse(requestApiRaw)?.form;
        if (form && typeof form === 'object') {
          Object.entries(form).forEach(([key, value]) => {
            if (key === 'callback_url') {
              payload.callback_url_rt = value;
            } else {
              payload[key] = value;
            }
          });
        }
      } catch {
        // requestAPI illisible : charge utile minimale.
      }
    }

    delete payload.callback_url;
    return payload;
  };

  const requestHeaders = () => ({
    'X-Session-ID': sessionIdRef.current,
    'X-Custom-Document': 'true',
  });

  const continueAfterDocument = () => {
    const selectedOptionId = selectedOption?.id != null ? String(selectedOption.id) : undefined;
    const startedChainedDocument = controller.completeCurrentDocumentAndContinue?.({
      completedSelectedOptionId: selectedOptionId,
    }) === true;
    if (!startedChainedDocument) {
      controller.goToStep(DataleonFlowStep.success);
    }
  };

  const handleUpload = async (file) => {
    if ((hasProposedOptions && !isSelectionResolved) || uploadingRef.current) return;

    uploadingRef.current = true;
    setIsUploading(true);
    setUploadError(null);
    setUploadProgress(8);
    setDisplayProgress(8);

    try {
      const extension = fileExtension(file);
      // Nom d'objet généré : le nom du fichier de l'utilisateur n'est pas
      // utilisé comme clé.
      const filename = `${Date.now()}-custom-upload.${extension}`;
      const contentType = contentTypeForExtension(extension);

      const signed = await controller.apiService.generateSignedUploadUrl({
        objectName: filename,
        contentType,
      });
      setUploadProgress(60);

      const signedUrl = signed?.signedUrl ?? '';
      if (!signedUrl) {
        throw new Error(isFrench ? 'URL signée introuvable.' : 'Signed URL not found.');
      }

      const publicUrl = await controller.apiService.uploadBytesToSignedUrl({
        signedUrl,
        fileUri: file.uri,
        contentType,
      });
      setUploadProgress(92);

      // Documents chaînés : uniquement /verifications/other-documents
      // (save-document est réservé aux documents standards). Même charge utile
      // et mêmes en-têtes que save-document, plus :
      //   document_type    → clé du document chaîné actif
      //   document_subtype → documentType (internalName de l'option choisie)
      //   language         → langue courante
      const otherPayload = {
        ...buildUploadPayload(publicUrl, filename),
        document_type: controller.activeChainedDocument?.key ?? '',
        document_subtype: controller.documentType ?? '',
        language: controller.languageCode,
      };

      const otherResp = await controller.apiService.applyRequestService({
        path: `/individuals/${controller.config.sessionId}/verifications/other-documents`,
        data: otherPayload,
        headers: requestHeaders(),
      });

      const failure = otherDocumentsFailure(otherResp);
      if (failure) {
        setUploadError(failure);
        setSelectedFile(null);
        setUploadProgress(0);
        setDisplayProgress(0);
        return;
      }

      controller.saveUploadedFile({
        phase: 'front',
        url: publicUrl,
        name: filename,
        key: signed.key ?? filename,
      });
      setUploadProgress(100);

      continueAfterDocument();
    } catch (error) {
      const baseMessage = isFrench
        ? 'Le document n\'a pas pu etre televerse. Veuillez reessayer.'
        : 'The document could not be uploaded. Please try again.';
      const detail = error?.toString?.() ?? String(error);
      setUploadError(`${baseMessage}\n(${detail})`);
      setSelectedFile(null);
      setUploadProgress(0);
      setDisplayProgress(0);
    } finally {
      uploadingRef.current = false;
      setIsUploading(false);
      setLoadingDots('');
    }
  };

  const handlePickFile = async () => {
    if (uploadingRef.current) return;

    if (!DocumentsPickerModule?.pick && !DocumentPickerModule?.pickSingle && !ExpoDocumentPickerModule?.getDocumentAsync) {
      setUploadError(
        tr(
          'chainedDocument.uploadUnavailable',
          isFrench
            ? 'Le televersement n est pas disponible car aucun picker de document n est installe.'
            : 'Upload is unavailable because no document picker is installed.',
        ),
      );
      return;
    }

    let file = null;
    try {
      file = await pickDocumentFile();
    } catch (error) {
      if (!isPickerCancel(error)) {
        setUploadError(isFrench
          ? 'Le document n\'a pas pu etre televerse. Veuillez reessayer.'
          : 'The document could not be uploaded. Please try again.');
      }
      return;
    }
    if (!file?.uri) return;

    setUploadError(null);
    setSelectedFile(file);
    await handleUpload(file);
  };

  const handleSkipOptionalDocument = () => {
    if (uploadingRef.current) return;
    continueAfterDocument();
  };

  const handleHeaderBack = () => {
    // Sans options proposées il n'y a pas de liste à rouvrir : retour direct.
    if (!showOptionPicker && hasProposedOptions) {
      setSearchValue('');
      setShowOptionPicker(true);
      return;
    }
    controller.exitChainedDocumentFlow();
  };

  const displayTitle = typeof document.displayTitle === 'string' ? document.displayTitle.trim() : '';
  const displayDescription = typeof document.displayDescription === 'string'
    ? document.displayDescription.trim() : '';
  const title = displayTitle || tr(
    'chainedDocument.title',
    isFrench ? `Chargez votre document de ${documentName}` : `Upload your ${documentName} document`,
  );
  const description = displayDescription || tr(
    'chainedDocument.description',
    isFrench
      ? `Nous avons besoin de votre document ${documentName} pour poursuivre la verification.`
      : `We need your ${documentName} document to continue verification.`,
  );
  const helperText = tr(
    'chainedDocument.helper',
    isFrench
      ? 'Vous allez maintenant poursuivre avec ce document personnalise.'
      : 'You will now continue with this custom document.',
  );
  const selectPlaceholder = tr(
    'chainedDocument.selectPlaceholder',
    isFrench ? 'Aucun document disponible.' : 'No document available.',
  );
  const selectedOptionHelpText = typeof selectedOption?.helpText === 'string'
    ? selectedOption.helpText.trim() : '';
  const uploadLabel = isFrench ? 'Importer le document' : 'Upload document';

  const renderOptionPicker = () => (
    <View>
      <View style={{ height: 4 }} />
      {options.length > 0 ? (
        <>
          <View
            style={[
              styles.searchBox,
              searchFocused && { borderColor: uniformColor ? accentColor : '#D1D5DB', borderWidth: 1.5 },
            ]}
          >
            <IconSearch size={18} color="#9CA3AF" />
            <TextInput
              style={[styles.searchInput, ff]}
              value={searchValue}
              onChangeText={setSearchValue}
              placeholder={isFrench ? 'Rechercher un document' : 'Search a document'}
              placeholderTextColor="#9CA3AF"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
            />
          </View>
          <View style={{ height: 16 }} />
          {filteredOptions.map((option, index) => {
            const isSelected = selectedOption?.id === option.id;
            return (
              <TouchableOpacity
                key={`${option.id ?? option.internalName ?? index}`}
                testID="chained-option"
                style={[styles.optionCard, isSelected ? styles.optionCardSelected : null]}
                activeOpacity={0.7}
                onPress={() => {
                  controller.selectChainedDocumentOption?.(option);
                  setSearchValue('');
                  setShowOptionPicker(false);
                }}
              >
                <View style={styles.optionIconWrap}>
                  <IconFileText size={20} color="#B8B8B8" />
                </View>
                <Text style={[styles.optionLabel, ff]}>{optionLabel(option)}</Text>
                <Text style={[styles.optionCheck, ff]}>{isSelected ? '✓' : ''}</Text>
              </TouchableOpacity>
            );
          })}
          {filteredOptions.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, ff]}>
                {isFrench ? 'Aucun document trouve.' : 'No document found.'}
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyText, ff]}>{selectPlaceholder}</Text>
        </View>
      )}
    </View>
  );

  const renderUploadCard = () => {
    if (isUploading) {
      const sizeMb = Number(selectedFile?.size) > 0 ? Math.max(0.01, selectedFile.size / 1024 / 1024) : null;
      return (
        <View style={styles.uploadCard} testID="chained-uploading">
          {selectedFile?.name ? (
            <View style={styles.uploadingFileRow}>
              <Text style={[styles.uploadingFileName, ff]} numberOfLines={1}>{selectedFile.name}</Text>
              {sizeMb != null ? (
                <Text style={[styles.uploadingFileSize, ff]}>{`${sizeMb.toFixed(2)} MB`}</Text>
              ) : null}
            </View>
          ) : null}
          <View style={styles.progressHeader}>
            <Text style={[styles.progressTitle, ff]}>
              {`${uploadProgress < 92
                ? (isFrench ? 'Televersement en cours' : 'Upload in progress')
                : (isFrench ? 'Enregistrement du document' : 'Saving document')}${loadingDots}`}
            </Text>
            <Text style={[styles.progressPercent, ff]}>{`${Math.round(displayProgress)}%`}</Text>
          </View>
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: uniformColor ? `${accentColor}33` : '#E2E8F0' },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.max(0, Math.min(100, displayProgress))}%`,
                  backgroundColor: uniformColor ? accentColor : '#111827',
                },
              ]}
            />
          </View>
        </View>
      );
    }

    return (
      <View style={styles.uploadCard}>
        <View style={styles.uploadHeader}>
          <View style={styles.uploadHeaderLeft}>
            <Text style={[styles.uploadHeaderTitle, ff]}>{uploadLabel}</Text>
            <Text style={[styles.uploadLead, ff]}>
              {isFrench
                ? 'Ajoutez un fichier lisible au format image ou PDF.'
                : 'Add a readable image or PDF file.'}
            </Text>
          </View>
          <View style={styles.uploadFormatPill}>
            <Text style={[styles.uploadFormatText, ff]}>PDF, JPG, PNG</Text>
          </View>
        </View>

        {uploadError ? (
          <View style={styles.errorCard}>
            <Text style={[styles.errorCardTitle, ff]}>
              {isFrench ? 'Erreur de televersement' : 'Upload error'}
            </Text>
            <Text style={[styles.errorCardText, ff]}>{uploadError}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.uploadSurface}
          activeOpacity={0.85}
          onPress={handlePickFile}
          testID="chained-upload-surface"
        >
          <View style={[styles.uploadSurfaceIconWrap, uniformColor && { backgroundColor: accentColor }]}>
            <IconUploadCloud size={28} color={uniformColor ? '#FFFFFF' : '#475569'} />
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderSelection = () => (
    <View>
      {hasProposedOptions ? (
        <View style={styles.selectedCard}>
          <View style={styles.selectedIconWrap}>
            <IconFileText size={22} color="#64748B" />
          </View>
          <View style={styles.selectedMeta}>
            <Text style={[styles.selectedEyebrow, ff]}>
              {isFrench ? 'DOCUMENT CHOISI' : 'SELECTED DOCUMENT'}
            </Text>
            <Text style={[styles.selectedValue, ff]}>{optionLabel(selectedOption)}</Text>
            <Text style={[styles.selectedHint, ff]}>
              {isFrench
                ? 'Modifiez ce choix si besoin avant de continuer.'
                : 'Change this choice if needed before continuing.'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.changeButton}
            activeOpacity={0.8}
            disabled={isUploading}
            testID="chained-change"
            onPress={() => {
              setSearchValue('');
              setShowOptionPicker(true);
            }}
          >
            <Text style={[styles.changeButtonText, ff]}>{isFrench ? 'Changer' : 'Change'}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <View style={{ height: 12 }} />

      {selectedOptionHelpText ? (
        <View style={styles.helpTextCard}>
          <IconInfoOutline size={18} color={uniformColor ? accentColor : '#6B7280'} />
          <Text style={[styles.helpText, ff]}>{selectedOptionHelpText}</Text>
        </View>
      ) : null}

      {shouldShowUpload && activeMode === 'upload' ? renderUploadCard() : null}

      {!canUseUpload ? (
        <View style={styles.cameraOnlyBox}>
          <Text style={[styles.cameraOnlyText, ff]}>
            {isFrench
              ? 'Cette selection se poursuit avec la camera.'
              : 'This selection continues with the camera.'}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const modeButton = (mode, label, icon, onPress) => {
    const isActive = activeMode === mode;
    const color = isActive ? buttonTextColor : '#4B5563';
    return (
      <TouchableOpacity
        style={[styles.footerTab, isActive ? { backgroundColor: buttonColor } : null]}
        activeOpacity={0.85}
        onPress={onPress}
        testID={`chained-mode-${mode}`}
      >
        {icon(color)}
        <Text style={[styles.footerTabText, { color }, ff]} numberOfLines={1}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <DataleonHeader controller={controller} onBack={handleHeaderBack} />

      <View style={styles.body}>
        <View style={{ height: 4 }} />
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={[styles.title, ff]}>{title}</Text>
          <Text style={[styles.description, ff]}>{description}</Text>
          <View style={{ height: 20 }} />

          {showOptionPicker ? renderOptionPicker() : renderSelection()}

          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <IconInfoOutline size={18} color="#B9B9B9" />
            </View>
            <Text style={[styles.infoText, ff]}>{description || helperText}</Text>
          </View>
        </ScrollView>

        {isOptionalDocument && showActions ? (
          // Document facultatif (`required: false`) : lien pour passer.
          <Text style={[styles.skipNotice, ff]} testID="chained-skip-notice">
            {isFrench ? 'Ce document est optionnel, ' : 'This document is optional, '}
            <Text
              style={[styles.skipAction, { color: accentColor, textDecorationColor: accentColor }, ff]}
              onPress={handleSkipOptionalDocument}
              testID="chained-skip"
            >
              {isFrench ? 'cliquez ici pour passer' : 'click here to skip'}
            </Text>
            {' '}
            <IconArrowRight size={13} color={accentColor} />
          </Text>
        ) : null}

        {showActions ? (
          <View style={[styles.footerTabs, { marginTop: isOptionalDocument ? 6 : 12 }]}>
            {canUseUpload ? modeButton(
              'upload',
              uploadLabel,
              (color) => <IconUploadCloud size={18} color={color} />,
              () => setActiveMode('upload'),
            ) : null}
            {canUseUpload && canUseCamera ? <View style={{ width: 4 }} /> : null}
            {canUseCamera ? modeButton(
              'camera',
              'Camera',
              (color) => <IconCamera size={18} color={color} />,
              () => {
                setActiveMode('camera');
                controller.startActiveChainedDocumentCapture?.();
              },
            ) : null}
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  body: { flex: 1, paddingHorizontal: 24, paddingBottom: 20 },
  scroll: { flex: 1 },
  title: { fontSize: 28, fontWeight: '800', color: '#000000', lineHeight: 34 },
  description: { fontSize: 16, color: '#000000', lineHeight: 23, marginTop: 12 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12,
  },
  searchInput: { flex: 1, marginLeft: 8, paddingVertical: 12, fontSize: 14, color: '#111827' },
  emptyBox: {
    width: '100%', padding: 16, borderRadius: 16, backgroundColor: '#F9FAFB',
    borderWidth: 1, borderColor: '#D1D5DB',
  },
  emptyText: { fontSize: 14, color: '#6B7280' },
  optionCard: {
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8,
    backgroundColor: '#F7F7F7', marginBottom: 12,
  },
  optionCardSelected: { backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#DBE2EA' },
  optionIconWrap: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', marginRight: 16,
  },
  optionLabel: { flex: 1, fontSize: 16, color: '#000000' },
  optionCheck: { fontSize: 14, color: '#868686' },
  selectedCard: {
    flexDirection: 'row', alignItems: 'flex-start', padding: 16, borderRadius: 16,
    backgroundColor: '#F7F7F7', borderWidth: 1, borderColor: '#E5E7EB',
  },
  selectedIconWrap: {
    width: 44, height: 44, borderRadius: 16, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  selectedMeta: { flex: 1 },
  selectedEyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 1.6, color: '#94A3B8' },
  selectedValue: { fontSize: 14, fontWeight: '500', color: '#1F2937', marginTop: 4 },
  selectedHint: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  changeButton: {
    backgroundColor: '#FFFFFF', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
    marginLeft: 12, alignSelf: 'flex-start',
  },
  changeButtonText: { color: '#334155', fontSize: 14, fontWeight: '500' },
  helpTextCard: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#F7F7F7',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 12, marginBottom: 12,
  },
  helpText: { flex: 1, marginLeft: 8, fontSize: 13, color: '#374151', lineHeight: 19.5 },
  uploadCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 16, backgroundColor: '#FFFFFF', padding: 16,
  },
  uploadHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  uploadHeaderLeft: { flex: 1, marginRight: 8 },
  uploadHeaderTitle: { fontSize: 14, fontWeight: '500', color: '#111827' },
  uploadLead: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  uploadFormatPill: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F3F4F6',
  },
  uploadFormatText: { fontSize: 11, fontWeight: '500', color: '#6B7280' },
  errorCard: {
    marginTop: 16, padding: 12, backgroundColor: '#FEF2F2',
    borderRadius: 12, borderWidth: 1, borderColor: '#FECACA',
  },
  errorCardTitle: { fontSize: 13, fontWeight: '600', color: '#991B1B', marginBottom: 4 },
  errorCardText: { fontSize: 13, color: '#991B1B' },
  uploadSurface: {
    marginTop: 16, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 16,
    backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, paddingVertical: 28,
  },
  uploadSurfaceIconWrap: {
    width: 56, height: 56, borderRadius: 16, backgroundColor: '#EEF2F7',
    alignItems: 'center', justifyContent: 'center',
  },
  uploadingFileRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  uploadingFileName: { flex: 1, fontSize: 12, fontWeight: '500', color: '#1F2937', marginRight: 8 },
  uploadingFileSize: { fontSize: 12, color: '#64748B' },
  progressHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  progressTitle: { fontSize: 12, color: '#64748B', flex: 1 },
  progressPercent: { fontSize: 12, fontWeight: '500', color: '#1F2937' },
  progressTrack: { height: 6, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 8 },
  cameraOnlyBox: { padding: 16, backgroundColor: '#F7F7F7', borderRadius: 8 },
  cameraOnlyText: { fontSize: 14, color: '#6B7280' },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 12 },
  infoIcon: { paddingTop: 2, marginRight: 8 },
  infoText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#8B8B8B' },
  skipNotice: { marginTop: 12, fontSize: 12, lineHeight: 16, color: '#8B8B8B' },
  skipAction: { fontWeight: '600', textDecorationLine: 'underline' },
  footerTabs: { flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 8, padding: 4 },
  footerTab: {
    flex: 1, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 12, paddingVertical: 14, backgroundColor: '#F3F4F6',
  },
  footerTabText: { marginLeft: 8, fontSize: 14, fontWeight: '500', flexShrink: 1 },
});

export default ChainedCustomDocumentPage;
