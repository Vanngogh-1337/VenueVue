import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, Image, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

const REACTION_EMOJIS = ['🔥', '😍', '😂', '😮', '👏'];

interface Story {
  id: number;
  userId: number;
  mediaUrl?: string;
  caption?: string;
  createdAt: string;
  expiresAt: string;
  authorUsername?: string;
  authorDisplayName?: string;
}

export default function StoriesScreen() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStories = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await api.getStories() as Story[];
      setStories(data);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadStories(); }, []);

  const timeLeft = (expiresAt: string) => {
    const ms = new Date(expiresAt).getTime() - Date.now();
    if (ms <= 0) return 'Expired';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.neon.cyan} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadStories(true)} tintColor={colors.neon.cyan} />}
      >
        {stories.length === 0 ? (
          <GlassCard glowColor="magenta">
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>📸</Text>
              <Text style={styles.emptyTitle}>No Stories</Text>
              <Text style={styles.emptyDesc}>Check in at a venue and share Tonight's Look!</Text>
            </View>
          </GlassCard>
        ) : (
          stories.map((story) => (
            <TouchableOpacity key={story.id}>
              <GlassCard glowColor="magenta">
                <View style={styles.storyCard}>
                  {story.mediaUrl && <Image source={{ uri: story.mediaUrl }} style={styles.storyImage} resizeMode="cover" />}
                  <View style={styles.storyInfo}>
                    <Text style={styles.storyAuthor}>{story.authorDisplayName || story.authorUsername || 'Anonymous'}</Text>
                    {story.caption && <Text style={styles.storyCaption} numberOfLines={2}>{story.caption}</Text>}
                    <Text style={styles.storyTimer}>{timeLeft(story.expiresAt)}</Text>
                  </View>
                  <View style={styles.reactionRow}>
                    {REACTION_EMOJIS.map((emoji) => (
                      <TouchableOpacity
                        key={emoji}
                        style={styles.reactionBtn}
                        onPress={() => {
                          api.post(`/api/stories/${story.id}/react`, { reaction: emoji }).catch(() => {});
                        }}
                      >
                        <Text style={styles.reactionEmoji}>{emoji}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </GlassCard>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingVertical: spacing.lg },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  emptyDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  storyCard: { gap: spacing.md },
  storyImage: { width: '100%', height: 200, borderRadius: radii.md },
  storyInfo: { gap: spacing.xs },
  storyAuthor: { fontSize: typography.fontSize.base, fontWeight: '600', color: colors.text.primary },
  storyCaption: { fontSize: typography.fontSize.sm, color: colors.text.secondary },
  storyTimer: { fontSize: typography.fontSize.xs, color: colors.neon.magenta, fontWeight: '500' },
  reactionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, justifyContent: 'center' },
  reactionBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' },
  reactionEmoji: { fontSize: 20 },
});
