import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { parseColor } from '../utils/color';
import StepScaffold from '../widgets/StepScaffold';

// ---------------------------------------------------------------------------
// Minimal inline Markdown renderer — handles paragraphs, headings, bold,
// italic, links, images, lists, and the special ❔ bullet pattern.
// ---------------------------------------------------------------------------

function parseBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  let paragraphLines = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const joined = paragraphLines.join('\n').trim();
    if (joined.length > 0) blocks.push({ type: 'paragraph', text: joined });
    paragraphLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().length === 0) {
      flushParagraph();
      continue;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      blocks.push({ type: 'heading', text: headingMatch[2].trim(), level: headingMatch[1].length });
      continue;
    }

    const listMatch = line.match(/^[-*]\s+(.+)$/);
    if (listMatch) {
      flushParagraph();
      blocks.push({ type: 'listItem', text: listMatch[1].trim() });
      continue;
    }

    const imageMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imageMatch) {
      flushParagraph();
      blocks.push({ type: 'image', alt: imageMatch[1], url: imageMatch[2] });
      continue;
    }

    paragraphLines.push(line);
  }

  flushParagraph();
  return blocks;
}

function InlineText({ text, style }) {
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  const spans = [];
  let cursor = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) {
      spans.push(<Text key={cursor}>{text.substring(cursor, match.index)}</Text>);
    }

    if (match[1] !== undefined) {
      const boldText = match[1];
      if (boldText.includes('❔')) {
        const clean = boldText.replace(/❔\s*/g, '').trim();
        spans.push(
          <View key={match.index} style={styles.tipRow}>
            <View style={styles.tipCircle}>
              <Text style={styles.tipIcon}>💡</Text>
            </View>
            <Text style={[styles.tipText, style]}>{clean}</Text>
          </View>
        );
      } else {
        spans.push(<Text key={match.index} style={{ fontWeight: '700' }}>{boldText}</Text>);
      }
    } else if (match[2] !== undefined) {
      spans.push(<Text key={match.index} style={{ fontStyle: 'italic' }}>{match[2]}</Text>);
    } else if (match[3] !== undefined && match[4] !== undefined) {
      const href = match[4];
      spans.push(
        <Text
          key={match.index}
          style={styles.link}
          onPress={() => Linking.openURL(href).catch(() => {})}
        >
          {match[3]}
        </Text>
      );
    }

    cursor = match.index + match[0].length;
  }

  if (cursor < text.length) {
    spans.push(<Text key={cursor}>{text.substring(cursor)}</Text>);
  }

  return (
    <Text style={[styles.inlineText, style]}>
      {spans}
    </Text>
  );
}

function MarkdownBlock({ block }) {
  switch (block.type) {
    case 'heading':
      return (
        <Text style={[
          styles.heading,
          block.level === 1 ? styles.h1 : block.level === 2 ? styles.h2 : styles.h3,
        ]}>
          {block.text}
        </Text>
      );

    case 'listItem':
      return (
        <View style={styles.listItemRow}>
          <View style={styles.bullet} />
          <InlineText text={block.text} style={styles.inlineText} />
        </View>
      );

    case 'image':
      return null;

    case 'paragraph': {
      const tipMatch = block.text.trim().match(/^\*\*❔\s*(.+)\*\*$/);
      if (tipMatch) {
        return (
          <View style={styles.tipRow}>
            <View style={styles.tipCircle}>
              <Text style={styles.tipIcon}>💡</Text>
            </View>
            <Text style={styles.tipText}>{tipMatch[1].trim()}</Text>
          </View>
        );
      }
      return (
        <View style={styles.paragraphWrap}>
          <InlineText text={block.text} />
        </View>
      );
    }

    default:
      return null;
  }
}

function SimpleMarkdown({ content }) {
  if (!content || content.trim().length === 0) return null;
  const blocks = parseBlocks(content);
  return (
    <View>
      {blocks.map((block, index) => (
        <MarkdownBlock key={index} block={block} />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// ChainedDocumentIntroPage
// ---------------------------------------------------------------------------

const ChainedDocumentIntroPage = ({ controller }) => {
  const lang = controller.languageCode;
  const dash = controller.dashboardConfiguration;
  const adConfig = controller.advancedDesignConfiguration ?? {};
  const uniformColor = adConfig.uniformPrincipalColor === true;

  const buttonColor = parseColor(dash.buttonColor, '#111827');
  const buttonTextColor = parseColor(dash.buttonTextColor, '#FFFFFF');
  const ff = controller.customFontFamily ? { fontFamily: controller.customFontFamily } : null;
  const effectiveButtonColor = uniformColor ? buttonColor : buttonColor;

  const wc = controller.webviewConfig ?? {};
  const rawContent = (typeof wc['intro_custom_document'] === 'string' ? wc['intro_custom_document'] : '') ;
  const ctaLabel = (typeof wc['intro_custom_document_cta'] === 'string' && wc['intro_custom_document_cta'].trim().length > 0)
    ? wc['intro_custom_document_cta'].trim()
    : lang.startsWith('fr') ? 'Démarrer la vérification' : 'Start verification';

  const handleBack = () => {
    controller.previousStep();
  };

  const cta = (
    <TouchableOpacity
      style={[styles.ctaButton, { backgroundColor: effectiveButtonColor }]}
      activeOpacity={0.85}
      onPress={() => controller.chainedDocumentIntroComplete?.()}
    >
      <Text style={[styles.ctaText, { color: buttonTextColor }, ff]}>{ctaLabel}</Text>
      <Text style={[styles.ctaArrow, { color: buttonTextColor }, ff]}>{' →'}</Text>
    </TouchableOpacity>
  );

  return (
    <StepScaffold
      controller={controller}
      onBack={handleBack}
      bottom={cta}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <SimpleMarkdown content={rawContent} />
      </ScrollView>
    </StepScaffold>
  );
};

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 16 },
  heading: { color: '#111827', fontWeight: '800', marginTop: 14, marginBottom: 4 },
  h1: { fontSize: 22, lineHeight: 28 },
  h2: { fontSize: 18, lineHeight: 24 },
  h3: { fontSize: 15, lineHeight: 20 },
  listItemRow: {
    flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6,
  },
  bullet: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: '#6B7280',
    marginTop: 7, marginRight: 8,
  },
  inlineText: { fontSize: 14, color: '#374151', lineHeight: 22, flex: 1 },
  paragraphWrap: { marginBottom: 10 },
  tipRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 6, marginTop: 4,
  },
  tipCircle: {
    width: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626',
    alignItems: 'center', justifyContent: 'center', marginRight: 8,
  },
  tipIcon: { fontSize: 10, color: '#FFFFFF' },
  tipText: { fontSize: 14, fontWeight: '700', color: '#DC2626', flex: 1 },
  link: { color: '#2563EB', textDecorationLine: 'underline' },
  ctaButton: {
    flexDirection: 'row', height: 54, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
  },
  ctaText: { fontSize: 15, fontWeight: '600' },
  ctaArrow: { fontSize: 15, fontWeight: '600' },
});

export default ChainedDocumentIntroPage;
