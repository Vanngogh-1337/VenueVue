import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface Message {
  id: number;
  fromUserId: number;
  toUserId: number;
  content: string;
  createdAt: string;
}

interface ChatScreenProps {
  route?: { params?: { userId?: number; username?: string } };
  navigation?: any;
}

export default function ChatScreen({ route, navigation }: ChatScreenProps) {
  const userId = route?.params?.userId;
  const username = route?.params?.username || 'User';
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (navigation) {
      navigation.setOptions({ title: username });
    }
  }, [navigation, username]);

  useEffect(() => {
    api.getCurrentUser().then((user: any) => {
      if (user?.id) setCurrentUserId(user.id);
    }).catch(() => {});
  }, []);

  const loadMessages = useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const data = await api.getDirectMessages(userId) as Message[];
      setMessages(data);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  const handleSend = async () => {
    if (!text.trim() || !userId || sending) return;
    setSending(true);
    try {
      await api.sendDirectMessage(userId, text.trim());
      setText('');
      await loadMessages();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>No messages yet. Say hello!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMine = item.fromUserId === currentUserId;
            return (
              <View style={[styles.bubbleRow, isMine ? styles.bubbleRowRight : styles.bubbleRowLeft]}>
                <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs]}>
                    {item.content}
                  </Text>
                  <Text style={styles.bubbleTime}>{formatTime(item.createdAt)}</Text>
                </View>
              </View>
            );
          }}
        />
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="Type a message..."
            placeholderTextColor={colors.text.muted}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <Text style={styles.sendBtnText}>Send</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  messagesList: { paddingHorizontal: spacing.md, paddingVertical: spacing.lg, flexGrow: 1 },
  emptyChat: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
  emptyChatText: { color: colors.text.muted, fontSize: typography.fontSize.sm },
  bubbleRow: { marginBottom: spacing.sm },
  bubbleRowRight: { alignItems: 'flex-end' },
  bubbleRowLeft: { alignItems: 'flex-start' },
  bubble: { maxWidth: '75%', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.xl },
  bubbleMine: { backgroundColor: colors.neon.cyan, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.surface.elevated, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border.soft },
  bubbleText: { fontSize: typography.fontSize.base, lineHeight: 22 },
  bubbleTextMine: { color: '#000' },
  bubbleTextTheirs: { color: colors.text.primary },
  bubbleTime: { fontSize: typography.fontSize.xs, color: 'rgba(255,255,255,0.4)', marginTop: 4, alignSelf: 'flex-end' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.soft,
    backgroundColor: 'rgba(26, 26, 46, 0.95)',
    gap: spacing.sm,
  },
  textInput: {
    flex: 1,
    backgroundColor: colors.surface.primary,
    borderWidth: 1,
    borderColor: colors.border.soft,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.text.primary,
    fontSize: typography.fontSize.base,
    maxHeight: 100,
  },
  sendBtn: {
    backgroundColor: colors.neon.cyan,
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendBtnText: { color: '#000', fontWeight: '700', fontSize: typography.fontSize.sm },
});
