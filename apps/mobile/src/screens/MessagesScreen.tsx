import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface Conversation {
  id: number;
  otherUser: { id: number; username: string; displayName?: string; profilePictureUrl?: string };
  lastMessage?: { content: string; createdAt: string };
  unreadCount?: number;
}

export default function MessagesScreen() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await api.getConversations() as Conversation[];
      setConversations(data);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadConversations(); }, []);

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadConversations(true)} tintColor={colors.neon.cyan} />}
      >
        {conversations.length === 0 ? (
          <GlassCard glowColor="purple">
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>💬</Text>
              <Text style={styles.emptyTitle}>No Messages Yet</Text>
              <Text style={styles.emptyDesc}>Start connecting with people at venues to chat.</Text>
            </View>
          </GlassCard>
        ) : (
          conversations.map((conv) => (
            <TouchableOpacity key={conv.id}>
              <GlassCard>
                <View style={styles.convRow}>
                  <View style={styles.convAvatar}>
                    <Text style={styles.convAvatarText}>{(conv.otherUser.displayName || conv.otherUser.username)[0].toUpperCase()}</Text>
                  </View>
                  <View style={styles.convContent}>
                    <Text style={styles.convName}>{conv.otherUser.displayName || conv.otherUser.username}</Text>
                    {conv.lastMessage && <Text style={styles.convMessage} numberOfLines={1}>{conv.lastMessage.content}</Text>}
                  </View>
                  {(conv.unreadCount ?? 0) > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>{conv.unreadCount}</Text>
                    </View>
                  )}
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
  convRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  convAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface.elevated, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border.soft },
  convAvatarText: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.neon.cyan },
  convContent: { flex: 1 },
  convName: { fontSize: typography.fontSize.base, fontWeight: '600', color: colors.text.primary },
  convMessage: { fontSize: typography.fontSize.sm, color: colors.text.muted, marginTop: 2 },
  unreadBadge: { backgroundColor: colors.neon.cyan, width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  unreadText: { color: '#000', fontSize: typography.fontSize.xs, fontWeight: '700' },
});
