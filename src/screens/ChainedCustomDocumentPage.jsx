import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { t, customDocLabel } from '../i18n/localizations';
import { parseColor } from '../utils/color';
import StepScaffold from '../widgets/StepScaffold';
import {
  IconCamera,
  IconFileText,
  IconUploadCloud,
  IconSearch,
  IconCheck,
  IconInfoOutline,
} from '../components/Icons';

let DocumentPickerModule = null;
try {
  DocumentPickerModule = require('react-native-document-picker');
} catch {
  DocumentPickerModule = null;
}

let ExpoDocumentPickerModule = null;
try {
  ExpoDocumentPickerModule = require('expo-document-picker');
} catch {
  ExpoDocumentPickerModule = null;
}

function contentTypeForFile(file) {
  if (typeof file.type === 'string' && file.type.length > 0) {
    return file.type;
  }

  const name = (file.name ?? '').toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}

async function pickDocumentFile() {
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
      type: ['image/*', 'application/pdf'],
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
  if (DocumentPickerModule?.isCancel?.(error)) return true;
  return false;
}

const ChainedCustomDocumentPage = ({ controller }) => {
  const [searchValue, setSearchValue] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showOptionPicker, setShowOptionPicker] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState(null);
  const [activeMode, setActiveMode] = useState('upload');
  const sessionIdRef = useRef(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`
  );

  const document = controller.activeChainedDocument ?? controller.selectedCustomDocument ?? {};
  const lang = controller.languageCode;
  const tr = (key, fallback, params) => t(lang, key, fallback, params);
  const dash = controller.dashboardConfiguration;
  const buttonColor = parseColor(dash.buttonColor, '#111827');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;

  const options = useMemo(() => {
    const source = document.proposedOptions;
    if (!Array.isArray(source)) return [];
    return [...source]
      .filter((option) => option && typeof option === 'object')
      .sort((left, right) => ((left.order ?? 0) - (right.order ?? 0)));
  }, [document.proposedOptions]);

  const hasProposedOptions = options.length > 0;
  const uploadEnabled = document.uploadOnlyMode === true || document.uploadEnabled === true;
  const cameraEnabled = document.uploadOnlyMode !== true;
  const selectedOption = controller.selectedChainedDocumentOption;

  // Use properties_validators from requestConfig for display name (Flutter parity)
  const documentName = (() => {
    const key = document.key ?? document.internalName ?? '';
    const fromValidator = controller.getDocumentDisplayName?.(key, lang);
    if (fromValidator && fromValidator !== key) return fromValidator;
    return customDocLabel(lang, document);
  })();

  const filteredOptions = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    if (query.length === 0) return options;
    return options.filter((option) => {
      const label = (option.label ?? customDocLabel(lang, option)).toLowerCase();
      return label.includes(query);
    });
  }, [lang, options, searchValue]);

  const optionLabel = (option) => (option.label ?? customDocLabel(lang, option)) || option.internalName || documentName;

  useEffect(() => {
    setShowOptionPicker(hasProposedOptions && !selectedOption);
    setIsUploading(false);
    setUploadProgress(0);
    setUploadError(null);
    setSelectedFileName(null);
    setSearchValue('');
    setActiveMode(uploadEnabled ? 'upload' : 'camera');
  }, [document.key, hasProposedOptions, selectedOption?.id, uploadEnabled]);

  useEffect(() => {
    if (!isUploading) return undefined;

    const id = setInterval(() => {
      setUploadProgress((current) => {
        if (current >= 92) return current;

        if (current < 28) return Math.min(92, current + 1.8);
        if (current < 56) return Math.min(92, current + 1.1);
        if (current < 78) return Math.min(92, current + 0.7);
        return Math.min(92, current + 0.35);
      });
    }, 90);

    return () => clearInterval(id);
  }, [isUploading]);

  const buildUploadPayload = (fileUrl, filename) => {
    const request = controller.requestResult;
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
        const decoded = JSON.parse(requestApiRaw);
        const form = decoded?.form;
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
        // Keep a minimal payload when requestAPI is malformed.
      }
    }

    delete payload.callback_url;
    return payload;
  };

  const requestHeaders = {
    'X-Session-ID': sessionIdRef.current,
    'X-Custom-Document': 'true',
  };

  const handlePickUpload = async () => {
    if (isUploading) return;

    if (!DocumentPickerModule?.pickSingle && !ExpoDocumentPickerModule?.getDocumentAsync) {
      setUploadError(
        tr(
          'chainedDocument.uploadUnavailable',
          lang.startsWith('fr')
            ? 'Le televersement n est pas disponible car aucun picker de document n est installe.'
            : 'Upload is unavailable because no document picker is installed.',
        ),
      );
      return;
    }

    try {
      const file = await pickDocumentFile();

      if (!file?.uri) return;

      setIsUploading(true);
      setUploadError(null);
      setUploadProgress(8);
      setSelectedFileName(file.name ?? null);

      const filename = file.name ?? `${Date.now()}-custom-upload`;
      const contentType = contentTypeForFile(file);
      const signed = await controller.apiService.generateSignedUploadUrl({
        objectName: filename,
        contentType,
      });

      const signedUrl = signed.signedUrl ?? '';
      if (!signedUrl) {
        throw new Error(
          tr(
            'chainedDocument.signedUrlMissing',
            lang.startsWith('fr') ? 'URL signee introuvable.' : 'Signed URL not found.',
          ),
        );
      }

      const publicUrl = await controller.apiService.uploadBytesToSignedUrl({
        signedUrl,
        fileUri: file.uri,
        contentType,
      });

      setUploadProgress(60);

      await controller.apiService.applyRequestService({
        path: `/individuals/${controller.config.sessionId}/verifications/save-document`,
        data: buildUploadPayload(publicUrl, filename),
        headers: requestHeaders,
      });

      setUploadProgress(92);

      // other-documents call (Flutter parity)
      try {
        const docSubtype = selectedOption?.internalName ?? '';
        const otherPayload = {
          document_type: controller.documentType ?? document.key ?? '',
          document_subtype: docSubtype,
          language: controller.languageCode,
          url: publicUrl,
          filename,
        };

        const otherResp = await controller.apiService.applyRequestService({
          path: `/individuals/${controller.config.sessionId}/verifications/other-documents`,
          data: otherPayload,
        });

        const validations =
          Array.isArray(otherResp?.checks) ? otherResp.checks
          : Array.isArray(otherResp?.validations) ? otherResp.validations
          : Array.isArray(otherResp?.errors) ? otherResp.errors
          : null;

        if (validations) {
          for (const item of validations) {
            if (item && item.validate === false) {
              const msg = item.message ?? item.label ?? '';
              if (msg.length > 0) {
                setUploadError(msg);
                setSelectedFileName(null);
                setUploadProgress(0);
                setIsUploading(false);
                return;
              }
            }
          }
        }
      } catch {
        // Non-blocking: keep proceeding even if other-documents fails
      }

      controller.saveUploadedFile({
        phase: 'front',
        url: publicUrl,
        name: filename,
        key: signed.key ?? filename,
      });

      setUploadProgress(100);

      const selectedOptionId = selectedOption?.id?.toString() ?? undefined;
      const startedChainedDocument = controller.completeCurrentDocumentAndContinue?.({
        completedSelectedOptionId: selectedOptionId,
      }) === true;
      if (!startedChainedDocument) {
        controller.goToStep('success');
      }
    } catch (error) {
      if (!isPickerCancel(error)) {
        setUploadError(
          lang.startsWith('fr')
            ? 'Le document n\'a pas pu etre televerse. Veuillez reessayer.'
            : 'The document could not be uploaded. Please try again.',
        );
        setSelectedFileName(null);
        setUploadProgress(0);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleBack = () => {
    if (!showOptionPicker && hasProposedOptions) {
      controller.selectChainedDocumentOption?.(undefined);
      setSearchValue('');
      setShowOptionPicker(true);
      setUploadError(null);
      return;
    }

    controller.previousStep();
  };

  // Support displayTitle / displayDescription overrides (Flutter parity)
  const displayTitleOverride = typeof document.displayTitle === 'string' && document.displayTitle.trim().length > 0
    ? document.displayTitle.trim() : null;
  const displayDescOverride = typeof document.displayDescription === 'string' && document.displayDescription.trim().length > 0
    ? document.displayDescription.trim() : null;

  const title = displayTitleOverride ?? tr(
    'chainedDocument.title',
    lang.startsWith('fr')
      ? `Chargez votre document de ${documentName}`
      : `Upload your ${documentName} document`,
  );
  const description = displayDescOverride ?? tr(
    'chainedDocument.description',
    lang.startsWith('fr')
      ? `Nous avons besoin de votre document ${documentName} pour poursuivre la verification.`
      : `We need your ${documentName} document to continue verification.`,
  );
  const helperText = tr(
    'chainedDocument.helper',
    lang.startsWith('fr')
      ? 'Vous allez maintenant poursuivre avec ce document personnalise.'
      : 'You will now continue with this custom document.',
  );
  const selectLabel = documentName.length > 0 ? documentName : helperText;
  const changeLabel = tr('chainedDocument.change', lang.startsWith('fr') ? 'Changer' : 'Change');
  const uploadCta = tr(
    'chainedDocument.pickFile',
    lang.startsWith('fr') ? 'Televerser le document' : 'Upload document',
  );
  const searchPlaceholder = tr(
    'chainedDocument.search',
    lang.startsWith('fr') ? 'Rechercher un document' : 'Search a document',
  );
  const noDocumentText = tr(
    'chainedDocument.selectPlaceholder',
    lang.startsWith('fr') ? 'Aucun document disponible.' : 'No document available.',
  );
  const noSearchResultText = tr(
    'chainedDocument.noSearchResults',
    lang.startsWith('fr') ? 'Aucun document trouve.' : 'No document found.',
  );
  const selectedLabel = tr(
    'chainedDocument.selectedLabel',
    lang.startsWith('fr') ? 'DOCUMENT CHOISI' : 'SELECTED DOCUMENT',
  );
  const selectedHint = tr(
    'chainedDocument.selectedHint',
    lang.startsWith('fr')
      ? 'Modifiez ce choix si besoin avant de continuer.'
      : 'Change this choice if needed before continuing.',
  );
  const uploadHint = tr(
    'chainedDocument.uploadHint',
    lang.startsWith('fr')
      ? 'Ajoutez un fichier lisible au format image ou PDF.'
      : 'Add a readable image or PDF file.',
  );
  const uploadDropTitle = tr(
    'chainedDocument.dropTitle',
    lang.startsWith('fr') ? 'Deposez votre document ici' : 'Drop your document here',
  );
  const uploadDropHint = tr(
    'chainedDocument.dropHint',
    lang.startsWith('fr')
      ? 'ou cliquez pour parcourir vos fichiers'
      : 'or tap to browse your files',
  );

  const selectedOptionHelpText = typeof selectedOption?.helpText === 'string'
    ? selectedOption.helpText.trim() : '';

  // Footer tabs: only visible when selection is resolved and not in option picker
  const showFooter = !showOptionPicker && (uploadEnabled || cameraEnabled);

  const bottom = showFooter ? (
    <View style={styles.footerTabs}>
      {uploadEnabled ? (
        <TouchableOpacity
          style={[styles.footerTab, activeMode === 'upload' ? { backgroundColor: buttonColor } : null]}
          activeOpacity={0.85}
          onPress={() => setActiveMode('upload')}
        >
          <IconUploadCloud size={22} color={activeMode === 'upload' ? buttonTextColor : '#4B5563'} />
          <Text
            style={[styles.footerTabText, { color: activeMode === 'upload' ? buttonTextColor : '#4B5563' }, ff]}
            numberOfLines={1}
          >
            {uploadCta}
          </Text>
        </TouchableOpacity>
      ) : null}
      {cameraEnabled ? (
        <TouchableOpacity
          style={[styles.footerTab, activeMode === 'camera' ? { backgroundColor: buttonColor } : null]}
          activeOpacity={0.85}
          onPress={() => {
            setActiveMode('camera');
            controller.startActiveChainedDocumentCapture?.();
          }}
        >
          <IconCamera size={22} color={activeMode === 'camera' ? buttonTextColor : '#4B5563'} />
          <Text style={[styles.footerTabText, { color: activeMode === 'camera' ? buttonTextColor : '#4B5563' }, ff]}>
            {tr('chainedDocument.camera', lang.startsWith('fr') ? 'Camera' : 'Camera')}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  ) : null;

  return (
    <StepScaffold
      controller={controller}
      title={title}
      description={description}
      onBack={handleBack}
      bottom={bottom}
    >
        {showOptionPicker ? (
          <View style={styles.section}>
            <View style={[styles.searchBox, searchFocused && uniformColor && { borderColor: buttonColor }]}>
              <IconSearch size={18} color={searchFocused && uniformColor ? buttonColor : '#9CA3AF'} />
              <TextInput
                style={[styles.searchInput, ff]}
                value={searchValue}
                onChangeText={setSearchValue}
                placeholder={searchPlaceholder}
                placeholderTextColor="#9CA3AF"
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
              />
            </View>
            <View style={{ height: 16 }} />
            {options.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, ff]}>{noDocumentText}</Text>
              </View>
            ) : filteredOptions.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, ff]}>{noSearchResultText}</Text>
              </View>
            ) : filteredOptions.map((option, index) => {
              const isSelected = selectedOption?.id === option.id;
              return (
                <React.Fragment key={`${option.id ?? option.internalName ?? option.label ?? index}`}>
                  {index > 0 ? <View style={{ height: 12 }} /> : null}
                  <TouchableOpacity
                    style={[styles.optionCard, isSelected ? styles.optionCardSelected : null]}
                    activeOpacity={0.7}
                    onPress={() => {
                      controller.selectChainedDocumentOption?.(option);
                      setSearchValue('');
                      setShowOptionPicker(false);
                    }}
                  >
                    <View style={styles.optionIconWrap}>
                      <IconFileText size={18} color="#94A3B8" />
                    </View>
                    <Text style={[styles.optionLabel, ff]}>{optionLabel(option)}</Text>
                    {isSelected ? (
                      <View style={styles.inlineCheckWrap}>
                        <IconCheck size={16} color="#111827" />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                </React.Fragment>
              );
            })}
          </View>
        ) : (
          <View style={styles.section}>
            {hasProposedOptions ? (
              <View style={styles.selectedCard}>
                <View style={styles.selectedIconWrap}>
                  <IconFileText size={20} color="#64748B" />
                </View>
                <View style={styles.selectedMeta}>
                  <Text style={[styles.selectedEyebrow, ff]}>{selectedLabel}</Text>
                  <Text style={[styles.selectedValue, ff]}>
                    {selectedOption ? optionLabel(selectedOption) : documentName}
                  </Text>
                  <Text style={[styles.selectedHint, ff]}>{selectedHint}</Text>
                </View>
                <TouchableOpacity
                  style={styles.changeButton}
                  activeOpacity={0.8}
                  onPress={() => {
                    if (isUploading) return;
                    controller.selectChainedDocumentOption?.(undefined);
                    setSearchValue('');
                    setShowOptionPicker(true);
                  }}
                >
                  <Text style={[styles.changeButtonText, ff]}>{changeLabel}</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {selectedOptionHelpText.length > 0 ? (
              <View style={styles.helpTextCard}>
                <IconInfoOutline size={18} color="#6B7280" />
                <Text style={[styles.helpText, ff]}>{selectedOptionHelpText}</Text>
              </View>
            ) : null}

            {activeMode === 'upload' && uploadEnabled ? (
              isUploading ? (
                <View style={styles.uploadCard}>
                  {selectedFileName ? (
                    <View style={styles.uploadingFileRow}>
                      <Text style={[styles.uploadingFileName, ff]} numberOfLines={1}>{selectedFileName}</Text>
                    </View>
                  ) : null}
                  <View style={styles.progressHeader}>
                    <Text style={[styles.progressTitle, ff]}>
                      {uploadProgress < 92
                        ? tr('chainedDocument.uploading', lang.startsWith('fr') ? 'Televersement en cours' : 'Upload in progress')
                        : tr('chainedDocument.saving', lang.startsWith('fr') ? 'Enregistrement du document' : 'Saving document')}
                    </Text>
                    <Text style={[styles.progressPercent, { color: buttonColor }, ff]}>{`${Math.round(uploadProgress)}%`}</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.max(8, uploadProgress)}%`,
                          backgroundColor: buttonColor,
                        },
                      ]}
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.uploadCard}>
                  <View style={styles.uploadHeader}>
                    <View style={styles.uploadHeaderLeft}>
                      <Text style={[styles.uploadHeaderTitle, ff]}>{uploadCta}</Text>
                      <Text style={[styles.uploadLead, ff]}>{uploadHint}</Text>
                    </View>
                    <View style={styles.uploadFormatPill}>
                      <Text style={[styles.uploadFormatText, ff]}>PDF, JPG, PNG</Text>
                    </View>
                  </View>

                  {uploadError ? (
                    <View style={styles.errorCard}>
                      <Text style={[styles.errorCardTitle, ff]}>
                        {lang.startsWith('fr') ? 'Erreur de televersement' : 'Upload error'}
                      </Text>
                      <Text style={[styles.errorCardText, ff]}>{uploadError}</Text>
                    </View>
                  ) : null}

                  <TouchableOpacity
                    style={styles.uploadSurface}
                    activeOpacity={0.85}
                    onPress={handlePickUpload}
                  >
                    <View style={[styles.uploadSurfaceIconWrap, uniformColor && { backgroundColor: buttonColor }]}>
                      <IconUploadCloud size={28} color={uniformColor ? '#FFFFFF' : '#475569'} />
                    </View>
                    <Text style={[styles.uploadSurfaceTitle, ff]}>{uploadDropTitle}</Text>
                    <Text style={[styles.uploadSurfaceHint, ff]}>{uploadDropHint}</Text>
                  </TouchableOpacity>
                </View>
              )
            ) : null}

            {!uploadEnabled ? (
              <View style={styles.cameraOnlyBox}>
                <Text style={[styles.cameraOnlyText, ff]}>
                  {lang.startsWith('fr')
                    ? 'Cette selection se poursuit avec la camera.'
                    : 'This selection continues with the camera.'}
                </Text>
              </View>
            ) : null}
          </View>
        )}
    </StepScaffold>
  );
};

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  sectionLabel: { fontSize: 14, fontWeight: '500', color: '#868686', marginBottom: 12 },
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
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, backgroundColor: '#F7F7F7',
  },
  optionCardSelected: {
    backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#DBE2EA',
  },
  optionIconWrap: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', marginRight: 16,
  },
  optionLabel: { flex: 1, fontSize: 16, color: '#000000' },
  inlineCheckWrap: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  selectedCard: {
    flexDirection: 'row', padding: 16, borderRadius: 16, backgroundColor: '#F7F7F7',
    borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 12,
  },
  selectedIconWrap: {
    width: 44, height: 44, borderRadius: 16, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  selectedMeta: { flex: 1 },
  selectedEyebrow: {
    fontSize: 11, fontWeight: '600', letterSpacing: 1.4, color: '#94A3B8', marginBottom: 4,
  },
  selectedValue: { fontSize: 14, fontWeight: '500', color: '#1F2937' },
  selectedHint: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  changeButton: {
    backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start',
  },
  changeButtonText: { color: '#334155', fontSize: 14, fontWeight: '500' },
  helpTextCard: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#F7F7F7',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    padding: 12, marginBottom: 12,
  },
  helpText: { flex: 1, marginLeft: 8, fontSize: 13, color: '#374151', lineHeight: 20 },
  uploadCard: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 16, backgroundColor: '#FFFFFF', padding: 16,
  },
  uploadHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  uploadHeaderLeft: { flex: 1, paddingRight: 12 },
  uploadHeaderTitle: { fontSize: 14, fontWeight: '500', color: '#111827' },
  uploadFormatPill: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F3F4F6',
  },
  uploadFormatText: { fontSize: 11, fontWeight: '500', color: '#6B7280' },
  uploadLead: { fontSize: 14, lineHeight: 21, color: '#6B7280', marginTop: 4 },
  errorCard: {
    marginTop: 16, padding: 12, backgroundColor: '#FEF2F2',
    borderRadius: 12, borderWidth: 1, borderColor: '#FECACA',
  },
  errorCardTitle: { fontSize: 13, fontWeight: '600', color: '#991B1B', marginBottom: 4 },
  errorCardText: { fontSize: 13, color: '#991B1B' },
  uploadSurface: {
    marginTop: 16, borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 16,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, paddingVertical: 28,
  },
  uploadSurfaceIconWrap: {
    width: 56, height: 56, borderRadius: 16, backgroundColor: '#EEF2F7',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  uploadSurfaceTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937', textAlign: 'center' },
  uploadSurfaceHint: { fontSize: 13, lineHeight: 19, color: '#6B7280', textAlign: 'center', marginTop: 6 },
  // Compact upload progress (shown during upload instead of drop area)
  uploadingFileRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  uploadingFileName: { flex: 1, fontSize: 12, fontWeight: '500', color: '#1F2937' },
  progressHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  progressTitle: { fontSize: 12, color: '#64748B', flex: 1 },
  progressPercent: { fontSize: 12, fontWeight: '500' },
  progressTrack: {
    height: 6, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  cameraOnlyBox: {
    padding: 16, backgroundColor: '#F7F7F7', borderRadius: 8,
  },
  cameraOnlyText: { fontSize: 14, color: '#6B7280' },
  footerTabs: {
    flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 8, padding: 4,
  },
  footerTab: {
    flex: 1, minHeight: 48, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12,
  },
  footerTabActive: { backgroundColor: '#202020' },
  footerTabText: { marginLeft: 8, fontSize: 14, fontWeight: '500', color: '#4B5563', flexShrink: 1 },
  footerTabTextActive: { color: '#FFFFFF' },
});

export default ChainedCustomDocumentPage;
