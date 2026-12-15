import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { parseColor } from '../utils/color';
import StepScaffold from '../widgets/StepScaffold';
import { IconArrowRight } from '../components/Icons';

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
      return <MarkdownImage url={block.url} />;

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

// Image Markdown : centrée, hauteur max 112, masquée si le chargement échoue.
function MarkdownImage({ url }) {
  const [failed, setFailed] = React.useState(false);
  if (failed || !/^https?:\/\//i.test(url)) return null;
  return (
    <View style={styles.imageWrap} testID="chained-intro-image">
      <Image
        source={{ uri: url }}
        style={styles.image}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    </View>
  );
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
  const effectiveButtonColor = uniformColor ? parseColor(dash.buttonColor, '#111827') : buttonColor;

  const wc = controller.webviewConfig ?? {};
  const rawContent = (typeof wc['intro_custom_document'] === 'string' ? wc['intro_custom_document'] : '') ;
  const ctaLabel = (typeof wc['intro_custom_document_cta'] === 'string' && wc['intro_custom_document_cta'].trim().length > 0)
    ? wc['intro_custom_document_cta'].trim()
    : lang.startsWith('fr') ? 'Démarrer la vérification' : 'Start verification';

  // Comme Flutter : quitter l'intro abandonne le flux du document chaîné.
  const handleBack = () => {
    if (typeof controller.exitChainedDocumentFlow === 'function') {
      controller.exitChainedDocumentFlow();
    } else {
      controller.previousStep();
    }
  };

  const cta = (
    <TouchableOpacity
      style={[styles.ctaButton, { backgroundColor: effectiveButtonColor }]}
      activeOpacity={0.85}
      onPress={() => controller.chainedDocumentIntroComplete?.()}
      testID="chained-intro-cta"
    >
      <Text style={[styles.ctaText, { color: buttonTextColor }, ff]} numberOfLines={1}>{ctaLabel}</Text>
      <View style={styles.ctaArrow}><IconArrowRight size={18} color={buttonTextColor} /></View>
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
  ctaText: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  ctaArrow: { marginLeft: 6 },
  imageWrap: { alignItems: 'center', marginVertical: 8 },
  image: { height: 112, width: '100%' },
});

export default ChainedDocumentIntroPage;
