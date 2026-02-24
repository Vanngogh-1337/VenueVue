import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface Conversation {
  id: number;
  otherUser: { id: number; username: string; displayName?: string; profilePictureUrl?: string };
  lastMessage?: { content: string; createdAt: string };
  unreadCount?: number;
}

export default function InboxScreen() {
  const navigation = useNavigation<any>();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = useCallback(async (isRefresh = false) => {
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
  }, []);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'now';
    if (diffMins < 60) return `${diffMins}m`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d`;
  };

  const openChat = (conv: Conversation) => {
    navigation?.navigate?.('Chat', {
      userId: conv.otherUser.id,
      username: conv.otherUser.displayName || conv.otherUser.username,
    });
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
      <FlatList
        data={conversations}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadConversations(true)} tintColor={colors.neon.cyan} />}
        ListEmptyComponent={
          <GlassCard glowColor="purple">
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>💬</Text>
              <Text style={styles.emptyTitle}>No Messages Yet</Text>
              <Text style={styles.emptyDesc}>Start connecting with people at venues to chat.</Text>
            </View>
          </GlassCard>
        }
        renderItem={({ item: conv }) => (
          <TouchableOpacity onPress={() => openChat(conv)} activeOpacity={0.7}>
            <GlassCard>
              <View style={styles.convRow}>
                <View style={styles.convAvatar}>
                  <Text style={styles.convAvatarText}>
                    {(conv.otherUser.displayName || conv.otherUser.username)[0].toUpperCase()}
                  </Text>
                </View>
                <View style={styles.convContent}>
                  <View style={styles.convHeaderRow}>
                    <Text style={styles.convName} numberOfLines={1}>
                      {conv.otherUser.displayName || conv.otherUser.username}
                    </Text>
                    {conv.lastMessage && (
                      <Text style={styles.convTime}>{formatTime(conv.lastMessage.createdAt)}</Text>
                    )}
                  </View>
                  {conv.lastMessage && (
                    <Text style={styles.convMessage} numberOfLines={1}>{conv.lastMessage.content}</Text>
                  )}
                </View>
                {(conv.unreadCount ?? 0) > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{conv.unreadCount}</Text>
                  </View>
                )}
              </View>
            </GlassCard>
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingVertical: spacing.lg },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  emptyDesc: { fontSize: typography.fontSize.sm, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.sm },
  convRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  convAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface.elevated, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border.soft },
  convAvatarText: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.neon.cyan },
  convContent: { flex: 1 },
  convHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  convName: { fontSize: typography.fontSize.base, fontWeight: '600', color: colors.text.primary, flex: 1 },
  convTime: { fontSize: typography.fontSize.xs, color: colors.text.muted, marginLeft: spacing.sm },
  convMessage: { fontSize: typography.fontSize.sm, color: colors.text.muted, marginTop: 2 },
  unreadBadge: { backgroundColor: colors.neon.cyan, width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  unreadText: { color: '#000', fontSize: typography.fontSize.xs, fontWeight: '700' },
});
